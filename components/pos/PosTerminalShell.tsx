'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppData } from '@/hooks/useAppData';
import { useAppNavigation } from '@/hooks/useAppNavigation';
import { useAppSync } from '@/hooks/useAppSync';
import { storage, CompanyInfo } from '@/services/storage';
import { Quotation, PaymentMethod, User } from '@/types';
import { createSaleReceiptAction } from '@/app/actions/sales';
import { updateQuotationStatusAction } from '@/app/actions/quotations';
import { logoutStaffAction, AuthGateState } from '@/app/actions/auth';
import { DatabaseState } from '@/app/actions/appData';

import { AppLoading } from '@/app/AppLoading';
import { AppNavigation, PosSidebar } from '@/components/navigation/AppNavigation';
import { KpiStrip } from '@/components/KpiStrip';
import { AppWorkspace } from '@/app/AppWorkspace';
import { AppModals } from '@/app/AppModals';
import { StaffLockScreen } from './StaffLockScreen';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { Bell } from 'lucide-react';

interface PosTerminalShellProps {
  initialData?: DatabaseState;
  initialSessionUser?: User | null;
  initialGateState?: AuthGateState;
  initialCompany?: CompanyInfo;
}

export function PosTerminalShell({
  initialData,
  initialSessionUser = null,
  initialGateState,
  initialCompany,
}: PosTerminalShellProps = {}) {
  const router = useRouter();
  const [sessionUser, setSessionUser] = useState<User | null>(initialSessionUser);

  // Sync local state when server props refresh
  useEffect(() => {
    setSessionUser(initialSessionUser ?? null);
  }, [initialSessionUser]);

  const appData = useAppData({
    initialData,
    initialSessionUser: sessionUser,
    initialCompany,
    skipProtectedFetch: !sessionUser,
  });

  const navigation = useAppNavigation();
  const sync = useAppSync();

  const { liveAlert } = useRealtimeSync({
    enabled: Boolean(sessionUser),
    onRefresh: () => {
      if (sessionUser) {
        appData.refetchDb();
      }
    },
    enableChime: true,
  });

  const summary = useMemo(() => {
    const daySales = appData.sales.filter((s) => s.date.startsWith(navigation.selectedDate));
    const dayExpenses = appData.expenses.filter((e) => e.date.startsWith(navigation.selectedDate));
    const invMap = new Map(appData.inventory.map((i) => [i.id, i]));
    const totalRevenue = daySales.reduce((acc, s) => acc + s.totalAmount, 0);
    const totalCostOfGoods = daySales.reduce((acc, s) => {
      const receiptCost = s.items.reduce((iAcc, item) => {
        if (!item.inventoryItemId) return iAcc;
        const inv = invMap.get(item.inventoryItemId);
        if (!inv) return iAcc;
        const usedQty = (item.stockDeductionQty || 1) * item.quantity;
        return iAcc + inv.unitCost * usedQty;
      }, 0);
      return acc + receiptCost;
    }, 0);
    const totalExpenses = dayExpenses.reduce((acc, e) => acc + e.amount, 0);
    const grossProfit = totalRevenue - totalCostOfGoods;
    const netProfit = totalRevenue - totalExpenses;
    const totalItemsSold = daySales.reduce(
      (acc, s) => acc + s.items.reduce((iAcc, item) => iAcc + item.quantity, 0),
      0
    );
    const cashSales = daySales
      .filter((s) => s.paymentMethod === 'Cash' || s.paymentMethod === 'USD')
      .reduce((acc, s) => acc + s.totalAmount, 0);
    const digitalSales = daySales
      .filter((s) => s.paymentMethod !== 'Cash' && s.paymentMethod !== 'USD')
      .reduce((acc, s) => acc + s.totalAmount, 0);
    const cashExpenses = dayExpenses
      .filter((e) => e.paymentMethod === 'Cash' || e.paymentMethod === 'USD')
      .reduce((acc, e) => acc + e.amount, 0);

    return {
      date: navigation.selectedDate,
      totalRevenue,
      totalCostOfGoods,
      totalExpenses,
      grossProfit,
      netProfit,
      totalTransactions: daySales.length,
      totalItemsSold,
      cashSales,
      digitalSales,
      cashExpenses,
      closingCashInDrawer: cashSales - cashExpenses,
    };
  }, [appData.sales, appData.expenses, appData.inventory, navigation.selectedDate]);

  const lowStockCount = useMemo(
    () => appData.inventory.filter((i) => i.currentStock <= i.minThreshold).length,
    [appData.inventory]
  );

  if (!appData.isMounted || !appData.company) {
    return <AppLoading />;
  }

  const handleUnlock = async (user: User) => {
    storage.setActiveUser(user);
    setSessionUser(user);
    appData.setActiveUser(user);
    await appData.refetchDb();
    router.refresh();
  };

  const handleLockPos = async () => {
    storage.lockPos();
    setSessionUser(null);
    appData.setActiveUser(null);
    try {
      await logoutStaffAction();
    } catch {
      // ignore
    }
    window.location.href = '/pos';
  };

  const handleNavigateToWebsite = () => {
    router.push('/');
  };

  const handleConvertToReceipt = (quotation: Quotation, paymentMethod: PaymentMethod) => {
    if (!sessionUser) return;
    const receipt = storage.convertQuotationToReceipt(quotation.id, paymentMethod, sessionUser);
    if (receipt) {
      createSaleReceiptAction({ ...receipt, referredBy: quotation.referredBy }).catch((err) =>
        console.warn('[PosTerminal] Convert receipt DB error:', err)
      );
      updateQuotationStatusAction(quotation.id, 'Converted', receipt.id).then(() => {
        appData.refetchDb();
      }).catch((err) =>
        console.warn('[PosTerminal] Quote status DB error:', err)
      );
      appData.setPreviewQuotation(null);
      appData.setPreviewReceipt(receipt);
    }
  };

  // Strict server-verified authentication gate
  if (!sessionUser) {
    return (
      <StaffLockScreen
        company={appData.company}
        initialGateState={initialGateState}
        onUnlock={handleUnlock}
        onBackToWebsite={handleNavigateToWebsite}
      />
    );
  }

  const activeUser = appData.activeUser || sessionUser;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans">
      <PosSidebar
        activeUser={activeUser}
        company={appData.company}
        appMode={navigation.appMode}
        activeTab={navigation.activeTab}
        setActiveTab={navigation.setActiveTab}
        inventory={appData.inventory}
        onOpenSettings={() => appData.setIsSettingsModalOpen(true)}
        onViewWebsite={handleNavigateToWebsite}
        onLockPos={handleLockPos}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {liveAlert && (
          <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-semibold">
            <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{liveAlert}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigation.setAppMode('marketing');
                  navigation.setActiveTab('quotations');
                }}
                className="bg-white/20 hover:bg-white/30 text-white px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                Open Quotations &rarr;
              </button>
            </div>
          </div>
        )}

        <AppNavigation
          activeUser={activeUser}
          company={appData.company}
          selectedDate={navigation.selectedDate}
          onDateChange={navigation.setSelectedDate}
          appMode={navigation.appMode}
          setAppMode={navigation.setAppMode}
          activeTab={navigation.activeTab}
          setActiveTab={navigation.setActiveTab}
          isOnline={sync.isOnline}
          pendingSyncCount={sync.pendingSyncCount}
          onSyncNow={sync.syncNow}
          isSyncing={sync.isSyncing}
          onOpenAuth={() => appData.setIsAuthModalOpen(true)}
          onOpenSettings={() => appData.setIsSettingsModalOpen(true)}
          inventory={appData.inventory}
          onViewWebsite={handleNavigateToWebsite}
          onLockPos={handleLockPos}
        />

        <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-5">
          <KpiStrip
            summary={summary}
            lowStockCount={lowStockCount}
            currency={appData.company.currency || '$'}
            onInventory={() => {
              navigation.setAppMode('pos');
              navigation.setActiveTab('inventory');
            }}
          />

          <AppWorkspace
            activeTab={navigation.activeTab}
            selectedDate={navigation.selectedDate}
            onDateChange={navigation.setSelectedDate}
            activeUser={activeUser}
            company={appData.company}
            sales={appData.sales}
            expenses={appData.expenses}
            inventory={appData.inventory}
            stockMovements={appData.stockMovements}
            services={appData.services}
            quotations={appData.quotations}
            referralPartners={appData.referralPartners}
            referrals={appData.referrals}
            onReceiptCreated={appData.setPreviewReceipt}
            onSelectQuotation={appData.setPreviewQuotation}
            onConvertToReceipt={handleConvertToReceipt}
            onNavigateToTab={navigation.setActiveTab}
            onRefresh={appData.refetchDb}
          />
        </main>
      </div>

      <AppModals
        previewReceipt={appData.previewReceipt}
        setPreviewReceipt={appData.setPreviewReceipt}
        previewQuotation={appData.previewQuotation}
        setPreviewQuotation={appData.setPreviewQuotation}
        activeUser={activeUser}
        company={appData.company}
        isAuthModalOpen={appData.isAuthModalOpen}
        setIsAuthModalOpen={appData.setIsAuthModalOpen}
        isSettingsModalOpen={appData.isSettingsModalOpen}
        setIsSettingsModalOpen={appData.setIsSettingsModalOpen}
        onUserChanged={(u) => {
          setSessionUser(u);
          appData.setActiveUser(u);
          router.refresh();
        }}
        onCompanyUpdated={appData.setCompany}
        onConvertToReceipt={handleConvertToReceipt}
      />
    </div>
  );
}
