// app/actions/sales.ts
'use server';

import { prisma } from '@/lib/prisma';
import { recordAuditLog, requireSession } from '@/lib/auth';
import { SaleReceipt } from '@/types';
import { revalidatePath } from 'next/cache';
import { broadcastEvent } from '@/lib/events';

export async function createSaleReceiptAction(
  receipt: SaleReceipt
): Promise<{ success: boolean; data?: SaleReceipt; error?: string }> {
  try {
    const session = await requireSession();

    if (!receipt.items || receipt.items.length === 0) {
      return { success: false, error: 'Sale receipt must include at least one item.' };
    }

    const subtotal = receipt.items.reduce(
      (sum, item) => sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Number(item.quantity) || 1),
      0
    );
    const discount = Math.max(0, Number(receipt.discount) || 0);
    const tax = Math.max(0, Number(receipt.tax) || 0);
    const totalAmount = Math.max(0, subtotal - discount + tax);

    const created = await prisma.$transaction(async tx => {
      const rec = await tx.saleReceipt.create({
        data: {
          id: receipt.id,
          receiptNumber: receipt.receiptNumber,
          date: receipt.date,
          customerName: receipt.customerName || null,
          customerPhone: receipt.customerPhone || null,
          subtotal,
          discount,
          tax,
          totalAmount,
          paymentMethod: receipt.paymentMethod,
          tellerId: session.user.id,
          tellerName: session.user.name,
          referredBy: receipt.referredBy?.trim().slice(0, 120) || null,
          notes: receipt.notes || null,
          synced: true,
          items: {
            create: receipt.items.map(item => {
              const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
              const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
              return {
                id: item.id,
                inventoryItemId: item.inventoryItemId || null,
                description: item.description,
                category: item.category,
                quantity: qty,
                unitPrice,
                totalPrice: unitPrice * qty,
                stockDeductionQty: item.stockDeductionQty || null
              };
            })
          }
        },
        include: { items: true }
      });

      for (const item of receipt.items) {
        if (item.inventoryItemId) {
          const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
          const deductQty = (item.stockDeductionQty ?? 1) * qty;
          if (deductQty > 0) {
            const currentItem = await tx.inventoryItem.findUnique({
              where: { id: item.inventoryItemId }
            });
            if (currentItem) {
              const newStock = Math.max(0, currentItem.currentStock - deductQty);
              await tx.inventoryItem.update({
                where: { id: item.inventoryItemId },
                data: { currentStock: newStock }
              });
              await tx.stockMovement.create({
                data: {
                  id: `mov_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  inventoryItemId: item.inventoryItemId,
                  itemName: currentItem.name,
                  type: 'sale_deduction',
                  quantity: -deductQty,
                  date: receipt.date.split('T')[0] || new Date().toISOString().split('T')[0],
                  notes: `Sold via Receipt #${receipt.receiptNumber}`,
                  performedBy: session.user.name
                }
              });
            }
          }
        }
      }

      const refInput = receipt.referredBy?.trim();
      if (refInput) {
        const partners = await tx.referralPartner.findMany({ where: { active: true } });
        const matchedPartner = partners.find(
          p =>
            p.slug.toLowerCase() === refInput.toLowerCase() ||
            p.name.trim().toLowerCase() === refInput.toLowerCase()
        );
        const commissionAmount = matchedPartner
          ? Math.round(totalAmount * (matchedPartner.commissionRate / 100) * 100) / 100
          : 0;

        await tx.referral.create({
          data: {
            partnerId: matchedPartner?.id || null,
            referrerName: matchedPartner?.name || refInput.slice(0, 120),
            referrerPhone: matchedPartner?.phone || null,
            referredName: receipt.customerName?.trim() || `Walk-in (${receipt.receiptNumber})`,
            referredPhone: receipt.customerPhone?.trim() || null,
            source: 'pos',
            receiptId: rec.id,
            orderAmount: totalAmount,
            commissionAmount,
            status: 'Converted',
            notes: `Auto-logged from Receipt #${receipt.receiptNumber}`
          }
        });
      }

      return rec;
    });

    await recordAuditLog({
      action: 'SALE_CREATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: created.id,
      details: `Issued receipt ${created.receiptNumber} for ${totalAmount.toFixed(2)} (${created.paymentMethod}).`,
      severity: 'info'
    });

    const sanitized: SaleReceipt = {
      ...receipt,
      subtotal,
      discount,
      tax,
      totalAmount,
      tellerId: session.user.id,
      tellerName: session.user.name,
      synced: true,
      createdAt: created.createdAt.toISOString()
    };

    revalidatePath('/pos');
    broadcastEvent('sale:created', sanitized);
    return { success: true, data: sanitized };
  } catch (error: any) {
    console.error('[createSaleReceiptAction] Error:', error);
    return { success: false, error: error.message || 'Failed to record sale receipt in database' };
  }
}

export async function deleteSaleReceiptAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const existing = await prisma.saleReceipt.findUnique({ where: { id } });
    if (!existing) {
      return { success: true };
    }

    await prisma.saleItem.deleteMany({ where: { receiptId: id } });
    await prisma.saleReceipt.delete({ where: { id } });

    await recordAuditLog({
      action: 'SALE_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Voided receipt ${existing.receiptNumber} (${existing.totalAmount.toFixed(2)}).`,
      severity: 'critical'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (error: any) {
    console.error('[deleteSaleReceiptAction] Error:', error);
    return { success: false, error: error.message || 'Failed to delete sale receipt' };
  }
}
