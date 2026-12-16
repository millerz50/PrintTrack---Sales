// app/actions/referrals.ts
'use server';

import { prisma } from '@/lib/prisma';
import { recordAuditLog, requireSession } from '@/lib/auth';
import { broadcastEvent } from '@/lib/events';
import { ReferralPartner, ReferralRecord, ReferralStatus } from '@/types';
import { revalidatePath } from 'next/cache';

function slugifyReferrer(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base || `ref-${Date.now().toString(36)}`;
}

async function matchPartnerByReferrer(referredBy: string) {
  const trimmed = referredBy.trim();
  if (!trimmed) return null;
  const normalizedSlug = slugifyReferrer(trimmed);

  const partners = await prisma.referralPartner.findMany({
    where: { active: true }
  });

  return (
    partners.find(
      p =>
        p.slug.toLowerCase() === trimmed.toLowerCase() ||
        p.slug.toLowerCase() === normalizedSlug ||
        p.name.trim().toLowerCase() === trimmed.toLowerCase() ||
        (p.phone && p.phone.replace(/[^0-9]/g, '') === trimmed.replace(/[^0-9]/g, '') && trimmed.replace(/[^0-9]/g, '').length >= 6)
    ) || null
  );
}

/**
 * Public helper to resolve `?ref=...` URL parameter cleanly.
 * Returns only display name & slug (never exposes phone numbers or notes).
 */
export async function resolveReferralSlugAction(rawRef?: string): Promise<{
  slug: string;
  displayName: string;
} | null> {
  if (!rawRef || !rawRef.trim()) return null;
  const trimmed = rawRef.trim().slice(0, 60);
  try {
    const partner = await matchPartnerByReferrer(trimmed);
    if (partner) {
      return { slug: partner.slug, displayName: partner.name };
    }
    // Format human-readable name from slug fallback (e.g. "farai-smoko" -> "Farai Smoko")
    const readable = trimmed
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
      .trim();
    return { slug: slugifyReferrer(trimmed), displayName: readable || trimmed };
  } catch {
    return null;
  }
}

/**
 * Public referral submission from the website ("Refer Someone Now").
 */
export async function submitPublicReferralAction(input: {
  referrerName: string;
  referrerPhone?: string;
  referredName: string;
  referredPhone: string;
  notes?: string;
}): Promise<{ success: boolean; data?: ReferralRecord; error?: string }> {
  try {
    const referrerName = input.referrerName?.trim().slice(0, 120);
    const referredName = input.referredName?.trim().slice(0, 120);
    const referredPhone = input.referredPhone?.trim().slice(0, 40);

    if (!referrerName) {
      return { success: false, error: 'Please enter your name (who is referring).' };
    }
    if (!referredName || !referredPhone) {
      return { success: false, error: 'Please enter the referred client name and phone/WhatsApp.' };
    }

    const matchedPartner = await matchPartnerByReferrer(referrerName);

    const created = await prisma.referral.create({
      data: {
        partnerId: matchedPartner?.id || null,
        referrerName: matchedPartner?.name || referrerName,
        referrerPhone: input.referrerPhone?.trim().slice(0, 40) || matchedPartner?.phone || null,
        referredName,
        referredPhone,
        source: 'web',
        orderAmount: 0,
        commissionAmount: 0,
        status: 'Pending',
        notes: input.notes?.trim().slice(0, 400) || null
      }
    });

    await recordAuditLog({
      action: 'PUBLIC_REFERRAL_SUBMITTED',
      actorName: referrerName,
      actorRole: 'public_client',
      targetId: created.id,
      details: `${referrerName} referred ${referredName} (${referredPhone}) via website.`,
      severity: 'info'
    });

    const record: ReferralRecord = {
      id: created.id,
      partnerId: created.partnerId || undefined,
      referrerName: created.referrerName,
      referrerPhone: created.referrerPhone || undefined,
      referredName: created.referredName,
      referredPhone: created.referredPhone || undefined,
      source: 'web',
      orderAmount: created.orderAmount,
      commissionAmount: created.commissionAmount,
      status: 'Pending',
      notes: created.notes || undefined,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString()
    };

    revalidatePath('/pos');
    broadcastEvent('referral:created', record);
    return { success: true, data: record };
  } catch (err: any) {
    console.error('[submitPublicReferralAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to save referral.' };
  }
}

