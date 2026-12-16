'use client';

import React, { useMemo } from 'react';
import { Settings, Globe, Lock } from 'lucide-react';
import { Header } from '@/components/Header';
import { OfflineSyncBanner } from '@/components/OfflineSyncBanner';
import { AppNavigation as SidebarNav } from '@/components/AppNavigation';
import { MagenLogo } from '@/components/MagenLogo';
import { User, InventoryItem, AppMode } from '@/types';
import { CompanyInfo, storage } from '@/services/storage';
import { AppTab } from '@/hooks/useAppNavigation';

export interface AppNavigationProps {
  activeUser: User;
  company: CompanyInfo;
  selectedDate: string;
  onDateChange: (date: string) => void;
  appMode: AppMode;
  setAppMode: (mode: AppMode) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  isOnline: boolean;
  pendingSyncCount: number;
  onSyncNow: () => void;
  isSyncing: boolean;
  onOpenAuth?: () => void;
  onOpenSettings?: () => void;
  inventory?: InventoryItem[];
  onViewWebsite?: () => void;
  onLockPos?: () => void;
}

export function PosSidebar({
  activeUser,
  company,
  appMode,
  activeTab,
  setActiveTab,
  inventory,
  onOpenSettings,
  onViewWebsite,
  onLockPos,
}: Pick<
  AppNavigationProps,
  | 'activeUser'
  | 'company'
  | 'appMode'
  | 'activeTab'
  | 'setActiveTab'
  | 'inventory'
  | 'onOpenSettings'
  | 'onViewWebsite'
  | 'onLockPos'
>) {
  const items = inventory ?? storage.getInventory();
  const lowStockCount = items.filter((i) => i.currentStock <= i.minThreshold).length;
  const isAdmin = activeUser.role === 'admin';

  return (
    <aside className="hidden lg:flex w-[248px] shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 sticky top-0 h-screen">
      {/* Sidebar Brand Header */}
      <div className="h-14 shrink-0 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
        <div className="h-8 w-8 rounded-lg bg-white ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center overflow-hidden shrink-0">
          <MagenLogo variant="monogram" size="sm" className="h-8 w-8" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900 dark:text-white leading-tight">
            {company.name}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {appMode === 'pos' ? 'Workshop POS' : 'Marketing Suite'}
          </p>
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {appMode === 'pos' ? 'Operations' : 'Growth & CRM'}
        </p>

        <SidebarNav
          appMode={appMode}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          lowStockCount={lowStockCount}
          isAdmin={isAdmin}
          userRole={activeUser.role}
          sidebar
        />
      </div>

      {/* Sidebar Footer Utility Actions */}
      <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 p-3 space-y-1">
        {isAdmin && onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white transition cursor-pointer whitespace-nowrap"
          >
            <Settings className="h-4 w-4 text-slate-400" />
            <span>Business Settings</span>
          </button>
        )}

        {onViewWebsite && (
          <button
            type="button"
            onClick={onViewWebsite}
            className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white transition cursor-pointer whitespace-nowrap"
          >
            <Globe className="h-4 w-4 text-slate-400" />
            <span>Public Website</span>
          </button>
        )}

        {onLockPos && (
          <button
            type="button"
            onClick={onLockPos}
            className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition cursor-pointer whitespace-nowrap"
          >
            <Lock className="h-4 w-4" />
            <span>Lock Terminal</span>
          </button>
        )}
      </div>
    </aside>
  );
}

export function AppNavigation({
  activeUser,
  company,
  selectedDate,
  onDateChange,
  appMode,
  setAppMode,
  activeTab,
  setActiveTab,
  isOnline,
  pendingSyncCount,
  onSyncNow,
  isSyncing,
  onOpenAuth = () => {},
  onOpenSettings = () => {},
  inventory,
  onViewWebsite,
  onLockPos
}: AppNavigationProps) {
  const summary = useMemo(() => {
    return storage.getDailySummary(selectedDate);
  }, [selectedDate, pendingSyncCount]);

  const items = inventory ?? storage.getInventory();
  const lowStockCount = items.filter(i => i.currentStock <= i.minThreshold).length;

  return (
    <>
      <Header
        activeUser={activeUser}
        onOpenAuth={onOpenAuth}
        onOpenSettings={onOpenSettings}
        isOnline={isOnline}
        pendingSyncCount={pendingSyncCount}
        onSyncNow={onSyncNow}
        isSyncing={isSyncing}
        selectedDate={selectedDate}
        onDateChange={onDateChange}
        summary={summary}
        lowStockCount={lowStockCount}
        appMode={appMode}
        setAppMode={setAppMode}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        company={company}
        onViewWebsite={onViewWebsite}
        onLockPos={onLockPos}
      />
      <OfflineSyncBanner
        isOnline={isOnline}
        pendingCount={pendingSyncCount}
        onSync={onSyncNow}
        isSyncing={isSyncing}
      />
    </>
  );
}
