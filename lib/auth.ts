import crypto from 'crypto';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import { ensureDatabaseInitialized } from './dbInit';
import { User, UserRole } from '@/types';

export const SESSION_COOKIE_NAME = 'magen_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 2 * 60 * 1000; // 2 minutes

const globalForSecret = globalThis as unknown as {
  __magenSessionSecret?: string;
};

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (!globalForSecret.__magenSessionSecret) {
    globalForSecret.__magenSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForSecret.__magenSessionSecret;
}

export function hashPin(pin: string): string {
  const clean = pin.trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPin(pin: string, storedHash: string | null | undefined): boolean {
  if (!pin || !storedHash || !storedHash.startsWith('scrypt$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(pin.trim(), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function isAdminPasscodeEnvConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 4);
}

export function verifyAdminEnvPasscode(pin: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (!envPass || envPass.length < 4) return false;
  const a = Buffer.from(pin.trim(), 'utf8');
  const b = Buffer.from(envPass, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminClaimed(): Promise<boolean> {
  if (isAdminPasscodeEnvConfigured()) return true;
  await ensureDatabaseInitialized();
  const claimedAdmin = await prisma.user.findFirst({
    where: {
      role: 'admin',
      active: true,
      pin: { startsWith: 'scrypt$' }
    },
    select: { id: true }
  });
  return Boolean(claimedAdmin);
}

function signToken(rawToken: string): string {
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(rawToken)
    .digest('hex');
  return `${rawToken}.${sig}`;
}

function verifySignedToken(signedToken: string): string | null {
  const dotIdx = signedToken.indexOf('.');
  if (dotIdx <= 0) return null;
  const rawToken = signedToken.slice(0, dotIdx);
  const sig = signedToken.slice(dotIdx + 1);
  if (!rawToken || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(rawToken)
    .digest('hex');

  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || a.length === 0) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;
  return rawToken;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export interface AuthenticatedSession {
  sessionId: string;
  user: User;
}

export async function createStaffSession(userId: string): Promise<{
  signedToken: string;
  expiresAt: Date;
}> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.staffSession.create({
    data: {
      tokenHash,
      userId,
      expiresAt
    }
  });

  // Clean up expired sessions in background
  prisma.staffSession
    .deleteMany({ where: { expiresAt: { lt: new Date() } } })
    .catch(() => {});

  const signedToken = signToken(rawToken);

  try {
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: Math.floor(SESSION_TTL_MS / 1000)
    });
  } catch {
    // Route handlers can also set Set-Cookie header directly
  }

  return { signedToken, expiresAt };
}

export function buildSessionCookieHeader(signedToken: string): string {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(signedToken)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`;
}

export function buildClearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
}

export async function clearStaffSession(req?: Request): Promise<void> {
  let signedToken: string | undefined;

  if (req) {
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      signedToken = authHeader.slice(7).trim();
    }
  }

  if (!signedToken) {
    try {
      const cookieStore = await cookies();
      signedToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      cookieStore.set(SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
        maxAge: 0
      });
    } catch {
      // ignore
    }
  }

  if (signedToken) {
    const raw = verifySignedToken(decodeURIComponent(signedToken));
    if (raw) {
      await prisma.staffSession
        .deleteMany({ where: { tokenHash: hashToken(raw) } })
        .catch(() => {});
    }
  }
}

export async function getSession(req?: Request): Promise<AuthenticatedSession | null> {
  try {
    await ensureDatabaseInitialized();
    let signedToken: string | undefined;

    if (req) {
      const authHeader = req.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        signedToken = authHeader.slice(7).trim();
      }
    }

    if (!signedToken) {
      const cookieStore = await cookies();
      const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      if (rawCookie) {
        signedToken = decodeURIComponent(rawCookie);
      }
    }

    if (!signedToken) return null;

    const rawToken = verifySignedToken(signedToken);
    if (!rawToken) return null;

    const session = await prisma.staffSession.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: true }
    });

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        await prisma.staffSession.delete({ where: { id: session.id } }).catch(() => {});
      }
      return null;
    }

    if (!session.user || !session.user.active) {
      return null;
    }

    // Ensure user has valid credentials (either scrypt hash or env passcode for admin)
    const hasValidCreds =
      session.user.pin.startsWith('scrypt$') ||
      (session.user.role === 'admin' && isAdminPasscodeEnvConfigured());
    if (!hasValidCreds) {
      return null;
    }

    // Touch lastSeen opportunistically (at most every 2 minutes)
    if (Date.now() - session.lastSeen.getTime() > 120_000) {
      prisma.staffSession
        .update({ where: { id: session.id }, data: { lastSeen: new Date() } })
        .catch(() => {});
    }

    return {
      sessionId: session.id,
      user: {
        id: session.user.id,
        name: session.user.name,
        role: session.user.role as UserRole,
        avatar: session.user.avatar || undefined,
        email: session.user.email || undefined,
        active: session.user.active
      }
    };
  } catch (err) {
    console.warn('[Auth] Session check error:', err);
    return null;
  }
}

export async function requireSession(
  allowedRoles?: UserRole[],
  req?: Request
): Promise<AuthenticatedSession> {
  const session = await getSession(req);
  if (!session) {
    throw new Error('UNAUTHORIZED: Staff authentication required.');
  }
  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    throw new Error('FORBIDDEN: Insufficient permissions for this operation.');
  }
  return session;
}

export async function recordAuditLog(params: {
  action: string;
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  targetId?: string | null;
  details?: string | null;
  severity?: 'info' | 'warning' | 'critical';
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action: params.action,
        actorId: params.actorId || null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        targetId: params.targetId || null,
        details: params.details || null,
        severity: params.severity || 'info'
      }
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to persist audit entry:', err);
  }
}
