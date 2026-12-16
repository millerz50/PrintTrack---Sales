// app/actions/inventory.ts
'use server';

import { prisma } from '@/lib/prisma';
import { recordAuditLog, requireSession } from '@/lib/auth';
import { InventoryItem } from '@/types';
import { revalidatePath } from 'next/cache';

export async function restockInventoryAction(
  itemId: string,
  addedQty: number,
  notes: string,
  _user?: string
): Promise<{ success: boolean; newStock?: number; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const qty = Number(addedQty) || 0;
    if (qty <= 0) {
      return { success: false, error: 'Restock quantity must be positive.' };
    }

    const existing = await prisma.inventoryItem.findUnique({
      where: { id: itemId }
    });

    if (!existing) {
      return { success: false, error: 'Item not found' };
    }

    const newStock = existing.currentStock + qty;
    const today = new Date().toISOString().split('T')[0];

    await prisma.$transaction([
      prisma.inventoryItem.update({
        where: { id: itemId },
        data: {
          currentStock: newStock,
          lastRestocked: today
        }
      }),
      prisma.stockMovement.create({
        data: {
          id: `mov_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          inventoryItemId: itemId,
          itemName: existing.name,
          type: 'restock',
          quantity: qty,
          date: today,
          notes: notes || 'Manual restock via Inventory Manager',
          performedBy: session.user.name
        }
      })
    ]);

    await recordAuditLog({
      action: 'INVENTORY_RESTOCKED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: itemId,
      details: `Restocked +${qty} ${existing.unit} of ${existing.name} (new stock: ${newStock}).`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return { success: true, newStock };
  } catch (error: any) {
    console.error('[restockInventoryAction] Error:', error);
    return { success: false, error: error.message || 'Failed to restock item' };
  }
}

export async function saveInventoryItemAction(
  item: InventoryItem
): Promise<{ success: boolean; data?: InventoryItem; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);

    await prisma.inventoryItem.upsert({
      where: { id: item.id },
      create: {
        id: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        unit: item.unit,
        currentStock: item.currentStock,
        minThreshold: item.minThreshold,
        unitCost: item.unitCost,
        sellingPrice: item.sellingPrice,
        location: item.location || null,
        lastRestocked: item.lastRestocked,
        depletionRatePerDay: item.depletionRatePerDay || null
      },
      update: {
        sku: item.sku,
        name: item.name,
        category: item.category,
        unit: item.unit,
        currentStock: item.currentStock,
        minThreshold: item.minThreshold,
        unitCost: item.unitCost,
        sellingPrice: item.sellingPrice,
        location: item.location || null,
        lastRestocked: item.lastRestocked,
        depletionRatePerDay: item.depletionRatePerDay || null
      }
    });

    await recordAuditLog({
      action: 'INVENTORY_SAVED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: item.id,
      details: `Saved inventory item "${item.name}" (${item.sku}).`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return { success: true, data: item };
  } catch (error: any) {
    console.error('[saveInventoryItemAction] Error:', error);
    return { success: false, error: error.message || 'Failed to save inventory item' };
  }
}

export async function deleteInventoryItemAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) return { success: true };

    await prisma.inventoryItem.delete({ where: { id } });

    await recordAuditLog({
      action: 'INVENTORY_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Deleted inventory SKU ${existing.sku} (${existing.name}).`,
      severity: 'warning'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (error: any) {
    console.error('[deleteInventoryItemAction] Error:', error);
    return { success: false, error: error.message || 'Failed to delete inventory item' };
  }
}
