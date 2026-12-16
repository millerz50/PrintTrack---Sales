// app/actions/users.ts
'use server';

import { prisma } from '@/lib/prisma';
import { ensureDatabaseInitialized } from '@/lib/dbInit';
import {
  hashPin,
  recordAuditLog,
  requireSession,
  verifyAdminEnvPasscode,
  verifyPin
} from '@/lib/auth';
import { User, UserRole } from '@/types';
import { revalidatePath } from 'next/cache';
import { broadcastEvent } from '@/lib/events';

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // ignore outside active Next.js request context
  }
}

export async function getUsersAction(): Promise<{ success: boolean; users?: User[]; error?: string }> {
  try {
    await requireSession();
    await ensureDatabaseInitialized();
    const dbUsers = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        role: true,
        email: true,
        avatar: true,
        active: true
      },
      orderBy: { createdAt: 'asc' }
    });

    const users: User[] = dbUsers.map(u => ({
      id: u.id,
      name: u.name,
      role: u.role as UserRole,
      email: u.email || undefined,
      avatar: u.avatar || undefined,
      active: u.active
    }));

    return { success: true, users };
  } catch (error: any) {
    console.error('[getUsersAction] Error:', error);
    return { success: false, error: error.message || 'Unauthorized' };
  }
}

export async function registerTellerAction(data: {
  name: string;
  pin: string;
  email?: string;
  avatar?: string;
}): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    await ensureDatabaseInitialized();

    if (!data.name || !data.name.trim()) {
      return { success: false, error: 'Full name is required to request teller access.' };
    }

    const cleanPin = data.pin?.trim() || '';
    if (!/^\d{4,8}$/.test(cleanPin)) {
      return { success: false, error: 'Security PIN must be 4 to 8 numeric digits.' };
    }

    // Self-registered accounts ALWAYS start inactive and require Admin approval
    const created = await prisma.user.create({
      data: {
        name: data.name.trim(),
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
      active: created.active
    };

    await recordAuditLog({
      action: 'TELLER_ACCESS_REQUESTED',
      actorId: created.id,
      actorName: created.name,
      actorRole: 'teller',
      details: 'Self-service teller registration submitted (pending Admin approval).',
      severity: 'info'
    });

    broadcastEvent('user:created', user);
    safeRevalidate('/pos');

    return { success: true, user };
  } catch (error: any) {
    console.error('[registerTellerAction] Error:', error);
    return { success: false, error: error.message || 'Failed to register teller.' };
  }
}

export async function grantTellerAccessAction(
  userId: string,
  active: boolean,
  role?: UserRole
): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    const session = await requireSession(['admin']);
    await ensureDatabaseInitialized();

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      return { success: false, error: 'User account not found.' };
    }

    if (existing.role === 'admin' && !active) {
      const otherAdmins = await prisma.user.count({
        where: { role: 'admin', active: true, id: { not: userId } }
      });
      if (otherAdmins === 0) {
        return { success: false, error: 'Cannot deactivate the only remaining active Administrator.' };
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        active,
        failedAttempts: 0,
        lockedUntil: null,
        ...(role ? { role } : {})
      }
    });

    if (!active) {
      await prisma.staffSession.deleteMany({ where: { userId } });
    }

    const user: User = {
      id: updated.id,
      name: updated.name,
      role: updated.role as UserRole,
      email: updated.email || undefined,
      avatar: updated.avatar || undefined,
      active: updated.active
    };

    await recordAuditLog({
      action: active ? 'USER_ACCESS_GRANTED' : 'USER_ACCESS_REVOKED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: updated.id,
      details: `${active ? 'Granted POS access to' : 'Revoked POS access for'} ${updated.name} (${updated.role}).`,
      severity: active ? 'info' : 'warning'
    });

    broadcastEvent('user:updated', user);
    safeRevalidate('/pos');

    return { success: true, user };
  } catch (error: any) {
    console.error('[grantTellerAccessAction] Error:', error);
    return { success: false, error: error.message || 'Failed to update teller access.' };
  }
}

export async function quickAdminGrantAction(
  adminPin: string,
  targetUserId: string,
  role: UserRole = 'teller'
): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    await ensureDatabaseInitialized();

    const cleanAdminPin = adminPin?.trim() || '';
    if (!cleanAdminPin) {
      return { success: false, error: 'Administrator PIN is required.' };
    }

    const admins = await prisma.user.findMany({
      where: { role: 'admin', active: true }
    });

    const authorizedAdmin = admins.find(
      a => verifyAdminEnvPasscode(cleanAdminPin) || verifyPin(cleanAdminPin, a.pin)
    );

    if (!authorizedAdmin) {
      await recordAuditLog({
        action: 'ADMIN_GRANT_FAILED',
        actorName: 'Unauthenticated Gate',
        actorRole: 'unknown',
        targetId: targetUserId,
        details: 'Invalid Administrator PIN entered during teller approval attempt.',
        severity: 'warning'
      });
      return { success: false, error: 'Invalid Administrator PIN.' };
    }

    const target = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!target) {
      return { success: false, error: 'Target staff account not found.' };
    }
    if (!target.pin.startsWith('scrypt$')) {
      return { success: false, error: 'Target staff member must have a PIN configured first.' };
    }

    const safeRole: UserRole = role === 'manager' ? 'manager' : 'teller';
    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        active: true,
        role: target.role === 'admin' ? 'admin' : safeRole,
        failedAttempts: 0,
        lockedUntil: null
      }
    });

    const user: User = {
      id: updated.id,
      name: updated.name,
      role: updated.role as UserRole,
      email: updated.email || undefined,
      avatar: updated.avatar || undefined,
      active: updated.active
    };

    await recordAuditLog({
      action: 'USER_ACCESS_GRANTED',
      actorId: authorizedAdmin.id,
      actorName: authorizedAdmin.name,
      actorRole: 'admin',
      targetId: updated.id,
      details: `Approved ${updated.name} as ${updated.role}.`,
      severity: 'info'
    });

    broadcastEvent('user:updated', user);
    safeRevalidate('/pos');

    return { success: true, user };
  } catch (error: any) {
    console.error('[quickAdminGrantAction] Error:', error);
    return { success: false, error: error.message || 'Failed to authorize and grant user.' };
  }
}

