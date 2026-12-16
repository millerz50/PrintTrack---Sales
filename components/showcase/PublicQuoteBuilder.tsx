'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  Send,
  Tag,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { ServiceItem, QuotationItem, Quotation } from '@/types';
import { CompanyInfo } from '@/services/storage';
import { createQuotationAction } from '@/app/actions/quotations';

interface PublicQuoteBuilderProps {
  company: CompanyInfo;
  services: ServiceItem[];
  initialServiceCode?: string;
  initialQty?: number;
  initialPromo?: string;
}

const PROMO_RATES: Record<string, number> = {
  SCHOOL2026: 15,
  SCHOOLS15: 15,
  CORPBRAND10: 10,
  CORP10: 10,
  ENVCONSULT: 12,
  EIA5: 5,
  FAITH20: 20,
};

export function PublicQuoteBuilder({
  company,
  services,
  initialServiceCode = '',
  initialQty = 10,
  initialPromo = '',
}: PublicQuoteBuilderProps) {
  const currency = company.currency || '$';
  const activeServices = useMemo(() => services.filter((s) => s.active !== false), [services]);

  const defaultService = useMemo(() => {
    if (initialServiceCode) {
      const normalized = initialServiceCode.trim().toLowerCase();
      const matched = activeServices.find(
        (s) => s.code.toLowerCase() === normalized || s.id.toLowerCase() === normalized
      );
      if (matched) return matched;
    }
    return activeServices[0] || null;
  }, [activeServices, initialServiceCode]);

  const [items, setItems] = useState<QuotationItem[]>(() => {
    if (!defaultService) return [];
    const qty = Math.max(1, Math.min(100000, initialQty || 10));
    return [
      {
        id: `qitem_init_${Date.now()}`,
        description: defaultService.name,
        category: defaultService.category,
        quantity: qty,
        unitPrice: defaultService.price,
        totalPrice: defaultService.price * qty,
        unit: defaultService.unit,
        inventoryItemId: defaultService.inventoryItemId,
      },
    ];
  });

  const [selectedServiceId, setSelectedServiceId] = useState(defaultService?.id || '');
  const [addQty, setAddQty] = useState<number>(10);
  const [promoCode, setPromoCode] = useState(initialPromo);

  const [customerName, setCustomerName] = useState('');
  const [customerOrg, setCustomerOrg] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [clientNotes, setClientNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedQuote, setSubmittedQuote] = useState<Quotation | null>(null);

  const subtotal = items.reduce((sum, i) => sum + i.totalPrice, 0);
  const promoKey = promoCode.trim().toUpperCase();
  const discountRate = PROMO_RATES[promoKey] || 0;
  const discountAmount = Math.round(subtotal * (discountRate / 100) * 100) / 100;
  const totalAmount = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);

  const handleAddLine = () => {
    const svc = activeServices.find((s) => s.id === selectedServiceId);
    if (!svc) return;
    const qty = Math.max(1, Math.min(100000, Math.round(addQty || 1)));

    setItems((prev) => {
      const idx = prev.findIndex((p) => p.description === svc.name);
      if (idx >= 0) {
        const next = [...prev];
        const newQty = next[idx].quantity + qty;
        next[idx] = {
          ...next[idx],
          quantity: newQty,
          totalPrice: Math.round(newQty * next[idx].unitPrice * 100) / 100,
        };
        return next;
      }
      return [
        ...prev,
        {
          id: `qitem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          description: svc.name,
          category: svc.category,
          quantity: qty,
          unitPrice: svc.price,
          totalPrice: Math.round(svc.price * qty * 100) / 100,
          unit: svc.unit,
          inventoryItemId: svc.inventoryItemId,
        },
      ];
    });
  };

  const handleQtyChange = (id: string, qty: number) => {
    const safeQty = Math.max(1, Math.min(100000, Math.round(qty || 1)));
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              quantity: safeQty,
              totalPrice: Math.round(item.unitPrice * safeQty * 100) / 100,
            }
          : item
      )
    );
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customerName.trim()) {
      setErrorMsg('Please enter your name or institution contact.');
      return;
    }
    if (items.length === 0) {
      setErrorMsg('Add at least one print or design service to your quotation.');
      return;
    }

    setIsSubmitting(true);
    try {
      const today = new Date();
      const valid = new Date(today.getTime() + 14 * 86400000);
      const quoteNum = `QT-${today.getFullYear()}-${String(Date.now()).slice(-4)}`;

      const payload: Quotation = {
        id: `quote_web_${Date.now()}`,
        quoteNumber: quoteNum,
        date: today.toISOString().split('T')[0],
        validUntil: valid.toISOString().split('T')[0],
        customerName: customerOrg.trim()
          ? `${customerName.trim()} (${customerOrg.trim()})`
          : customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
        customerAddress: customerAddress.trim() || undefined,
        items,
        subtotal,
        discount: discountAmount,
        taxRate: 0,
        taxAmount: 0,
        totalAmount,
        status: 'Sent',
        notes: [
          promoKey && discountRate > 0 ? `Promo: ${promoKey}` : null,
          clientNotes.trim() || null,
        ]
          .filter(Boolean)
          .join(' | ') || undefined,
        terms: '50% deposit upon order confirmation. Quotation valid for 14 calendar days.',
        preparedBy: 'Online Web Request',
        createdAt: today.toISOString(),
        source: 'web',
      };

      const res = await createQuotationAction(payload);
      if (!res.success || !res.data) {
        setErrorMsg(res.error || 'Could not submit quotation. Please try again.');
        return;
      }

      setSubmittedQuote(res.data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappPhone = company.phone?.split('/')[0]?.replace(/[^0-9]/g, '') || '263777923262';

  if (submittedQuote) {
    const waMsg = `Hello ${company.name} team! I just submitted Cotation Request ${submittedQuote.quoteNumber} for ${currency}${submittedQuote.totalAmount.toFixed(2)} (${submittedQuote.items.length} item line(s)). Please confirm turnaround.`;

    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-2xl mx-auto text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
            Cotation Saved to Live Workshop Desk
          </p>
          <h2 className="text-2xl font-bold text-slate-950">
            Reference {submittedQuote.quoteNumber}
          </h2>
          <p className="text-sm text-slate-600">
            Prepared for <span className="font-semibold text-slate-900">{submittedQuote.customerName}</span> · Total{' '}
            <span className="font-bold text-emerald-700 tabular-nums">
              {currency}{submittedQuote.totalAmount.toFixed(2)}
            </span>
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2">
          {submittedQuote.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3">
              <span className="text-slate-700">
                {item.quantity}x {item.description}
              </span>
              <span className="font-semibold text-slate-950 tabular-nums">
                {currency}{item.totalPrice.toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <a
            href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(waMsg)}`}
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl transition flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>Send Reference via WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => setSubmittedQuote(null)}
            className="w-full sm:w-auto px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition cursor-pointer"
          >
            Build Another Quote
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Line Items Builder */}
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>1. Add Services &amp; Quantities</span>
            </h2>
            <Link
              href="/services"
              className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Browse Rates</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Print / Media Service
              </label>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.code}] {s.name} ({currency}{s.price.toFixed(2)}/{s.unit})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Qty</label>
              <input
                type="number"
                min={1}
                max={100000}
                value={addQty}
                onChange={(e) => setAddQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={handleAddLine}
                className="w-full py-2.5 px-3 bg-[#0A2240] hover:bg-slate-900 text-white text-xs font-semibold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Line</span>
              </button>
            </div>
          </div>

          {/* Selected Lines */}
          <div className="pt-2 divide-y divide-slate-100 border-t border-slate-100">
            {items.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Your cotation basket is empty. Add any service above to calculate your total.
              </p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 truncate">{item.description}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {currency}{item.unitPrice.toFixed(2)} / {item.unit || 'unit'} · {item.category}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={item.quantity}
                      onChange={(e) => handleQtyChange(item.id, Number(e.target.value))}
                      className="w-20 px-2.5 py-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg text-center tabular-nums"
                    />
                    <span className="w-20 text-right text-xs font-bold text-slate-950 tabular-nums">
                      {currency}{item.totalPrice.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Promo & Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-emerald-600" />
              <label className="text-xs font-semibold text-slate-700">
                Institutional Promo Code (Optional)
              </label>
            </div>
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="e.g. SCHOOLS15 or CORP10"
              className="sm:w-56 px-3 py-2 text-xs font-mono uppercase bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold tabular-nums">{currency}{subtotal.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Promo Discount ({discountRate}%)</span>
                <span className="tabular-nums">-{currency}{discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-slate-950 pt-2 border-t border-slate-100">
              <span>Estimated Cotation Total</span>
              <span className="text-emerald-700 tabular-nums">{currency}{totalAmount.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Client Details Form */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-950">2. Contact &amp; Delivery Details</h2>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Contact Name *
          </label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Tatenda Moyo"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            School / Organization / Company
          </label>
          <input
            type="text"
            value={customerOrg}
            onChange={(e) => setCustomerOrg(e.target.value)}
            placeholder="e.g. Mount Darwin High School"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone / WhatsApp
            </label>
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+263 77 ..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="procurement@org.co.zw"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Delivery or Collection Location
          </label>
          <input
            type="text"
            value={customerAddress}
            onChange={(e) => setCustomerAddress(e.target.value)}
            placeholder="Mount Darwin / Mashonaland Central"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Print Notes, Paper Weights, Sizes or Deadline
          </label>
          <textarea
            rows={3}
            value={clientNotes}
            onChange={(e) => setClientNotes(e.target.value)}
            placeholder="Specify shirt sizes, colour coverage, spiral binding, or target pickup date..."
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting || items.length === 0}
          className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          <span>{isSubmitting ? 'Saving Cotation...' : 'Submit Official Cotation Request'}</span>
        </button>
      </div>
    </form>
  );
}
