import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDatabaseInitialized } from '@/lib/dbInit';
import { getSession, hashPin, recordAuditLog } from '@/lib/auth';
import { UserRole } from '@/types';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Staff authentication required.' },
        { status: 401 }
      );
    }

    await ensureDatabaseInitialized();
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        role: true,
        avatar: true,
        email: true,
        active: true,
        createdAt: true
      },
      orderBy: { createdAt: 'asc' }
    });
    return NextResponse.json({ success: true, users });
  } catch (error: any) {
    console.error('Error fetching users:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'admin' && session.user.role !== 'manager') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    await ensureDatabaseInitialized();
    const body = await req.json();
    const { name, role, pin, email, avatar } = body;

    if (!name || !name.trim()) {
      return NextResponse.json(
        { success: false, error: 'User name is required' },
        { status: 400 }
      );
    }

    const cleanPin = typeof pin === 'string' ? pin.trim() : '';
    if (!/^\d{4,8}$/.test(cleanPin)) {
      return NextResponse.json(
        { success: false, error: 'Security PIN must be 4 to 8 numeric digits' },
        { status: 400 }
      );
    }

    const requestedRole: UserRole =
      role === 'admin' ? 'admin' : role === 'manager' ? 'manager' : 'teller';

    if (session.user.role !== 'admin' && requestedRole !== 'teller') {
      return NextResponse.json(
        { success: false, error: 'Managers can only create Teller accounts' },
        { status: 403 }
      );
    }

    const newUser = await prisma.user.create({
      data: {
        name: name.trim(),
        role: requestedRole,
        pin: hashPin(cleanPin),
        email: email ? email.trim() : null,
        avatar: avatar || (requestedRole === 'admin' ? '👑' : requestedRole === 'manager' ? '💼' : '🧑‍💼'),
        active: true
      }
    });

    await recordAuditLog({
      action: 'USER_CREATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: newUser.id,
      details: `Created ${requestedRole} account for ${newUser.name} via API.`,
      severity: requestedRole === 'admin' ? 'critical' : 'info'
    });

    return NextResponse.json(
      {
        success: true,
        user: {
          id: newUser.id,
          name: newUser.name,
          role: newUser.role,
          avatar: newUser.avatar,
          email: newUser.email,
          active: newUser.active
        }
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error in POST /api/users:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create staff user' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'admin' && session.user.role !== 'manager') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    await ensureDatabaseInitialized();
    const body = await req.json();
    const { id, name, role, pin, email, avatar, active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'User ID is required' }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    if (session.user.role !== 'admin') {
      if (existing.role !== 'teller' || (role !== undefined && role !== 'teller')) {
        return NextResponse.json(
          { success: false, error: 'Only Administrators can modify Manager or Admin accounts' },
          { status: 403 }
        );
      }
    }

    if (pin !== undefined && String(pin).trim() !== '') {
      if (!/^\d{4,8}$/.test(String(pin).trim())) {
        return NextResponse.json(
          { success: false, error: 'Security PIN must be 4 to 8 numeric digits' },
          { status: 400 }
        );
      }
    }

    if (existing.role === 'admin' && (role === 'teller' || role === 'manager' || active === false)) {
      const adminCount = await prisma.user.count({
        where: { role: 'admin', active: true, id: { not: id } }
      });
      if (adminCount === 0) {
        return NextResponse.json(
          { success: false, error: 'Cannot demote or deactivate the only remaining admin' },
          { status: 400 }
        );
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(role !== undefined
          ? { role: role === 'admin' ? 'admin' : role === 'manager' ? 'manager' : 'teller' }
          : {}),
        ...(pin !== undefined && String(pin).trim()
          ? { pin: hashPin(String(pin).trim()), failedAttempts: 0, lockedUntil: null }
          : {}),
        ...(email !== undefined ? { email: email.trim() || null } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
        ...(active !== undefined ? { active: Boolean(active) } : {})
      }
    });

    if (active === false) {
      await prisma.staffSession.deleteMany({ where: { userId: id } });
    }

    await recordAuditLog({
      action: 'USER_UPDATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: updatedUser.id,
      details: `Updated staff account for ${updatedUser.name}.`,
      severity: role === 'admin' || pin ? 'warning' : 'info'
    });

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        role: updatedUser.role,
        avatar: updatedUser.avatar,
        email: updatedUser.email,
        active: updatedUser.active
      }
    });
  } catch (error: any) {
    console.error('Error updating user:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update user' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Only Administrators can remove staff accounts.' },
        { status: 403 }
      );
    }

    await ensureDatabaseInitialized();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'User ID is required' }, { status: 400 });
    }
    if (id === session.user.id) {
      return NextResponse.json(
        { success: false, error: 'Cannot delete your own active account' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return NextResponse.json(
        { success: true, message: 'User already deleted or not found', deletedId: id },
        { status: 200 }
      );
    }

    if (user.role === 'admin') {
      const otherAdmins = await prisma.user.count({
        where: { role: 'admin', id: { not: id } }
      });
      if (otherAdmins === 0) {
        return NextResponse.json(
          { success: false, error: 'Cannot delete the only admin user' },
          { status: 400 }
        );
      }
    }

    await prisma.user.delete({ where: { id } });

    await recordAuditLog({
      action: 'USER_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Removed staff user ${user.name} (${user.role}).`,
      severity: 'critical'
    });

    return NextResponse.json({ success: true, deletedId: id });
  } catch (error: any) {
    console.error('Error deleting user:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete user' },
      { status: 500 }
    );
  }
}
