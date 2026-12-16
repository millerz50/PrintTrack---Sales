import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDatabaseInitialized } from '@/lib/dbInit';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  clearStaffSession,
  createStaffSession,
  getSession,
  isAdminPasscodeEnvConfigured,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  recordAuditLog,
  verifyAdminEnvPasscode,
  verifyPin
} from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }
  return NextResponse.json({ authenticated: true, user: session.user }, { status: 200 });
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseInitialized();
    const body = await req.json();
    const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';

    if (!userId || !pin) {
      return NextResponse.json(
        { success: false, error: 'User ID and security PIN are required.' },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!dbUser) {
      return NextResponse.json(
        { success: false, error: 'Staff account not found.' },
        { status: 404 }
      );
    }

    if (!dbUser.active) {
      await recordAuditLog({
        action: 'LOGIN_BLOCKED_INACTIVE',
        actorId: dbUser.id,
        actorName: dbUser.name,
        actorRole: dbUser.role,
        details: 'API login blocked on pending/suspended staff account.',
        severity: 'warning'
      });
      return NextResponse.json(
        {
          success: false,
          isPendingGrant: true,
          error: 'Teller account is pending Administrator approval.'
        },
        { status: 403 }
      );
    }

    if (dbUser.lockedUntil && dbUser.lockedUntil > new Date()) {
      const secs = Math.ceil((dbUser.lockedUntil.getTime() - Date.now()) / 1000);
      return NextResponse.json(
        {
          success: false,
          error: `Too many incorrect PIN attempts. Try again in ${secs}s.`
        },
        { status: 429 }
      );
    }

    const envOverrideValid = dbUser.role === 'admin' && verifyAdminEnvPasscode(pin);
    const hashValid = verifyPin(pin, dbUser.pin);

    if (!envOverrideValid && !hashValid) {
      if (!dbUser.pin.startsWith('scrypt$') && !(dbUser.role === 'admin' && isAdminPasscodeEnvConfigured())) {
        return NextResponse.json(
          {
            success: false,
            error: 'No security PIN is configured for this account yet.'
          },
          { status: 401 }
        );
      }

      const nextAttempts = dbUser.failedAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;

      await prisma.user.update({
        where: { id: dbUser.id },
        data: {
          failedAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null
        }
      });

      await recordAuditLog({
        action: shouldLock ? 'ACCOUNT_LOCKED_BRUTE_FORCE' : 'LOGIN_FAILED',
        actorId: dbUser.id,
        actorName: dbUser.name,
        actorRole: dbUser.role,
        details: shouldLock
          ? 'Account locked for 2 minutes after 5 failed API login attempts.'
          : `Failed PIN attempt (${nextAttempts}/${MAX_FAILED_ATTEMPTS}).`,
        severity: shouldLock ? 'critical' : 'warning'
      });

      return NextResponse.json(
        {
          success: false,
          error: shouldLock
            ? 'Too many incorrect PIN attempts. Account locked for 2 minutes.'
            : `Incorrect security PIN. ${MAX_FAILED_ATTEMPTS - nextAttempts} attempt(s) remaining.`
        },
        { status: shouldLock ? 429 : 401 }
      );
    }

    await prisma.user.update({
      where: { id: dbUser.id },
      data: { failedAttempts: 0, lockedUntil: null }
    });

    const { signedToken } = await createStaffSession(dbUser.id);

    await recordAuditLog({
      action: 'LOGIN_SUCCESS',
      actorId: dbUser.id,
      actorName: dbUser.name,
      actorRole: dbUser.role,
      details: 'Staff authenticated via API login.',
      severity: 'info'
    });

    const res = NextResponse.json({
      success: true,
      user: {
        id: dbUser.id,
        name: dbUser.name,
        role: dbUser.role,
        avatar: dbUser.avatar || '👤',
        email: dbUser.email,
        active: dbUser.active
      }
    });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(signedToken));
    return res;
  } catch (error: any) {
    console.error('Error during staff login authentication:', error);
    return NextResponse.json(
      { success: false, error: 'Authentication service error. Please try again.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSession(req);
  if (session) {
    await recordAuditLog({
      action: 'POS_LOCKED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      details: 'Staff ended terminal session.',
      severity: 'info'
    });
  }
  await clearStaffSession(req);
  const res = NextResponse.json({ success: true });
  res.headers.set('Set-Cookie', buildClearSessionCookieHeader());
  return res;
}
