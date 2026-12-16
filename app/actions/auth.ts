'use server';

import { prisma } from '@/lib/prisma';
import { ensureDatabaseInitialized } from '@/lib/dbInit';
import {
  clearStaffSession,
  createStaffSession,
  getSession,
  hashPin,
  isAdminClaimed,
  isAdminPasscodeEnvConfigured,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  recordAuditLog,
  requireSession,
  verifyAdminEnvPasscode,
  verifyPin
} from '@/lib/auth';
import { User, UserRole } from '@/types';
import { revalidatePath } from 'next/cache';
import { broadcastEvent } from '@/lib/events';

export interface StaffProfileSummary {
  id: string;
  name: string;
  role: UserRole;
  avatar?: string;
  active: boolean;
  hasPinConfigured: boolean;
  lockedUntil?: string | null;
}

export interface AuthGateState {
  isAdminClaimed: boolean;
  envPasscodeActive: boolean;
  staffProfiles: StaffProfileSummary[];
}

export async function getAuthGateStateAction(): Promise<AuthGateState> {
  await ensureDatabaseInitialized();
  const [claimed, dbUsers] = await Promise.all([
    isAdminClaimed(),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        role: true,
        avatar: true,
        active: true,
        pin: true,
        lockedUntil: true
      },
      orderBy: { createdAt: 'asc' }
    })
  ]);

  const envActive = isAdminPasscodeEnvConfigured();

  return {
    isAdminClaimed: claimed,
    envPasscodeActive: envActive,
    staffProfiles: dbUsers.map(u => ({
      id: u.id,
      name: u.name,
      role: u.role as UserRole,
      avatar: u.avatar || undefined,
      active: u.active,
      hasPinConfigured: u.pin.startsWith('scrypt$') || (u.role === 'admin' && envActive),
      lockedUntil: u.lockedUntil ? u.lockedUntil.toISOString() : null
    }))
  };
}

export async function claimAdminAccessAction(data: {
  name: string;
  pin: string;
  email?: string;
}): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    await ensureDatabaseInitialized();

    const alreadyClaimed = await isAdminClaimed();
    if (alreadyClaimed) {
      return {
        success: false,
        error: 'Administrator access has already been claimed. Sign in with your Admin PIN.'
      };
    }

    const cleanName = data.name?.trim();
    const cleanPin = data.pin?.trim();

    if (!cleanName || cleanName.length < 2) {
      return { success: false, error: 'Please enter the Administrator full name.' };
    }
    if (!cleanPin || !/^\d{4,8}$/.test(cleanPin)) {
      return { success: false, error: 'Security PIN must be 4 to 8 numeric digits.' };
    }

    const hashed = hashPin(cleanPin);

    // Find existing unclaimed admin shell or create a fresh admin user atomically
    const existingAdmin = await prisma.user.findFirst({
      where: { role: 'admin' },
      orderBy: { createdAt: 'asc' }
    });

    const adminRecord = existingAdmin
      ? await prisma.user.update({
          where: { id: existingAdmin.id },
          data: {
            name: cleanName,
            pin: hashed,
            email: data.email?.trim() || existingAdmin.email || null,
            active: true,
            failedAttempts: 0,
            lockedUntil: null
          }
        })
      : await prisma.user.create({
          data: {
            id: 'usr_admin',
            name: cleanName,
            role: 'admin',
            pin: hashed,
            email: data.email?.trim() || null,
            avatar: '👑',
            active: true
          }
        });

    await createStaffSession(adminRecord.id);

    await recordAuditLog({
      action: 'ADMIN_CLAIMED',
      actorId: adminRecord.id,
      actorName: adminRecord.name,
      actorRole: 'admin',
      details: 'Initial administrator PIN claimed and terminal secured.',
      severity: 'critical'
    });

    revalidatePath('/pos');
    revalidatePath('/');

    return {
      success: true,
      user: {
        id: adminRecord.id,
        name: adminRecord.name,
        role: 'admin',
        avatar: adminRecord.avatar || '👑',
        email: adminRecord.email || undefined,
        active: true
      }
    };
  } catch (err: any) {
    console.error('[claimAdminAccessAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to configure administrator access.' };
  }
}

