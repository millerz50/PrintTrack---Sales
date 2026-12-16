// app/actions/appData.ts
'use server';

import { prisma } from '@/lib/prisma';
import { ensureDatabaseInitialized } from '@/lib/dbInit';
import { requireSession } from '@/lib/auth';
import {
  SaleReceipt,
  DailyExpense,
  InventoryItem,
  StockMovement,
  ServiceItem,
  Quotation,
  User,
  UserRole,
  PaymentMethod,
  ReferralPartner,
  ReferralRecord,
  ReferralStatus
} from '@/types';
import { CompanyInfo, DEFAULT_COMPANY } from '@/services/storage';

export interface DatabaseState {
  users: User[];
  company: CompanyInfo | null;
  sales: SaleReceipt[];
  expenses: DailyExpense[];
  inventory: InventoryItem[];
  stockMovements: StockMovement[];
  services: ServiceItem[];
  quotations: Quotation[];
  referralPartners: ReferralPartner[];
  referrals: ReferralRecord[];
}

export interface PublicShowcaseState {
  company: CompanyInfo;
  services: ServiceItem[];
}

/**
 * Public SSR state for the marketing showcase (`/`).
 * Never returns staff credentials, sales receipts, expenses, inventory, or customer leads.
 */
export async function getPublicShowcaseStateAction(): Promise<PublicShowcaseState> {
  try {
    await ensureDatabaseInitialized();
    const [dbCompany, dbServices] = await Promise.all([
      prisma.company.findFirst(),
      prisma.serviceItem.findMany({
        where: { active: true },
        orderBy: { name: 'asc' }
      })
    ]);

    const company: CompanyInfo = dbCompany
      ? {
          name: dbCompany.name,
          tagline: dbCompany.tagline,
          phone: dbCompany.phone,
          email: dbCompany.email,
          address: dbCompany.address,
          currency: dbCompany.currency,
          taxRate: dbCompany.taxRate,
          receiptFooter: dbCompany.receiptFooter
        }
      : DEFAULT_COMPANY;

    const services: ServiceItem[] = dbServices.map(s => ({
      id: s.id,
      code: s.code,
      name: s.name,
      category: s.category as any,
      unit: s.unit,
      price: s.price,
      active: s.active,
      inventoryItemId: s.inventoryItemId || undefined,
      notes: s.notes || undefined
    }));

    return { company, services };
  } catch (err) {
    console.error('[getPublicShowcaseStateAction] Error:', err);
    return { company: DEFAULT_COMPANY, services: [] };
  }
}

export async function getPublicServiceByCodeAction(code: string): Promise<{
  company: CompanyInfo;
  service: ServiceItem | null;
  relatedServices: ServiceItem[];
}> {
  try {
    await ensureDatabaseInitialized();
    const normalized = decodeURIComponent(code).trim();
    const [dbCompany, dbService] = await Promise.all([
      prisma.company.findFirst(),
      prisma.serviceItem.findFirst({
        where: {
          active: true,
          OR: [
            { code: { equals: normalized } },
            { code: { equals: normalized.toUpperCase() } },
            { id: { equals: normalized } }
          ]
        }
      })
    ]);

    const company: CompanyInfo = dbCompany
      ? {
          name: dbCompany.name,
          tagline: dbCompany.tagline,
          phone: dbCompany.phone,
          email: dbCompany.email,
          address: dbCompany.address,
          currency: dbCompany.currency,
          taxRate: dbCompany.taxRate,
          receiptFooter: dbCompany.receiptFooter
        }
      : DEFAULT_COMPANY;

    if (!dbService) {
      return { company, service: null, relatedServices: [] };
    }

    const dbRelated = await prisma.serviceItem.findMany({
      where: {
        active: true,
        category: dbService.category,
        id: { not: dbService.id }
      },
      orderBy: { name: 'asc' },
      take: 6
    });

    const mapItem = (s: typeof dbService): ServiceItem => ({
      id: s.id,
      code: s.code,
      name: s.name,
      category: s.category as any,
      unit: s.unit,
      price: s.price,
      active: s.active,
      inventoryItemId: s.inventoryItemId || undefined,
      notes: s.notes || undefined
    });

    return {
      company,
      service: mapItem(dbService),
      relatedServices: dbRelated.map(mapItem)
    };
  } catch (err) {
    console.error('[getPublicServiceByCodeAction] Error:', err);
    return { company: DEFAULT_COMPANY, service: null, relatedServices: [] };
  }
}

/**
 * Protected POS workspace state. Requires an authenticated server-verified staff session.
 * Never returns user PIN hashes.
 */