export async function createReferralPartnerAction(input: {
  name: string;
  phone?: string;
  commissionRate?: number;
  notes?: string;
}): Promise<{ success: boolean; data?: ReferralPartner; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager', 'teller']);
    const name = input.name?.trim().slice(0, 120);
    if (!name) {
      return { success: false, error: 'Partner name is required.' };
    }

    const baseSlug = slugifyReferrer(name);
    let slug = baseSlug;
    let suffix = 1;
    while (await prisma.referralPartner.findUnique({ where: { slug } })) {
      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
    }

    const rate = Math.max(0, Math.min(50, Number(input.commissionRate ?? 5) || 0));

    const created = await prisma.referralPartner.create({
      data: {
        name,
        phone: input.phone?.trim().slice(0, 40) || null,
        slug,
        commissionRate: rate,
        notes: input.notes?.trim().slice(0, 300) || null,
        active: true
      }
    });

    await recordAuditLog({
      action: 'REFERRAL_PARTNER_CREATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: created.id,
      details: `Added referral partner ${created.name} (${rate}% reward rate, slug: ${created.slug}).`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return {
      success: true,
      data: {
        id: created.id,
        name: created.name,
        phone: created.phone || undefined,
        slug: created.slug,
        commissionRate: created.commissionRate,
        notes: created.notes || undefined,
        active: created.active,
        createdAt: created.createdAt.toISOString()
      }
    };
  } catch (err: any) {
    console.error('[createReferralPartnerAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to create referral partner.' };
  }
}

export async function toggleReferralPartnerAction(
  id: string,
  active: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const updated = await prisma.referralPartner.update({
      where: { id },
      data: { active }
    });

    await recordAuditLog({
      action: 'REFERRAL_PARTNER_UPDATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `${active ? 'Activated' : 'Paused'} referral partner ${updated.name}.`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (err: any) {
    console.error('[toggleReferralPartnerAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to update partner.' };
  }
}

export async function deleteReferralPartnerAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const existing = await prisma.referralPartner.findUnique({ where: { id } });
    if (!existing) return { success: true };

    await prisma.referralPartner.delete({ where: { id } });

    await recordAuditLog({
      action: 'REFERRAL_PARTNER_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Deleted referral partner ${existing.name}.`,
      severity: 'warning'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (err: any) {
    console.error('[deleteReferralPartnerAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to delete partner.' };
  }
}

export async function createManualReferralAction(input: {
  referrerName: string;
  referrerPhone?: string;
  referredName: string;
  referredPhone?: string;
  orderAmount?: number;
  notes?: string;
}): Promise<{ success: boolean; data?: ReferralRecord; error?: string }> {
  try {
    const session = await requireSession();
    const referrerName = input.referrerName?.trim().slice(0, 120);
    const referredName = input.referredName?.trim().slice(0, 120);
    if (!referrerName || !referredName) {
      return { success: false, error: 'Referrer and referred client names are required.' };
    }

    const matchedPartner = await matchPartnerByReferrer(referrerName);
    const amount = Math.max(0, Number(input.orderAmount) || 0);
    const commission =
      matchedPartner && amount > 0
        ? Math.round(amount * (matchedPartner.commissionRate / 100) * 100) / 100
        : 0;

    const created = await prisma.referral.create({
      data: {
        partnerId: matchedPartner?.id || null,
        referrerName: matchedPartner?.name || referrerName,
        referrerPhone: input.referrerPhone?.trim().slice(0, 40) || matchedPartner?.phone || null,
        referredName,
        referredPhone: input.referredPhone?.trim().slice(0, 40) || null,
        source: 'manual',
        orderAmount: amount,
        commissionAmount: commission,
        status: amount > 0 ? 'Converted' : 'Pending',
        notes: input.notes?.trim().slice(0, 400) || null
      }
    });

    await recordAuditLog({
      action: 'REFERRAL_RECORDED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: created.id,
      details: `Recorded referral: ${created.referrerName} -> ${created.referredName}.`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return {
      success: true,
      data: {
        id: created.id,
        partnerId: created.partnerId || undefined,
        referrerName: created.referrerName,
        referrerPhone: created.referrerPhone || undefined,
        referredName: created.referredName,
        referredPhone: created.referredPhone || undefined,
        source: 'manual',
        orderAmount: created.orderAmount,
        commissionAmount: created.commissionAmount,
        status: created.status as ReferralStatus,
        notes: created.notes || undefined,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString()
      }
    };
  } catch (err: any) {
    console.error('[createManualReferralAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to record referral.' };
  }
}

export async function updateReferralStatusAction(
  id: string,
  status: ReferralStatus
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const updated = await prisma.referral.update({
      where: { id },
      data: { status }
    });

    await recordAuditLog({
      action: 'REFERRAL_STATUS_UPDATED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Marked referral for ${updated.referredName} (by ${updated.referrerName}) as ${status}.`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (err: any) {
    console.error('[updateReferralStatusAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to update referral status.' };
  }
}

export async function deleteReferralAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    await prisma.referral.delete({ where: { id } });

    await recordAuditLog({
      action: 'REFERRAL_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Deleted referral record ${id}.`,
      severity: 'warning'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (err: any) {
    console.error('[deleteReferralAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to delete referral.' };
  }
}
