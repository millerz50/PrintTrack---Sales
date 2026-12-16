// app/actions/services.ts
'use server';

import { prisma } from '@/lib/prisma';
import { recordAuditLog, requireSession } from '@/lib/auth';
import { ServiceItem } from '@/types';
import { revalidatePath } from 'next/cache';

export async function saveServiceItemAction(
  service: ServiceItem
): Promise<{ success: boolean; data?: ServiceItem; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);

    await prisma.serviceItem.upsert({
      where: { id: service.id },
      create: {
        id: service.id,
        code: service.code,
        name: service.name,
        category: service.category,
        unit: service.unit,
        price: Math.max(0, Number(service.price) || 0),
        active: service.active,
        inventoryItemId: service.inventoryItemId || null,
        notes: service.notes || null
      },
      update: {
        code: service.code,
        name: service.name,
        category: service.category,
        unit: service.unit,
        price: Math.max(0, Number(service.price) || 0),
        active: service.active,
        inventoryItemId: service.inventoryItemId || null,
        notes: service.notes || null
      }
    });

    await recordAuditLog({
      action: 'SERVICE_SAVED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: service.id,
      details: `Updated service "${service.name}" (${service.code}) at ${service.price.toFixed(2)}.`,
      severity: 'info'
    });

    revalidatePath('/');
    revalidatePath('/pos');
    return { success: true, data: service };
  } catch (error: any) {
    console.error('[saveServiceItemAction] Error:', error);
    return { success: false, error: error.message || 'Failed to save service item' };
  }
}

export async function deleteServiceItemAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const existing = await prisma.serviceItem.findUnique({ where: { id } });
    if (!existing) return { success: true };

    await prisma.serviceItem.delete({ where: { id } });

    await recordAuditLog({
      action: 'SERVICE_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Deleted catalog service "${existing.name}" (${existing.code}).`,
      severity: 'warning'
    });

    revalidatePath('/');
    revalidatePath('/pos');
    return { success: true };
  } catch (error: any) {
    console.error('[deleteServiceItemAction] Error:', error);
    return { success: false, error: error.message || 'Failed to delete service' };
  }
}
