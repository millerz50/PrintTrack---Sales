'use client';

import React, { useState, useMemo } from 'react';
import {
  Share2,
  UserPlus,
  Copy,
  Check,
  Trash2,
  CheckCircle2,
  Award,
  DollarSign,
  Users,
  Plus,
  Send,
  PauseCircle,
  PlayCircle,
  AlertCircle
} from 'lucide-react';
import { ReferralPartner, ReferralRecord, ReferralStatus, User } from '@/types';
import { CompanyInfo } from '@/services/storage';
import {
  createReferralPartnerAction,
  toggleReferralPartnerAction,
  deleteReferralPartnerAction,
  createManualReferralAction,
  updateReferralStatusAction,
  deleteReferralAction
} from '@/app/actions/referrals';

interface ReferralManagerProps {
  partners: ReferralPartner[];
  referrals: ReferralRecord[];
  activeUser: User;
  company: CompanyInfo;
  onRefresh: () => void;
}

export function ReferralManager({
  partners,
  referrals,
  activeUser,
  company,
  onRefresh
}: ReferralManagerProps) {
  const currency = company.currency || '$';
  const isManagerOrAdmin = activeUser.role === 'admin' || activeUser.role === 'manager';

  const [statusFilter, setStatusFilter] = useState<'all' | ReferralStatus>('all');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Add Partner Form
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerRate, setPartnerRate] = useState<number>(5);
  const [partnerNotes, setPartnerNotes] = useState('');
  const [savingPartner, setSavingPartner] = useState(false);

  // Manual Referral Form
  const [referrerName, setReferrerName] = useState('');
  const [referrerPhone, setReferrerPhone] = useState('');
  const [referredName, setReferredName] = useState('');
  const [referredPhone, setReferredPhone] = useState('');
  const [orderAmount, setOrderAmount] = useState<string>('');
  const [refNotes, setRefNotes] = useState('');
  const [savingReferral, setSavingReferral] = useState(false);

  const metrics = useMemo(() => {
    const totalCount = referrals.length;
    const convertedCount = referrals.filter(
      r => r.status === 'Converted' || r.status === 'Rewarded'
    ).length;
    const totalOrderValue = referrals
      .filter(r => r.status === 'Converted' || r.status === 'Rewarded')
      .reduce((sum, r) => sum + (r.orderAmount || 0), 0);
    const pendingRewards = referrals
      .filter(r => r.status === 'Converted')
      .reduce((sum, r) => sum + (r.commissionAmount || 0), 0);
    const paidRewards = referrals
      .filter(r => r.status === 'Rewarded')
      .reduce((sum, r) => sum + (r.commissionAmount || 0), 0);

    return { totalCount, convertedCount, totalOrderValue, pendingRewards, paidRewards };
  }, [referrals]);

  const filteredReferrals = useMemo(() => {
    if (statusFilter === 'all') return referrals;
    return referrals.filter(r => r.status === statusFilter);
  }, [referrals, statusFilter]);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.mibs.co.zw';

  const handleCopyPartnerLink = (slug: string) => {
    if (typeof navigator === 'undefined') return;
    const link = `${origin}/quote?ref=${encodeURIComponent(slug)}`;
    navigator.clipboard.writeText(link);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!partnerName.trim()) return;

    setSavingPartner(true);
    const res = await createReferralPartnerAction({
      name: partnerName,
      phone: partnerPhone,
      commissionRate: partnerRate,
      notes: partnerNotes
    });
    setSavingPartner(false);

    if (!res.success) {
      setNotice({ type: 'error', text: res.error || 'Could not save referral partner.' });
      return;
    }

    setPartnerName('');
    setPartnerPhone('');
    setPartnerNotes('');
    setPartnerRate(5);
    setNotice({ type: 'success', text: `Referral partner "${res.data?.name}" added.` });
    onRefresh();
  };

  const handleCreateReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!referrerName.trim() || !referredName.trim()) return;

    setSavingReferral(true);
    const res = await createManualReferralAction({
      referrerName,
      referrerPhone,
      referredName,
      referredPhone,
      orderAmount: orderAmount ? Number(orderAmount) : 0,
      notes: refNotes
    });
    setSavingReferral(false);

    if (!res.success) {
      setNotice({ type: 'error', text: res.error || 'Could not log referral.' });
      return;
    }

    setReferrerName('');
    setReferrerPhone('');
    setReferredName('');
    setReferredPhone('');
    setOrderAmount('');
    setRefNotes('');
    setNotice({ type: 'success', text: 'Referral logged to database.' });
    onRefresh();
  };

  const handleStatusChange = async (id: string, status: ReferralStatus) => {
    const res = await updateReferralStatusAction(id, status);
    if (!res.success) {
      setNotice({ type: 'error', text: res.error || 'Failed to update status.' });
      return;
    }
    onRefresh();
  };

  const handleDeleteReferral = async (id: string) => {
    const res = await deleteReferralAction(id);
    if (!res.success) {
      setNotice({ type: 'error', text: res.error || 'Failed to delete referral.' });
      return;
    }
    onRefresh();
  };

  const handleTogglePartner = async (id: string, active: boolean) => {
    const res = await toggleReferralPartnerAction(id, !active);
    if (!res.success) {
      setNotice({ type: 'error', text: res.error || 'Failed to update partner.' });
      return;
    }
    onRefresh();
  };

  const handleDeletePartner = async (id: string) => {
    const res = await deleteReferralPartnerAction(id);
    if (!res.success) {
      setNotice({ type: 'error', text: res.error || 'Failed to delete partner.' });
      return;
    }
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                Referrals &amp; Word-of-Mouth Tracking
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track who sent new customers, share referral links, and record converted jobs and rewards.
              </p>
            </div>
          </div>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Total Referrals</span>
              <Users className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xl font-bold text-slate-950 dark:text-white mt-1 tabular-nums">
              {metrics.totalCount}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Converted Jobs</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
              {metrics.convertedCount}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Referred Sales</span>
              <DollarSign className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-xl font-bold text-slate-950 dark:text-white mt-1 tabular-nums">
              {currency}{metrics.totalOrderValue.toFixed(2)}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Rewards (Due / Paid)</span>
              <Award className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-xl font-bold text-slate-950 dark:text-white mt-1 tabular-nums">
              {currency}{metrics.pendingRewards.toFixed(2)}{' '}
              <span className="text-xs font-medium text-slate-500">
                / {currency}{metrics.paidRewards.toFixed(2)}
              </span>
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Top Forms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Partner */}
        <form
          onSubmit={handleCreatePartner}
          className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Add Referral Partner / Agent
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Partner Name *
              </label>
              <input
                type="text"
                required
                value={partnerName}
                onChange={e => setPartnerName(e.target.value)}
                placeholder="e.g. Tendai Moyo"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Reward %
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={partnerRate}
                onChange={e => setPartnerRate(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Phone / WhatsApp
              </label>
              <input
                type="text"
                value={partnerPhone}
                onChange={e => setPartnerPhone(e.target.value)}
                placeholder="+263 77 ..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={partnerNotes}
                onChange={e => setPartnerNotes(e.target.value)}
                placeholder="e.g. School contact, local teacher"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPartner}
            className="px-4 py-2.5 bg-[#0C2D64] hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{savingPartner ? 'Saving...' : 'Add Partner & Create Link'}</span>
          </button>
        </form>

        {/* Log Manual Referral */}
        <form
          onSubmit={handleCreateReferral}
          className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Log Walk-in or Phone Referral
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Referred By *
              </label>
              <input
                type="text"
                required
                list="referral-partner-names"
                value={referrerName}
                onChange={e => setReferrerName(e.target.value)}
                placeholder="Partner or person name"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <datalist id="referral-partner-names">
                {partners.map(p => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Referrer Phone
              </label>
              <input
                type="text"
                value={referrerPhone}
                onChange={e => setReferrerPhone(e.target.value)}
                placeholder="+263 77 ..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                New Customer *
              </label>
              <input
                type="text"
                required
                value={referredName}
                onChange={e => setReferredName(e.target.value)}
                placeholder="Client name"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Client Phone
              </label>
              <input
                type="text"
                value={referredPhone}
                onChange={e => setReferredPhone(e.target.value)}
                placeholder="+263 77 ..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Order Value ({currency})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={orderAmount}
                onChange={e => setOrderAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <input
              type="text"
              value={refNotes}
              onChange={e => setRefNotes(e.target.value)}
              placeholder="Optional job details or notes..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={savingReferral}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{savingReferral ? 'Saving...' : 'Save Referral Record'}</span>
          </button>
        </form>
      </div>

      {/* Partners Directory */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-950 dark:text-white">
            Registered Referral Partners ({partners.length})
          </h3>
        </div>

        {partners.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            No referral partners added yet. Add someone above to generate their shareable quote link.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {partners.map(partner => {
              const partnerReferrals = referrals.filter(
                r =>
                  r.partnerId === partner.id ||
                  r.referrerName.toLowerCase() === partner.name.toLowerCase()
              );
              const converted = partnerReferrals.filter(
                r => r.status === 'Converted' || r.status === 'Rewarded'
              );
              const totalSales = converted.reduce((sum, r) => sum + (r.orderAmount || 0), 0);

              return (
                <div
                  key={partner.id}
                  className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-950 dark:text-white">
                        {partner.name}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {partner.commissionRate}% reward
                      </span>
                      {!partner.active && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          Paused
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {partner.phone ? `${partner.phone} · ` : ''}
                      Link slug: <span className="font-mono text-slate-700 dark:text-slate-300">?ref={partner.slug}</span>
                      {' · '}
                      {partnerReferrals.length} referral(s), {currency}{totalSales.toFixed(2)} converted
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleCopyPartnerLink(partner.slug)}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedSlug === partner.slug ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedSlug === partner.slug ? 'Link Copied' : 'Copy Link'}</span>
                    </button>

                    <a
                      href={`https://wa.me/${(partner.phone || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                        `Hello ${partner.name}, here is your ${company.name} referral quote link: ${origin}/quote?ref=${partner.slug}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>WhatsApp Link</span>
                    </a>

                    {isManagerOrAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTogglePartner(partner.id, partner.active)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                          title={partner.active ? 'Pause partner' : 'Activate partner'}
                        >
                          {partner.active ? (
                            <PauseCircle className="w-4 h-4" />
                          ) : (
                            <PlayCircle className="w-4 h-4 text-emerald-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePartner(partner.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                          title="Delete partner"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Referrals Ledger */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-950 dark:text-white">
            Referral Activity Ledger ({filteredReferrals.length})
          </h3>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'Pending', 'Converted', 'Rewarded'] as const).map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#0C2D64] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        {filteredReferrals.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            No referrals recorded yet. Referrals submitted from the website, quote requests, or POS receipts appear here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">Referred By</th>
                  <th className="py-3 px-4 font-semibold">New Client</th>
                  <th className="py-3 px-4 font-semibold">Source</th>
                  <th className="py-3 px-4 font-semibold text-right">Order</th>
                  <th className="py-3 px-4 font-semibold text-right">Reward</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  {isManagerOrAdmin && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredReferrals.map(ref => (
                  <tr key={ref.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{ref.referrerName}</p>
                      {ref.referrerPhone && (
                        <p className="text-[11px] text-slate-500">{ref.referrerPhone}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{ref.referredName}</p>
                      <p className="text-[11px] text-slate-500">
                        {ref.referredPhone || ref.notes || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 uppercase text-[10px] font-bold text-slate-500">
                      {ref.source}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {ref.orderAmount > 0 ? `${currency}${ref.orderAmount.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {ref.commissionAmount > 0 ? `${currency}${ref.commissionAmount.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          ref.status === 'Rewarded'
                            ? 'bg-indigo-100 text-indigo-800'
                            : ref.status === 'Converted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ref.status}
                      </span>
                    </td>
                    {isManagerOrAdmin && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {ref.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ref.id, 'Converted')}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-md cursor-pointer"
                            >
                              Mark Converted
                            </button>
                          )}
                          {ref.status === 'Converted' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ref.id, 'Rewarded')}
                              className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-md cursor-pointer"
                            >
                              Mark Rewarded
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteReferral(ref.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