export async function getDatabaseStateAction(): Promise<DatabaseState | null> {
  try {
    await requireSession();
    await ensureDatabaseInitialized();

    const [
      dbUsers,
      dbCompany,
      dbSales,
      dbExpenses,
      dbInventory,
      dbMovements,
      dbServices,
      dbQuotations,
      dbReferralPartners,
      dbReferrals
    ] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          role: true,
          email: true,
          avatar: true,
          active: true
        },
        orderBy: { name: 'asc' }
      }),
      prisma.company.findFirst(),
      prisma.saleReceipt.findMany({
        include: { items: true },
        orderBy: { date: 'desc' }
      }),
      prisma.dailyExpense.findMany({
        orderBy: { date: 'desc' }
      }),
      prisma.inventoryItem.findMany({
        orderBy: { name: 'asc' }
      }),
      prisma.stockMovement.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100
      }),
      prisma.serviceItem.findMany({
        orderBy: { name: 'asc' }
      }),
      prisma.quotation.findMany({
        include: { items: true },
        orderBy: { date: 'desc' }
      }),
      prisma.referralPartner.findMany({
        orderBy: { createdAt: 'desc' }
      }),
      prisma.referral.findMany({
        orderBy: { createdAt: 'desc' }
      })
    ]);

    const users: User[] = dbUsers.map(u => ({
      id: u.id,
      name: u.name,
      role: u.role as UserRole,
      email: u.email || undefined,
      avatar: u.avatar || undefined,
      active: u.active
    }));

    const company: CompanyInfo | null = dbCompany
      ? {
          name: dbCompany.name,
          tagline: dbCompany.tagline,
          phone: dbCompany.phone,
          email: dbCompany.email,
          address: dbCompany.address,
          currency: dbCompany.currency,
          taxRate: dbCompany.taxRate,
          receiptFooter: dbCompany.receiptFooter
        }
      : null;

    const sales: SaleReceipt[] = dbSales.map(s => ({
      id: s.id,
      receiptNumber: s.receiptNumber,
      date: s.date,
      customerName: s.customerName || undefined,
      customerPhone: s.customerPhone || undefined,
      items: s.items.map(i => ({
        id: i.id,
        inventoryItemId: i.inventoryItemId || undefined,
        description: i.description,
        category: i.category as any,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalPrice: i.totalPrice,
        stockDeductionQty: i.stockDeductionQty || undefined
      })),
      subtotal: s.subtotal,
      discount: s.discount,
      tax: s.tax,
      totalAmount: s.totalAmount,
      paymentMethod: s.paymentMethod as PaymentMethod,
      tellerId: s.tellerId,
      tellerName: s.tellerName,
      referredBy: s.referredBy || undefined,
      notes: s.notes || undefined,
      synced: s.synced,
      createdAt: s.createdAt.toISOString()
    }));

    const expenses: DailyExpense[] = dbExpenses.map(e => ({
      id: e.id,
      date: e.date,
      category: e.category as any,
      description: e.description,
      amount: e.amount,
      paymentMethod: e.paymentMethod as PaymentMethod,
      recordedBy: e.recordedBy,
      tellerRole: e.tellerRole as any,
      receiptRef: e.receiptRef || undefined,
      createdAt: e.createdAt.toISOString(),
      synced: e.synced
    }));

    const inventory: InventoryItem[] = dbInventory.map(i => ({
      id: i.id,
      name: i.name,
      category: i.category as any,
      unit: i.unit,
      currentStock: i.currentStock,
      minThreshold: i.minThreshold,
      unitCost: i.unitCost,
      sellingPrice: i.sellingPrice,
      location: i.location || undefined,
      sku: i.sku,
      lastRestocked: i.lastRestocked,
      depletionRatePerDay: i.depletionRatePerDay || undefined
    }));

    const stockMovements: StockMovement[] = dbMovements.map(m => ({
      id: m.id,
      inventoryItemId: m.inventoryItemId,
      itemName: m.itemName,
      type: m.type as any,
      quantity: m.quantity,
      date: m.date,
      notes: m.notes || undefined,
      performedBy: m.performedBy
    }));

    const services: ServiceItem[] = dbServices.map(s => ({
      id: s.id,
      code: s.code,
      name: s.name,
      category: s.category as any,
      unit: s.unit,
      price: s.price,
      active: s.active,
      inventoryItemId: s.inventoryItemId || undefined,
      notes: s.notes || undefined
    }));

    const quotations: Quotation[] = dbQuotations.map(q => ({
      id: q.id,
      quoteNumber: q.quoteNumber,
      date: q.date,
      validUntil: q.validUntil,
      customerName: q.customerName,
      customerPhone: q.customerPhone || undefined,
      customerEmail: q.customerEmail || undefined,
      customerAddress: q.customerAddress || undefined,
      items: q.items.map(i => ({
        id: i.id,
        inventoryItemId: i.inventoryItemId || undefined,
        description: i.description,
        category: i.category as any,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalPrice: i.totalPrice,
        unit: i.unit || undefined,
        notes: i.notes || undefined
      })),
      subtotal: q.subtotal,
      taxRate: q.taxRate || undefined,
      taxAmount: q.taxAmount || undefined,
      discount: q.discount || undefined,
      totalAmount: q.totalAmount,
      status: q.status as any,
      notes: q.notes || undefined,
      terms: q.terms || undefined,
      preparedBy: q.preparedBy,
      referredBy: q.referredBy || undefined,
      convertedReceiptId: q.convertedReceiptId || undefined,
      createdAt: q.createdAt.toISOString()
    }));

    const referralPartners: ReferralPartner[] = dbReferralPartners.map(p => ({
      id: p.id,
      name: p.name,
      phone: p.phone || undefined,
      slug: p.slug,
      commissionRate: p.commissionRate,
      notes: p.notes || undefined,
      active: p.active,
      createdAt: p.createdAt.toISOString()
    }));

    const referrals: ReferralRecord[] = dbReferrals.map(r => ({
      id: r.id,
      partnerId: r.partnerId || undefined,
      referrerName: r.referrerName,
      referrerPhone: r.referrerPhone || undefined,
      referredName: r.referredName,
      referredPhone: r.referredPhone || undefined,
      source: (r.source as 'web' | 'pos' | 'manual') || 'pos',
      quotationId: r.quotationId || undefined,
      receiptId: r.receiptId || undefined,
      orderAmount: r.orderAmount,
      commissionAmount: r.commissionAmount,
      status: r.status as ReferralStatus,
      notes: r.notes || undefined,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString()
    }));

    return {
      users,
      company,
      sales,
      expenses,
      inventory,
      stockMovements,
      services,
      quotations,
      referralPartners,
      referrals
    };
  } catch (err) {
    console.warn('[DatabaseStateAction] Access denied or DB error:', err);
    return null;
  }
}
