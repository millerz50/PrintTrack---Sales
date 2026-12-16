'use client';

import React, { useState } from 'react';
import {
  Menu,
  Bell,
  Lock,
  CalendarDays,
  Database,
  RefreshCw,
  WifiOff,
} from 'lucide-react';

import { User, DailyFinancialSummary, AppMode } from '../types';
import { CompanyInfo } from '../services/storage';

import { HeaderBrand } from './HeaderBrand';
import { ThemeSwitcher } from './ThemeSwitcher';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { MobileMenu } from './MobileMenu';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton';

import { AppTab } from '../hooks/useAppNavigation';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendBrowserNotification,
  NotificationPermissionState
} from '@/lib/notifications';

interface AppHeaderProps {
  activeUser: User;

  onOpenAuth: () => void;
  onOpenSettings: () => void;

  isOnline: boolean;
  pendingSyncCount: number;
  onSyncNow: () => void;
  isSyncing: boolean;

  selectedDate: string;
  onDateChange: (date: string) => void;

  summary: DailyFinancialSummary;
  lowStockCount: number;

  appMode: AppMode;
  setAppMode: (mode: AppMode) => void;

  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;

  company: CompanyInfo;

  unreadChatsCount?: number;

  onViewWebsite?: () => void;
  onLockPos?: () => void;
}

export function AppHeader({
  activeUser,
  onOpenAuth,
  onOpenSettings,
  isOnline,
  pendingSyncCount,
  onSyncNow,
  isSyncing,
  selectedDate,
  onDateChange,
  lowStockCount,
  appMode,
  setAppMode,
  activeTab,
  setActiveTab,
  company,
  unreadChatsCount = 0,
  onViewWebsite,
  onLockPos,
}: AppHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifState, setNotifState] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );

  const handleToggleNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifState(perm);
    if (perm === 'granted') {
      sendBrowserNotification('Magen POS Notifications Active', {
        body: 'You will receive instant alerts for receipts, quotations, and store activity.',
        type: 'success',
      });
    }
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 text-slate-900 dark:text-white backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Mobile Trigger + Mobile Brand + Desktop Workspace & Date */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="lg:hidden min-w-0">
              <HeaderBrand company={company} appMode={appMode} />
            </div>

            <div className="hidden lg:flex items-center gap-3">
              <WorkspaceSwitcher appMode={appMode} setAppMode={setAppMode} />
              <DatePicker value={selectedDate} onChange={onDateChange} />
            </div>
          </div>

          {/* Right: Sync Status, Theme, Notifications, Operator, Lock */}
          <div className="flex items-center gap-2 shrink-0">
            <DatabaseStatus
              isOnline={isOnline}
              pendingSyncCount={pendingSyncCount}
              onSyncNow={onSyncNow}
              isSyncing={isSyncing}
            />

            <ThemeSwitcher />

            <PWAInstallButton />

            <button
              type="button"
              onClick={handleToggleNotifications}
              title={
                notifState === 'granted'
                  ? 'Browser notifications enabled'
                  : 'Enable browser notifications'
              }
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Browser notifications"
            >
              <Bell className={`h-4 w-4 ${notifState === 'granted' ? 'text-indigo-600 dark:text-indigo-400' : ''}`} />
              {unreadChatsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[9px] font-bold text-white tabular-nums">
                  {unreadChatsCount > 9 ? '9+' : unreadChatsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-100 text-xs dark:bg-slate-800">
                {activeUser.avatar || '👤'}
              </span>
              <span className="max-w-[120px] leading-tight">
                <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {activeUser.name}
                </span>
                <span className="block text-[10px] capitalize text-slate-500 dark:text-slate-400">
                  {activeUser.role}
                </span>
              </span>
            </button>

            {onLockPos && (
              <button
                type="button"
                onClick={onLockPos}
                title="Lock POS Terminal"
                className="flex h-9 items-center gap-1.5 px-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold transition hover:bg-rose-100 cursor-pointer whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/60"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Lock POS</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <MobileMenu
          activeUser={activeUser}
          appMode={appMode}
          setAppMode={(mode) => {
            setAppMode(mode);
            closeMenu();
          }}
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setActiveTab(tab);
            closeMenu();
          }}
          selectedDate={selectedDate}
          onDateChange={onDateChange}
          isOnline={isOnline}
          pendingSyncCount={pendingSyncCount}
          onSyncNow={onSyncNow}
          isSyncing={isSyncing}
          lowStockCount={lowStockCount}
          unreadChatsCount={unreadChatsCount}
          isAdmin={activeUser.role === 'admin'}
          userRole={activeUser.role}
          onOpenAuth={() => {
            closeMenu();
            onOpenAuth();
          }}
          onOpenSettings={() => {
            closeMenu();
            onOpenSettings();
          }}
          onViewWebsite={
            onViewWebsite
              ? () => {
                  closeMenu();
                  onViewWebsite();
                }
              : undefined
          }
          onLockPos={
            onLockPos
              ? () => {
                  closeMenu();
                  onLockPos();
                }
              : undefined
          }
          onClose={closeMenu}
        />
      )}
    </>
  );
}

function DatePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-800 dark:bg-slate-900">
      <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent text-xs font-medium tabular-nums text-slate-700 outline-none dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark]"
      />
    </label>
  );
}

function DatabaseStatus({
  isOnline,
  pendingSyncCount,
  onSyncNow,
  isSyncing,
}: {
  isOnline: boolean;
  pendingSyncCount: number;
  onSyncNow: () => void;
  isSyncing: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onSyncNow}
      disabled={!isOnline || isSyncing}
      title={isOnline ? 'SQLite database synchronized' : 'Offline - waiting for connection'}
      className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
    >
      {isOnline ? (
        <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <WifiOff className="h-3.5 w-3.5 text-amber-500" />
      )}

      <span className="hidden xl:inline">{isOnline ? 'SQLite Ready' : 'Offline'}</span>

      {pendingSyncCount > 0 && (
        <span className="rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
          {pendingSyncCount}
        </span>
      )}

      {isOnline && (
        <RefreshCw className={`h-3 w-3 text-slate-400 ${isSyncing ? 'animate-spin' : ''}`} />
      )}
    </button>
  );
}

export { AppHeader as Header };
