'use client';

import React from 'react';
import {
  DollarSign,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';

import { DailyFinancialSummary } from '../types';

interface KpiStripProps {
  summary: DailyFinancialSummary;
  lowStockCount: number;
  currency: string;
  onInventory: () => void;
}

export function KpiStrip({
  summary,
  lowStockCount,
  currency,
  onInventory,
}: KpiStripProps) {
  const profitMargin =
    summary.totalRevenue > 0
      ? Math.round((summary.netProfit / summary.totalRevenue) * 100)
      : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
      <Kpi
        label="Daily Revenue"
        value={`${currency}${summary.totalRevenue.toFixed(2)}`}
        icon={<DollarSign />}
        type="success"
      />

      <Kpi
        label="Daily Expenses"
        value={`${currency}${summary.totalExpenses.toFixed(2)}`}
        icon={<TrendingDown />}
        type="danger"
      />

      <Kpi
        label={`Net Profit · ${profitMargin}%`}
        value={`${currency}${summary.netProfit.toFixed(2)}`}
        icon={<TrendingUp />}
        type={summary.netProfit >= 0 ? 'success' : 'warning'}
      />

      <button
        type="button"
        onClick={onInventory}
        className="flex min-w-0 items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-left transition hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
      >
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Inventory Status
          </p>

          <p
            className={`truncate text-sm font-bold mt-0.5 tabular-nums ${
              lowStockCount
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {lowStockCount ? `${lowStockCount} Low Stock` : 'Stock Optimal'}
          </p>
        </div>

        <AlertTriangle
          className={`h-4 w-4 shrink-0 ${
            lowStockCount ? 'text-amber-500' : 'text-slate-400'
          }`}
        />
      </button>
    </div>
  );
}

function Kpi({
  label,
  value,
  icon,
  type,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  type: 'success' | 'danger' | 'warning';
}) {
  const styles = {
    success: 'text-emerald-600 dark:text-emerald-400',
    danger: 'text-rose-600 dark:text-rose-400',
    warning: 'text-amber-600 dark:text-amber-400',
  };

  return (
    <div className="flex min-w-0 items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>

        <p className={`truncate text-base font-bold mt-0.5 tabular-nums ${styles[type]}`}>
          {value}
        </p>
      </div>

      <span className={styles[type]}>
        <span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      </span>
    </div>
  );
}