export async function loginStaffAction(
  userId: string,
  pin: string
): Promise<{ success: boolean; user?: User; error?: string; isPendingGrant?: boolean }> {
  try {
    await ensureDatabaseInitialized();

    const cleanPin = pin?.trim() || '';
    if (!userId || !cleanPin) {
      return { success: false, error: 'Please select a staff account and enter your PIN.' };
    }

    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!dbUser) {
      return { success: false, error: 'Staff account not found.' };
    }

    if (!dbUser.active) {
      await recordAuditLog({
        action: 'LOGIN_BLOCKED_INACTIVE',
        actorId: dbUser.id,
        actorName: dbUser.name,
        actorRole: dbUser.role,
        details: 'Attempted sign-in on pending/suspended staff account.',
        severity: 'warning'
      });
      return {
        success: false,
        isPendingGrant: true,
        error: 'This account is pending Administrator approval and cannot access the POS yet.'
      };
    }

    if (dbUser.lockedUntil && dbUser.lockedUntil > new Date()) {
      const secs = Math.ceil((dbUser.lockedUntil.getTime() - Date.now()) / 1000);
      return {
        success: false,
        error: `Too many incorrect PIN attempts. Try again in ${secs}s.`
      };
    }

    // Check credentials: env ADMIN_PASSCODE (admin only) OR scrypt hash in SQLite
    const envOverrideValid = dbUser.role === 'admin' && verifyAdminEnvPasscode(cleanPin);
    const hashValid = verifyPin(cleanPin, dbUser.pin);

    if (!envOverrideValid && !hashValid) {
      if (!dbUser.pin.startsWith('scrypt$') && !(dbUser.role === 'admin' && isAdminPasscodeEnvConfigured())) {
        return {
          success: false,
          error: 'No security PIN is configured for this account yet. Ask an Administrator to set a PIN.'
        };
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
          ? 'Account temporarily locked after 5 consecutive incorrect PIN attempts.'
          : `Failed PIN attempt (${nextAttempts}/${MAX_FAILED_ATTEMPTS}).`,
        severity: shouldLock ? 'critical' : 'warning'
      });

      return {
        success: false,
        error: shouldLock
          ? 'Too many incorrect PIN attempts. Account locked for 2 minutes.'
          : `Incorrect PIN. ${MAX_FAILED_ATTEMPTS - nextAttempts} attempt(s) remaining.`
      };
    }

    // Success: reset failed attempts and create server-side session
    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null
      }
    });

    await createStaffSession(dbUser.id);

    await recordAuditLog({
      action: 'LOGIN_SUCCESS',
      actorId: dbUser.id,
      actorName: dbUser.name,
      actorRole: dbUser.role,
      details: 'Staff member unlocked POS terminal.',
      severity: 'info'
    });

    revalidatePath('/pos');
    revalidatePath('/');

    return {
      success: true,
      user: {
        id: dbUser.id,
        name: dbUser.name,
        role: dbUser.role as UserRole,
        avatar: dbUser.avatar || undefined,
        email: dbUser.email || undefined,
        active: dbUser.active
      }
    };
  } catch (err: any) {
    console.error('[loginStaffAction] Error:', err);
    return { success: false, error: 'Authentication service error. Please try again.' };
  }
}

export async function logoutStaffAction(): Promise<{ success: boolean }> {
  try {
    const session = await getSession();
    if (session) {
      await recordAuditLog({
        action: 'POS_LOCKED',
        actorId: session.user.id,
        actorName: session.user.name,
        actorRole: session.user.role,
        details: 'Staff member locked terminal and ended session.',
        severity: 'info'
      });
    }
    await clearStaffSession();
    revalidatePath('/pos');
    revalidatePath('/');
    return { success: true };
  } catch {
    return { success: true };
  }
}

export async function requestTellerRegistrationAction(data: {
  name: string;
  pin: string;
  email?: string;
  avatar?: string;
}): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    await ensureDatabaseInitialized();

    const cleanName = data.name?.trim();
    const cleanPin = data.pin?.trim() || '';

    if (!cleanName || cleanName.length < 2) {
      return { success: false, error: 'Full name is required.' };
    }
    if (!/^\d{4,8}$/.test(cleanPin)) {
      return { success: false, error: 'Security PIN must be 4 to 8 numeric digits.' };
    }

    // Security rule: self-registration ALWAYS creates a pending (active: false), teller-only account
    const created = await prisma.user.create({
      data: {
        name: cleanName,
        role: 'teller',
        pin: hashPin(cleanPin),
        email: data.email?.trim() || null,
        avatar: data.avatar || '🧑‍💼',
        active: false
      }
    });

    const user: User = {
      id: created.id,
      name: created.name,
      role: 'teller',
      email: created.email || undefined,
      avatar: created.avatar || undefined,
      active: false
    };

    await recordAuditLog({
      action: 'TELLER_ACCESS_REQUESTED',
      actorId: created.id,
      actorName: created.name,
      actorRole: 'teller',
      details: 'New teller access request submitted (pending administrator approval).',
      severity: 'info'
    });

    broadcastEvent('user:created', user);
    revalidatePath('/pos');

    return { success: true, user };
  } catch (err: any) {
    console.error('[requestTellerRegistrationAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to submit teller request.' };
  }
}

export async function getAuditLogsAction(): Promise<{
  success: boolean;
  logs?: Array<{
    id: string;
    action: string;
    actorId?: string | null;
    actorName: string;
    actorRole: string;
    targetId?: string | null;
    details?: string | null;
    severity: string;
    createdAt: string;
  }>;
  activeSessionsCount?: number;
  error?: string;
}> {
  try {
    await requireSession(['admin', 'manager']);
    const [logs, activeSessionsCount] = await Promise.all([
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100
      }),
      prisma.staffSession.count({
        where: { expiresAt: { gt: new Date() } }
      })
    ]);

    return {
      success: true,
      activeSessionsCount,
      logs: logs.map(l => ({
        id: l.id,
        action: l.action,
        actorId: l.actorId,
        actorName: l.actorName,
        actorRole: l.actorRole,
        targetId: l.targetId,
        details: l.details,
        severity: l.severity,
        createdAt: l.createdAt.toISOString()
      }))
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Unauthorized' };
  }
}

export async function revokeOtherSessionsAction(): Promise<{ success: boolean; revokedCount?: number; error?: string }> {
  try {
    const session = await requireSession(['admin']);
    const result = await prisma.staffSession.deleteMany({
      where: { id: { not: session.sessionId } }
    });

    await recordAuditLog({
      action: 'SESSIONS_REVOKED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      details: `Revoked ${result.count} other active terminal session(s).`,
      severity: 'critical'
    });

    return { success: true, revokedCount: result.count };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to revoke sessions.' };
  }
}
