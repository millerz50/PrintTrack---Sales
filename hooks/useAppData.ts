// hooks/useAppData.ts

'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { storage, CompanyInfo } from '@/services/storage';
import { getDatabaseStateAction, DatabaseState } from '@/app/actions/appData';

import {
  User,
  SaleReceipt,
  DailyExpense,
  InventoryItem,
  StockMovement,
  ServiceItem,
  Quotation,
  MarketingCampaign,
  ReferralPartner,
  ReferralRecord
} from '@/types';

export interface UseAppDataOptions {
  initialData?: DatabaseState;
  initialSessionUser?: User | null;
  initialCompany?: CompanyInfo | null;
  initialServices?: ServiceItem[];
  skipProtectedFetch?: boolean;
}

export function useAppData(options: UseAppDataOptions = {}) {
  const {
    initialData,
    initialSessionUser = null,
    initialCompany = null,
    initialServices = [],
    skipProtectedFetch = false
  } = options;

  const [isMounted, setIsMounted] = useState(
    Boolean(initialData || initialCompany)
  );

  const [activeUser, setActiveUser] = useState<User | null>(initialSessionUser);
  const [company, setCompany] = useState<CompanyInfo | null>(
    initialData?.company || initialCompany || null
  );

  const [sales, setSales] = useState<SaleReceipt[]>(initialData?.sales || []);
  const [expenses, setExpenses] = useState<DailyExpense[]>(initialData?.expenses || []);
  const [inventory, setInventory] = useState<InventoryItem[]>(initialData?.inventory || []);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(
    initialData?.stockMovements || []
  );
  const [services, setServices] = useState<ServiceItem[]>(
    initialData?.services || initialServices || []
  );
  const [quotations, setQuotations] = useState<Quotation[]>(initialData?.quotations || []);
  const [referralPartners, setReferralPartners] = useState<ReferralPartner[]>(
    initialData?.referralPartners || []
  );
  const [referrals, setReferrals] = useState<ReferralRecord[]>(initialData?.referrals || []);
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);

  const [previewReceipt, setPreviewReceipt] = useState<SaleReceipt | null>(null);
  const [previewQuotation, setPreviewQuotation] = useState<Quotation | null>(null);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const [isLoadingDb, setIsLoadingDb] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(new Date());
  const initialHydrated = useRef(false);

  const fetchFreshDatabaseState = useCallback(async () => {
    try {
      setIsLoadingDb(true);
      const dbState = await getDatabaseStateAction();
      if (dbState) {
        storage.hydrateFromDatabase(dbState);
        if (dbState.company) setCompany(dbState.company);
        if (dbState.sales) setSales(dbState.sales);
        if (dbState.expenses) setExpenses(dbState.expenses);
        if (dbState.inventory) setInventory(dbState.inventory);
        if (dbState.stockMovements) setStockMovements(dbState.stockMovements);
        if (dbState.services) setServices(dbState.services);
        if (dbState.quotations) setQuotations(dbState.quotations);
        if (dbState.referralPartners) setReferralPartners(dbState.referralPartners);
        if (dbState.referrals) setReferrals(dbState.referrals);
        setLastSyncedAt(new Date());
      }
    } catch (err) {
      console.warn('[useAppData] Protected DB fetch skipped or failed:', err);
    } finally {
      setIsLoadingDb(false);
    }
  }, []);

  useEffect(() => {
    setIsMounted(true);

    if (initialData && !initialHydrated.current) {
      storage.hydrateFromDatabase(initialData);
      initialHydrated.current = true;
    } else if (initialCompany && !initialHydrated.current) {
      storage.hydrateFromDatabase({
        company: initialCompany,
        services: initialServices
      });
      initialHydrated.current = true;
    }

    if (initialSessionUser) {
      storage.setActiveUser(initialSessionUser);
      setActiveUser(initialSessionUser);
    } else if (skipProtectedFetch) {
      storage.setActiveUser(null);
      setActiveUser(null);
    }

    const load = () => {
      if (storage.getActiveUser() || initialSessionUser) {
        setSales(storage.getSales());
        setExpenses(storage.getExpenses());
        setInventory(storage.getInventory());
        setStockMovements(storage.getStockMovements());
        setQuotations(storage.getQuotations());
      }
      setCompany(prev => prev || storage.getCompanyInfo());
      setServices(prev => (prev.length > 0 ? prev : storage.getServices()));
      setCampaigns(storage.getMarketingCampaigns());
    };

    load();

    if (!skipProtectedFetch && initialSessionUser) {
      fetchFreshDatabaseState();
    }

    const unsubscribe = storage.subscribe(load);
    return unsubscribe;
  }, [fetchFreshDatabaseState, initialData, initialCompany, initialServices, initialSessionUser, skipProtectedFetch]);

  return {
    isMounted,

    activeUser,
    setActiveUser,

    company,
    setCompany,

    sales,
    expenses,
    inventory,
    stockMovements,
    services,
    quotations,
    referralPartners,
    referrals,
    campaigns,

    previewReceipt,
    setPreviewReceipt,

    previewQuotation,
    setPreviewQuotation,

    isAuthModalOpen,
    setIsAuthModalOpen,

    isSettingsModalOpen,
    setIsSettingsModalOpen,

    isLoadingDb,
    lastSyncedAt,
    refetchDb: fetchFreshDatabaseState,
  };
}
