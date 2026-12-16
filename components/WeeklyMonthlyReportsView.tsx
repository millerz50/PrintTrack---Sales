// components/WeeklyMonthlyReportsView.tsx
'use client';

import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Download,
  FileText,
  TrendingUp,
  DollarSign,
  CreditCard,
  Building2,
  BarChart2,
  CalendarDays,
  CheckCircle2
} from 'lucide-react';
import { SaleReceipt, DailyExpense, InventoryItem, User, CompanyInfo } from '@/types';
import { exportWeeklyMonthlySummaryPDF } from '@/services/pdfGenerator';

interface WeeklyMonthlyReportsViewProps {
  sales: SaleReceipt[];
  expenses: DailyExpense[];
  inventory: InventoryItem[];
  activeUser: User;
  company: CompanyInfo;
  selectedDate: string;
}

export const WeeklyMonthlyReportsView: React.FC<WeeklyMonthlyReportsViewProps> = ({
  sales,
  expenses,
  inventory,
  activeUser,
  company,
  selectedDate
}) => {
  const currency = company.currency || '$';
  const [reportType, setReportType] = useState<'weekly' | 'monthly'>('weekly');
  const [offsetWeeksOrMonths, setOffsetWeeksOrMonths] = useState<number>(0);

  // Compute date range based on reportType and offset
  const rangeInfo = useMemo(() => {
    const baseDate = new Date(selectedDate || new Date().toISOString().split('T')[0]);

    if (reportType === 'weekly') {
      // Start of week (Monday) with offset
      const d = new Date(baseDate);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1) + offsetWeeksOrMonths * 7;
      const start = new Date(d.setDate(diff));
      const end = new Date(start);
      end.setDate(start.getDate() + 6);

      const startDateStr = start.toISOString().split('T')[0];
      const endDateStr = end.toISOString().split('T')[0];

      const title = `Weekly Summary (${startDateStr} to ${endDateStr})`;
      return { start: startDateStr, end: endDateStr, title, startObj: start, endObj: end };
    } else {
      // Monthly with offset
      const year = baseDate.getFullYear();
      const month = baseDate.getMonth() + offsetWeeksOrMonths;
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);

      const startDateStr = start.toISOString().split('T')[0];
      const endDateStr = end.toISOString().split('T')[0];

      const monthName = start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const title = `Monthly Summary (${monthName})`;
      return { start: startDateStr, end: endDateStr, title, startObj: start, endObj: end };
    }
  }, [reportType, offsetWeeksOrMonths, selectedDate]);

  // Filter sales and expenses within range
  const periodSales = useMemo(() => {
    return sales.filter(s => {
      const d = s.date.split('T')[0];
      return d >= rangeInfo.start && d <= rangeInfo.end;
    });
  }, [sales, rangeInfo]);

  const periodExpenses = useMemo(() => {
    return expenses.filter(e => {
      const d = e.date.split('T')[0];
      return d >= rangeInfo.start && d <= rangeInfo.end;
    });
  }, [expenses, rangeInfo]);

  // Summarized metrics
  const summary = useMemo(() => {
    const totalRevenue = periodSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalDiscounts = periodSales.reduce((sum, s) => sum + (s.discount || 0), 0);
    const totalTaxes = periodSales.reduce((sum, s) => sum + (s.tax || 0), 0);
    const totalTransactions = periodSales.length;

    let totalCOGS = 0;
    const invMap = new Map(inventory.map(i => [i.id, i]));
    periodSales.forEach(s => {
      s.items.forEach(item => {
        if (item.inventoryItemId) {
          const inv = invMap.get(item.inventoryItemId);
          if (inv) {
            totalCOGS += inv.unitCost * (item.stockDeductionQty || 1) * item.quantity;
          }
        }
      });
    });

    const totalExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
    const grossProfit = totalRevenue - totalCOGS;
    const netProfit = totalRevenue - (totalCOGS + totalExpenses);

    const cashSales = periodSales
      .filter(s => s.paymentMethod === 'Cash' || s.paymentMethod === 'USD')
      .reduce((sum, s) => sum + s.totalAmount, 0);

    const digitalSales = periodSales
      .filter(s => s.paymentMethod !== 'Cash' && s.paymentMethod !== 'USD')
      .reduce((sum, s) => sum + s.totalAmount, 0);

    return {
      totalRevenue,
      totalDiscounts,
      totalTaxes,
      totalTransactions,
      totalCOGS,
      totalExpenses,
      grossProfit,
      netProfit,
      cashSales,
      digitalSales
    };
  }, [periodSales, periodExpenses, inventory]);

  // Grouped breakdown by category
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { qty: number; revenue: number }> = {};
    periodSales.forEach(s => {
      s.items.forEach(item => {
        if (!map[item.category]) {
          map[item.category] = { qty: 0, revenue: 0 };
        }
        map[item.category].qty += item.quantity;
        map[item.category].revenue += item.totalPrice;
      });
    });
    return Object.entries(map).map(([category, data]) => ({
      category,
      qty: data.qty,
      revenue: Number(data.revenue.toFixed(2))
    })).sort((a, b) => b.revenue - a.revenue);
  }, [periodSales]);

  // Grouped breakdown by payment method
  const paymentBreakdown = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    periodSales.forEach(s => {
      if (!map[s.paymentMethod]) {
        map[s.paymentMethod] = { count: 0, total: 0 };
      }
      map[s.paymentMethod].count += 1;
      map[s.paymentMethod].total += s.totalAmount;
    });
    return Object.entries(map).map(([method, data]) => ({
      method,
      count: data.count,
      total: Number(data.total.toFixed(2))
    }));
  }, [periodSales]);

  const handleExportPDF = () => {
    exportWeeklyMonthlySummaryPDF(
      rangeInfo.title,
      rangeInfo.start,
      rangeInfo.end,
      periodSales,
      periodExpenses,
      summary,
      categoryBreakdown,
      company,
      activeUser.name
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <CalendarDays className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-bold text-slate-800">
                Weekly &amp; Monthly Summarized Reports
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Consolidated financial performance, revenue breakdown by category, and expense audits for <strong className="text-slate-700">{rangeInfo.title}</strong>.
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Type Switcher */}
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => { setReportType('weekly'); setOffsetWeeksOrMonths(0); }}
                className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                  reportType === 'weekly' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Weekly Report
              </button>
              <button
                type="button"
                onClick={() => { setReportType('monthly'); setOffsetWeeksOrMonths(0); }}
                className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                  reportType === 'monthly' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly Report
              </button>
            </div>

            {/* Navigation Offset */}
            <div className="flex items-center space-x-1 bg-slate-50 border border-slate-200 rounded-lg p-1 text-xs">
              <button
                type="button"
                onClick={() => setOffsetWeeksOrMonths(prev => prev - 1)}
                className="px-2.5 py-1 hover:bg-slate-200 rounded font-bold text-slate-700 cursor-pointer"
                title="Previous Period"
              >
                &larr; Prev
              </button>
              <button
                type="button"
                onClick={() => setOffsetWeeksOrMonths(0)}
                className="px-2.5 py-1 hover:bg-slate-200 rounded font-semibold text-slate-700 cursor-pointer"
              >
                Current
              </button>
              <button
                type="button"
                onClick={() => setOffsetWeeksOrMonths(prev => prev + 1)}
                disabled={offsetWeeksOrMonths >= 0}
                className="px-2.5 py-1 hover:bg-slate-200 disabled:opacity-40 rounded font-bold text-slate-700 cursor-pointer"
                title="Next Period"
              >
                Next &rarr;
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportPDF}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export PDF Report</span>
            </button>
          </div>
        </div>

        {/* Summarized KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-4 border-t border-slate-100">
          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Revenue</span>
            <span className="text-lg font-black text-emerald-600">
              {currency}{summary.totalRevenue.toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {summary.totalTransactions} total sales
            </span>
          </div>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Gross Profit</span>
            <span className="text-lg font-bold text-slate-800">
              {currency}{summary.grossProfit.toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              After Est. COGS
            </span>
          </div>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Operating Costs</span>
            <span className="text-lg font-bold text-rose-600">
              {currency}{summary.totalExpenses.toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {periodExpenses.length} expense logs
            </span>
          </div>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Net Profit</span>
            <span className={`text-lg font-black ${summary.netProfit >= 0 ? 'text-teal-600' : 'text-rose-600'}`}>
              {currency}{summary.netProfit.toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Bottom-line return
            </span>
          </div>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Cash Total</span>
            <span className="text-lg font-bold text-blue-600">
              {currency}{summary.cashSales.toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              USD / Local Cash
            </span>
          </div>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Digital / EcoCash</span>
            <span className="text-lg font-bold text-indigo-600">
              {currency}{summary.digitalSales.toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Mobile transfers
            </span>
          </div>
        </div>
      </div>

      {/* Two Columns: Category Breakdown & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Revenue Breakdown Table */}
        <div className="lg:col-span-7 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
              Revenue Breakdown by Service Category ({categoryBreakdown.length} categories)
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-3 text-center">Units Sold</th>
                  <th className="py-3 px-4 text-right">Total Revenue</th>
                  <th className="py-3 px-4 text-right">Share (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {categoryBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      No sales recorded in this {reportType} period.
                    </td>
                  </tr>
                ) : (
                  categoryBreakdown.map(item => {
                    const share = summary.totalRevenue > 0 ? ((item.revenue / summary.totalRevenue) * 100).toFixed(1) : '0';
                    return (
                      <tr key={item.category} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {item.category}
                        </td>
                        <td className="py-3 px-3 text-center font-semibold text-slate-700">
                          {item.qty}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-600">
                          {currency}{item.revenue.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-slate-600">
                          {share}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment Channels & Expense Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                Payment Channel Summary
              </h3>
            </div>
            <div className="p-4 space-y-3">
              {paymentBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">No payment records found.</p>
              ) : (
                paymentBreakdown.map(p => (
                  <div key={p.method} className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <div>
                      <span className="font-bold text-slate-900">{p.method}</span>
                      <span className="text-slate-500 text-[11px] block">{p.count} transaction(s)</span>
                    </div>
                    <span className="font-black text-slate-900 text-sm">{currency}{p.total.toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                Expense Category Audit ({periodExpenses.length} entries)
              </h3>
            </div>
            <div className="p-4 max-h-56 overflow-y-auto space-y-2">
              {periodExpenses.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">No expenses recorded in this period.</p>
              ) : (
                periodExpenses.map(exp => (
                  <div key={exp.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-none">
                    <div>
                      <span className="font-semibold text-slate-800 block">{exp.description}</span>
                      <span className="text-[10px] text-slate-400">{exp.date} · {exp.category}</span>
                    </div>
                    <span className="font-bold text-rose-600">-{currency}{exp.amount.toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