export async function createUserAction(data: {
  name: string;
  role: UserRole;
  pin: string;
  email?: string;
  avatar?: string;
}): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    await ensureDatabaseInitialized();

    if (!data.name || !data.name.trim()) {
      return { success: false, error: 'Staff name is required' };
    }

    const cleanPin = data.pin?.trim() || '';
    if (!/^\d{4,8}$/.test(cleanPin)) {
      return { success: false, error: 'Security PIN must be 4 to 8 numeric digits' };
    }

    // Only admins can create admins or managers
    if (session.user.role !== 'admin' && data.role !== 'teller') {
      return { success: false, error: 'Managers can only create Teller accounts.' };
    }

    const validRole: UserRole =
      data.role === 'admin' ? 'admin' : data.role === 'manager' ? 'manager' : 'teller';

    const defaultAvatar =
      validRole === 'admin' ? '👑' : validRole === 'manager' ? '💼' : '🧑‍💼';

    const created = await prisma.user.create({
      data: {
        name: data.name.trim(),
        role: validRole,
        pin: hashPin(cleanPin),
        email: data.email?.trim() || null,
        avatar: data.avatar || defaultAvatar,
        active: true
      }
    });

    const user: User = {
      id: created.id,
      name: created.name,
      role: created.role as UserRole,
      email: created.email || undefined,
      avatar: created.avatar || undefined,
      active: created.active
    };

    await recordAuditLog({
      action: 'USER_CREATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: created.id,
      details: `Created ${validRole} account for ${created.name}.`,
      severity: validRole === 'admin' ? 'critical' : 'info'
    });

    broadcastEvent('user:created', user);
    safeRevalidate('/pos');

    return { success: true, user };
  } catch (error: any) {
    console.error('[createUserAction] Error:', error);
    return { success: false, error: error.message || 'Failed to create staff member' };
  }
}

export async function updateUserAction(
  id: string,
  data: {
    name?: string;
    role?: UserRole;
    pin?: string;
    email?: string;
    avatar?: string;
    active?: boolean;
  }
): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    await ensureDatabaseInitialized();

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: 'Staff member not found' };
    }

    // Managers cannot modify admins or other managers or escalate privileges
    if (session.user.role !== 'admin') {
      if (existing.role !== 'teller' || (data.role && data.role !== 'teller')) {
        return { success: false, error: 'Only Administrators can modify Manager or Admin accounts.' };
      }
    }

    if (data.pin !== undefined && data.pin.trim() !== '') {
      if (!/^\d{4,8}$/.test(data.pin.trim())) {
        return { success: false, error: 'Security PIN must be 4 to 8 numeric digits.' };
      }
    }

    if (existing.role === 'admin' && ((data.role && data.role !== 'admin') || data.active === false)) {
      const adminCount = await prisma.user.count({
        where: { role: 'admin', active: true, id: { not: id } }
      });
      if (adminCount === 0) {
        return { success: false, error: 'Cannot demote or deactivate the only remaining admin' };
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.role !== undefined ? { role: data.role } : {}),
        ...(data.pin !== undefined && data.pin.trim() ? { pin: hashPin(data.pin.trim()), failedAttempts: 0, lockedUntil: null } : {}),
        ...(data.email !== undefined ? { email: data.email.trim() || null } : {}),
        ...(data.avatar !== undefined ? { avatar: data.avatar } : {}),
        ...(data.active !== undefined ? { active: data.active } : {})
      }
    });

    if (data.active === false) {
      await prisma.staffSession.deleteMany({ where: { userId: id } });
    }

    const user: User = {
      id: updated.id,
      name: updated.name,
      role: updated.role as UserRole,
      email: updated.email || undefined,
      avatar: updated.avatar || undefined,
      active: updated.active
    };

    await recordAuditLog({
      action: 'USER_UPDATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: updated.id,
      details: `Updated staff account for ${updated.name}${data.pin ? ' (PIN rotated)' : ''}.`,
      severity: data.role === 'admin' || data.pin ? 'warning' : 'info'
    });

    broadcastEvent('user:updated', user);
    safeRevalidate('/pos');

    return { success: true, user };
  } catch (error: any) {
    console.error('[updateUserAction] Error:', error);
    return { success: false, error: error.message || 'Failed to update staff member' };
  }
}

export async function deleteUserAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin']);
    await ensureDatabaseInitialized();

    if (id === session.user.id) {
      return { success: false, error: 'You cannot delete your own active session account.' };
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return { success: true };
    }

    if (existing.role === 'admin') {
      const otherAdmins = await prisma.user.count({
        where: { role: 'admin', id: { not: id } }
      });
      if (otherAdmins === 0) {
        return { success: false, error: 'Cannot delete the only admin staff member' };
      }
    }

    await prisma.user.delete({ where: { id } });

    await recordAuditLog({
      action: 'USER_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Deleted staff account ${existing.name} (${existing.role}).`,
      severity: 'critical'
    });

    broadcastEvent('user:deleted', { id });
    safeRevalidate('/pos');

    return { success: true };
  } catch (error: any) {
    console.error('[deleteUserAction] Error:', error);
    return { success: false, error: error.message || 'Failed to delete staff member' };
  }
}
