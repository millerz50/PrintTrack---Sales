// app/actions/quotations.ts
'use server';

import { prisma } from '@/lib/prisma';
import { getSession, recordAuditLog, requireSession } from '@/lib/auth';
import { Quotation, QuotationStatus } from '@/types';
import { revalidatePath } from 'next/cache';
import { broadcastEvent } from '@/lib/events';

export async function createQuotationAction(
  quotation: Quotation
): Promise<{ success: boolean; data?: Quotation; error?: string }> {
  try {
    const session = await getSession();

    if (!quotation.customerName?.trim()) {
      return { success: false, error: 'Customer name is required.' };
    }
    if (!quotation.items || quotation.items.length === 0) {
      return { success: false, error: 'Quotation must include at least one item.' };
    }

    // For unauthenticated public showcase submissions, verify prices against catalog where possible
    // and enforce strict 'Sent' status & 'Online Web Request' attribution.
    let verifiedSubtotal = 0;
    const dbServices = await prisma.serviceItem.findMany({ where: { active: true } });

    const normalizedItems = quotation.items.map(item => {
      const qty = Math.max(1, Math.min(100_000, Math.round(Number(item.quantity) || 1)));
      let unitPrice = Math.max(0, Number(item.unitPrice) || 0);

      if (!session) {
        const matched = dbServices.find(
          s =>
            s.name.toLowerCase() === item.description.trim().toLowerCase() ||
            s.category === item.category
        );
        if (matched && sHasExactMatch(matched.name, item.description)) {
          unitPrice = matched.price;
        }
      }

      const totalPrice = Math.round(unitPrice * qty * 100) / 100;
      verifiedSubtotal += totalPrice;
      return {
        id: item.id,
        inventoryItemId: item.inventoryItemId || null,
        description: item.description.trim().slice(0, 200),
        category: item.category,
        quantity: qty,
        unitPrice,
        totalPrice,
        unit: item.unit || null,
        notes: item.notes?.slice(0, 400) || null
      };
    });

    verifiedSubtotal = Math.round(verifiedSubtotal * 100) / 100;

    const discount = session ? Math.max(0, Number(quotation.discount) || 0) : 0;

    const taxRate = session ? Math.max(0, Number(quotation.taxRate) || 0) : 0;
    const taxAmount = session ? Math.round(((verifiedSubtotal - discount) * (taxRate / 100)) * 100) / 100 : 0;
    const totalAmount = Math.max(0, Math.round((verifiedSubtotal - discount + taxAmount) * 100) / 100);

    const status: QuotationStatus = session ? quotation.status : 'Sent';
    const preparedBy = session ? session.user.name : 'Online Web Request';

    await prisma.quotation.create({
      data: {
        id: quotation.id,
        quoteNumber: quotation.quoteNumber,
        date: quotation.date,
        validUntil: quotation.validUntil,
        customerName: quotation.customerName.trim().slice(0, 120),
        customerPhone: quotation.customerPhone?.trim().slice(0, 40) || null,
        customerEmail: quotation.customerEmail?.trim().slice(0, 120) || null,
        customerAddress: quotation.customerAddress?.trim().slice(0, 200) || null,
        subtotal: verifiedSubtotal,
        taxRate,
        taxAmount,
        discount,
        totalAmount,
        status,
        notes: quotation.notes?.slice(0, 800) || null,
        terms: quotation.terms?.slice(0, 500) || null,
        preparedBy,
        referredBy: quotation.referredBy?.trim().slice(0, 120) || null,
        convertedReceiptId: session ? quotation.convertedReceiptId || null : null,
        items: {
          create: normalizedItems
        }
      }
    });

    const sanitized: Quotation = {
      ...quotation,
      subtotal: verifiedSubtotal,
      taxRate,
      taxAmount,
      discount,
      totalAmount,
      status,
      preparedBy
    };

    const refInput = quotation.referredBy?.trim();
    if (refInput) {
      const partners = await prisma.referralPartner.findMany({ where: { active: true } });
      const matchedPartner = partners.find(
        p =>
          p.slug.toLowerCase() === refInput.toLowerCase() ||
          p.name.trim().toLowerCase() === refInput.toLowerCase()
      );
      const commissionAmount = matchedPartner
        ? Math.round(totalAmount * (matchedPartner.commissionRate / 100) * 100) / 100
        : 0;

      await prisma.referral.create({
        data: {
          partnerId: matchedPartner?.id || null,
          referrerName: matchedPartner?.name || refInput.slice(0, 120),
          referrerPhone: matchedPartner?.phone || null,
          referredName: quotation.customerName.trim().slice(0, 120),
          referredPhone: quotation.customerPhone?.trim().slice(0, 40) || null,
          source: session ? 'pos' : 'web',
          quotationId: quotation.id,
          orderAmount: totalAmount,
          commissionAmount,
          status: 'Pending',
          notes: `Linked to Quotation ${quotation.quoteNumber}`
        }
      });
    }

    if (session) {
      await recordAuditLog({
        action: 'QUOTATION_CREATED',
        actorId: session.user.id,
        actorName: session.user.name,
        actorRole: session.user.role,
        targetId: quotation.id,
        details: `Created quotation ${quotation.quoteNumber} for ${quotation.customerName} (${totalAmount.toFixed(2)}).`,
        severity: 'info'
      });
    } else {
      await recordAuditLog({
        action: 'WEB_COTATION_SUBMITTED',
        actorName: quotation.customerName.trim(),
        actorRole: 'public_client',
        targetId: quotation.id,
        details: `Public web cotation ${quotation.quoteNumber} submitted (${totalAmount.toFixed(2)}).`,
        severity: 'info'
      });
    }

    revalidatePath('/pos');
    broadcastEvent('quotation:created', sanitized);
    return { success: true, data: sanitized };
  } catch (error: any) {
    console.error('[createQuotationAction] Error:', error);
    return { success: false, error: error.message || 'Failed to save quotation to database' };
  }
}

function sHasExactMatch(serviceName: string, desc: string): boolean {
  return serviceName.trim().toLowerCase() === desc.trim().toLowerCase();
}

export async function updateQuotationStatusAction(
  id: string,
  status: QuotationStatus,
  convertedReceiptId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession();
    await prisma.quotation.update({
      where: { id },
      data: {
        status,
        ...(convertedReceiptId ? { convertedReceiptId } : {})
      }
    });

    if (status === 'Converted') {
      await prisma.referral.updateMany({
        where: { quotationId: id, status: 'Pending' },
        data: {
          status: 'Converted',
          ...(convertedReceiptId ? { receiptId: convertedReceiptId } : {})
        }
      });
    }

    await recordAuditLog({
      action: 'QUOTATION_STATUS_UPDATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Updated quotation status to ${status}.`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (error: any) {
    console.error('[updateQuotationStatusAction] Error:', error);
    return { success: false, error: error.message || 'Failed to update quotation' };
  }
}

export async function deleteQuotationAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    await prisma.quotation.delete({ where: { id } });

    await recordAuditLog({
      action: 'QUOTATION_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Deleted quotation ${id}.`,
      severity: 'warning'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (error: any) {
    console.error('[deleteQuotationAction] Error:', error);
    return { success: false, error: error.message || 'Failed to delete quotation' };
  }
}
