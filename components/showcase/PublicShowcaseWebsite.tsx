'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Printer,
  FileText,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Phone,
  Mail,
  MapPin,
  Search,
  Plus,
  ArrowRight,
  Sparkles,
  Layers,
  Check,
  Send,
  BookOpen,
  Shirt,
  Flag,
  Copy,
  Briefcase,
  Gift,
  Calculator,
  Lock
} from 'lucide-react';
import { ServiceItem, QuotationItem, MarketingCampaign, User } from '@/types';
import { CompanyInfo } from '@/services/storage';
import { MagenLogo } from '@/components/MagenLogo';
import { ClientCotationModal } from './ClientCotationModal';
import { StaffLoginModal } from './StaffLoginModal';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton';
import { CustomerInquirySection } from './CustomerInquirySection';
import { DesignStudioSection } from './DesignStudioSection';

interface PublicShowcaseWebsiteProps {
  company: CompanyInfo;
  services: ServiceItem[];
  campaigns?: MarketingCampaign[];
  onStaffLoginSuccess: (user: User) => void;
  activeStaffUser?: User | null;
  onEnterPosDirectly?: () => void;
  isLoadingDb?: boolean;
  lastSyncedAt?: Date;
  onRefreshDb?: () => void;
}

const CATEGORY_MAP: Record<string, { label: string; icon: React.ReactNode }> = {
  'T-Shirt Printing': { label: 'Apparel & DTF', icon: <Shirt className="w-4 h-4" /> },
  'Paper Printing': { label: 'Paper & Flyers', icon: <Copy className="w-4 h-4" /> },
  'Book Printing': { label: 'Curriculum & Books', icon: <BookOpen className="w-4 h-4" /> },
  'Banners & Signage': { label: 'Signage & Banners', icon: <Flag className="w-4 h-4" /> },
  'Merchandise & Branding': { label: 'Corporate Gifts', icon: <Gift className="w-4 h-4" /> },
  'Photocopy & Lamination': { label: 'Duplication & Laminating', icon: <Printer className="w-4 h-4" /> },
  'Graphic Design & Branding': { label: 'Creative Design', icon: <Sparkles className="w-4 h-4" /> },
  'Other Services': { label: 'Consultancy & Other', icon: <Briefcase className="w-4 h-4" /> }
};

export function PublicShowcaseWebsite({
  company,
  services,
  onStaffLoginSuccess,
  activeStaffUser,
  onEnterPosDirectly,
  onRefreshDb
}: PublicShowcaseWebsiteProps) {
  const currency = company.currency || '$';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [quoteBasket, setQuoteBasket] = useState<QuotationItem[]>([]);
  const [isCotationModalOpen, setIsCotationModalOpen] = useState(false);
  const [isStaffLoginOpen, setIsStaffLoginOpen] = useState(false);
  const [activePromoCode, setActivePromoCode] = useState('');

  const [estimatorServiceId, setEstimatorServiceId] = useState<string>(services[0]?.id || '');
  const [estimatorQty, setEstimatorQty] = useState<number>(50);

  const activeServices = useMemo(() => services.filter(s => s.active !== false), [services]);

  const categoriesList = useMemo(() => {
    const set = new Set(activeServices.map(s => s.category));
    return ['all', ...Array.from(set)];
  }, [activeServices]);

  const filteredServices = useMemo(() => {
    return activeServices.filter(s => {
      const matchCat = selectedCategory === 'all' || s.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.notes && s.notes.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [activeServices, selectedCategory, searchQuery]);

  const currentEstimatorService = useMemo(() => {
    return activeServices.find(s => s.id === estimatorServiceId) || activeServices[0] || null;
  }, [activeServices, estimatorServiceId]);

  const estimatorTotal = useMemo(() => {
    if (!currentEstimatorService) return 0;
    return currentEstimatorService.price * Math.max(1, estimatorQty);
  }, [currentEstimatorService, estimatorQty]);

  const handleAddToCotation = (service: ServiceItem, quantity = 10) => {
    const existingIdx = quoteBasket.findIndex(i => i.description === service.name);
    if (existingIdx >= 0) {
      const updated = [...quoteBasket];
      updated[existingIdx].quantity += quantity;
      updated[existingIdx].totalPrice = updated[existingIdx].quantity * updated[existingIdx].unitPrice;
      setQuoteBasket(updated);
    } else {
      const newItem: QuotationItem = {
        id: `quote_item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        description: service.name,
        category: service.category,
        quantity,
        unitPrice: service.price,
        totalPrice: service.price * quantity,
        unit: service.unit,
        inventoryItemId: service.inventoryItemId
      };
      setQuoteBasket(prev => [...prev, newItem]);
    }
    setIsCotationModalOpen(true);
  };

  const handleApplyPromo = (code: string) => {
    setActivePromoCode(code);
    setIsCotationModalOpen(true);
  };

  const whatsappPhone = company.phone?.split('/')[0]?.replace(/[^0-9]/g, '') || '263777923262';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col selection:bg-emerald-600 selection:text-white">
      {/* CLEAN 3-ZONE HEADER */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center shrink-0">
            <MagenLogo variant="full" size="sm" />
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <Link href="/services" className="hover:text-slate-950 transition-colors whitespace-nowrap">
              Services Directory
            </Link>
            <Link href="/quote" className="hover:text-slate-950 transition-colors whitespace-nowrap">
              Quote Builder
            </Link>
            <a href="#estimator" className="hover:text-slate-950 transition-colors whitespace-nowrap">
              Estimator
            </a>
            <a href="#designs" className="hover:text-slate-950 transition-colors whitespace-nowrap">
              Design Studio
            </a>
            <a href="#packages" className="hover:text-slate-950 transition-colors whitespace-nowrap">
              Packages
            </a>
            <a href="#location" className="hover:text-slate-950 transition-colors whitespace-nowrap">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="header" />
            </div>

            <button
              id="header-request-cotation-btn"
              type="button"
              onClick={() => setIsCotationModalOpen(true)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Request Quote</span>
              {quoteBasket.length > 0 && (
                <span className="ml-0.5 w-4 h-4 rounded-full bg-white text-emerald-800 font-bold text-[10px] flex items-center justify-center tabular-nums">
                  {quoteBasket.length}
                </span>
              )}
            </button>

            {activeStaffUser && onEnterPosDirectly ? (
              <button
                id="header-reenter-pos-btn"
                type="button"
                onClick={onEnterPosDirectly}
                className="px-3.5 py-2 bg-[#0A2240] hover:bg-slate-900 text-white font-semibold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Open POS</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
              </button>
            ) : (
              <button
                id="header-staff-login-btn"
                type="button"
                onClick={() => setIsStaffLoginOpen(true)}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Staff Portal</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* EDITORIAL ASYMMETRIC HERO */}
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6 text-left">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                Mount Darwin Production Hub · Stand 448 Commercial Centre
              </p>

              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-slate-950 tracking-tight leading-[1.12]">
                Precision Commercial Printing, DTF Apparel &amp; Institutional Media.
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Direct industrial printing, school syllabus binding, wash-tested DTF uniforms, and certified environmental documentation for Mount Darwin and Mashonaland Central.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCotationModalOpen(true)}
                  className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-4 h-4" />
                  <span>Build Formal Cotation</span>
                </button>

                <Link
                  href="/services"
                  className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm transition flex items-center gap-2 whitespace-nowrap"
                >
                  <Layers className="w-4 h-4 text-slate-600" />
                  <span>Browse {activeServices.length} Services</span>
                </Link>

                <a
                  href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
                    'Hello Magen Integrated Business Solutions (MIBS) team! I would like to inquire about printing services.'
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-3 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-slate-700 font-semibold text-sm transition flex items-center gap-2 whitespace-nowrap"
                >
                  <Send className="w-4 h-4 text-emerald-600" />
                  <span>WhatsApp Desk</span>
                </a>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-slate-800">Payments: USD Cash · EcoCash · Local Cash</span>
                <span>·</span>
                <span>Official SDC &amp; Procurement Quotations</span>
              </div>
            </div>

            {/* Right Studio Photography & Clean Metrics */}
            <div className="lg:col-span-6 space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
                <img
                  src="/images/hero-print-studio.jpg"
                  alt="Magen Integrated Business Solutions print workshop with wide-format printer and bound curriculum books"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[16/10] object-cover block"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src="/images/dtf-apparel-showcase.jpg"
                    alt="Custom DTF printed corporate polo shirts and transfer sheets"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover block"
                  />
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src="/images/book-binding-craft.jpg"
                    alt="Spiral-bound school syllabi and hardcover executive consultancy reports"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover block"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left">
                  <span className="text-lg font-bold text-slate-950 tabular-nums block">24–48h</span>
                  <span className="text-[11px] text-slate-500">Bulk Turnaround</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left">
                  <span className="text-lg font-bold text-slate-950 tabular-nums block">50+</span>
                  <span className="text-[11px] text-slate-500">Schools Served</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left">
                  <span className="text-lg font-bold text-emerald-700 tabular-nums block">50+ Washes</span>
                  <span className="text-[11px] text-slate-500">DTF Durability</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INSTANT COST ESTIMATOR */}
      <section id="estimator" className="py-14 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-2 mb-8">
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
              Transparent Rate Card
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Instant Job Cost Estimator
            </h2>
            <p className="text-sm text-slate-600">
              Select a live database service and quantity to calculate pricing immediately.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-end">
              <div className="sm:col-span-6 space-y-1.5 text-left">
                <label className="block text-xs font-semibold text-slate-700">
                  Production Service
                </label>
                <select
                  value={estimatorServiceId}
                  onChange={e => setEstimatorServiceId(e.target.value)}
                  className="w-full text-xs font-semibold py-2.5 px-3 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {activeServices.map(s => (
                    <option key={s.id} value={s.id}>
                      [{s.code}] {s.name} — {currency}{s.price.toFixed(2)} / {s.unit}
                    </option>
                  ))}
                </select>
                {currentEstimatorService && (
                  <p className="text-[11px] text-slate-500">
                    {currentEstimatorService.category} · Unit: {currentEstimatorService.unit}
                  </p>
                )}
              </div>

              <div className="sm:col-span-3 space-y-1.5 text-left">
                <label className="block text-xs font-semibold text-slate-700">
                  Quantity ({currentEstimatorService?.unit || 'units'})
                </label>
                <input
                  type="number"
                  min="1"
                  max="100000"
                  value={estimatorQty}
                  onChange={e => setEstimatorQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full text-xs font-bold py-2.5 px-3 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Estimated Total
                  </span>
                  <span className="text-xl font-bold text-emerald-700 block tabular-nums">
                    {currency}{estimatorTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Institutional bulk discounts apply for 100+ unit school and corporate runs.
              </span>

              {currentEstimatorService && (
                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <Link
                    href={`/quote?service=${encodeURIComponent(currentEstimatorService.code)}&qty=${estimatorQty}`}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition whitespace-nowrap"
                  >
                    Open Quote Page &rarr;
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleAddToCotation(currentEstimatorService, estimatorQty)}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add {estimatorQty}x to Cotation</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* LIVE SERVICE CATALOGUE */}
      <section id="catalogue" className="py-14 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1 text-left">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                Commercial Price Directory
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                Live Services &amp; Standard Rates
              </h2>
              <p className="text-sm text-slate-600">
                Browse active commercial print, DTF apparel, binding, and consultancy rates.{' '}
                <Link href="/services" className="text-emerald-700 font-semibold hover:underline">
                  Open full SSR directory &rarr;
                </Link>
              </p>
            </div>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search service, code, or material..."
                className="w-full text-xs pl-9 pr-12 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {categoriesList.map(cat => {
              const info = CATEGORY_MAP[cat];
              const count =
                cat === 'all'
                  ? activeServices.length
                  : activeServices.filter(s => s.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap flex items-center gap-2 cursor-pointer shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-[#0A2240] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {info?.icon || <Layers className="w-3.5 h-3.5" />}
                  <span>{cat === 'all' ? 'All Services' : info?.label || cat}</span>
                  <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>

          {filteredServices.length === 0 ? (
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto space-y-3">
              <Search className="w-7 h-7 text-slate-400 mx-auto" />
              <h3 className="font-bold text-slate-900 text-sm">No services matched your query</h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-left">
              {filteredServices.map(service => {
                const categoryInfo = CATEGORY_MAP[service.category];
                return (
                  <div
                    key={service.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 transition flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">
                          {service.code}
                        </span>
                        <span>{categoryInfo?.label || service.category}</span>
                      </div>

                      <h3 className="font-bold text-sm text-slate-950">
                        <Link
                          href={`/services/${encodeURIComponent(service.code)}`}
                          className="hover:text-emerald-700 transition-colors"
                        >
                          {service.name}
                        </Link>
                      </h3>

                      {service.notes && (
                        <p className="text-xs text-slate-500 line-clamp-2">{service.notes}</p>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                          Unit Rate
                        </span>
                        <div className="flex items-baseline gap-1">
                          <span className="text-lg font-bold text-slate-950 tabular-nums">
                            {currency}{service.price.toFixed(2)}
                          </span>
                          <span className="text-xs text-slate-500">/ {service.unit}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/services/${encodeURIComponent(service.code)}`}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 hover:text-slate-950 transition whitespace-nowrap"
                        >
                          Specs
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleAddToCotation(service, 10)}
                          className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 rounded-xl text-xs font-semibold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Quote</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* DESIGN STUDIO */}
      <DesignStudioSection
        company={company}
        onAddToQuote={item => {
          handleAddToCotation(
            {
              id: `dsg_${Date.now()}`,
              code: 'DSG-CUST',
              name: item.description,
              category: item.category,
              unit: item.unit,
              price: item.unitPrice,
              active: true,
              notes: item.notes
            },
            item.quantity
          );
        }}
        onDesignRequested={() => {
          if (onRefreshDb) onRefreshDb();
        }}
      />

      {/* INSTITUTIONAL PACKAGES */}
      <section id="packages" className="py-14 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center space-y-2 mb-10">
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
              Bundled Procurement
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Institutional &amp; Corporate Packages
            </h2>
            <p className="text-sm text-slate-600">
              Tailored print and branding bundles for academic terms, enterprises, and consultancy teams.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-[#0A2240]">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    Primary &amp; Secondary Schools
                  </span>
                  <h3 className="text-lg font-bold text-slate-950 mt-1">
                    Term Curriculum &amp; Exam Bundle
                  </h3>
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Bulk syllabus modules &amp; revision papers</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>300gsm laminated protective covers</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>15% institutional discount for 100+ copies</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleApplyPromo('SCHOOLS15')}
                className="mt-6 w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs transition cursor-pointer"
              >
                Apply Promo SCHOOLS15
              </button>
            </div>

            <div className="bg-white rounded-2xl border-2 border-emerald-600 p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
                  <Shirt className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    SMEs, NGOs &amp; Enterprises · Most Popular
                  </span>
                  <h3 className="text-lg font-bold text-slate-950 mt-1">
                    Corporate Identity &amp; Apparel
                  </h3>
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>20x Heavy cotton branded polos or tees</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>1x Heavyweight roll-up banner + 200 cards</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Direct-to-Film transfer wash warranty</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleApplyPromo('CORP10')}
                className="mt-6 w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition cursor-pointer"
              >
                Apply Promo CORP10
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    Mining, Agriculture &amp; Consultancy
                  </span>
                  <h3 className="text-lg font-bold text-slate-950 mt-1">
                    EIA &amp; Compliance Documentation
                  </h3>
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Environmental Impact Assessment printing</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Hardcover binding &amp; colour cartography</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Site safety boards &amp; vinyl signage</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleApplyPromo('EIA5')}
                className="mt-6 w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs transition cursor-pointer"
              >
                Apply Promo EIA5
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* DIRECT CLIENT INQUIRY */}
      <CustomerInquirySection
        company={company}
        services={activeServices}
        onQuoteRequested={() => {
          if (onRefreshDb) onRefreshDb();
        }}
      />

      {/* LOCATION & HOURS */}
      <section id="location" className="py-14 bg-[#0A2240] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center text-left">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Mount Darwin Production Centre
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Visit Our Workshop or Order Remotely
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Walk-ins are welcome for duplicating, binding, apparel fittings, and collection. Schools and teams across Mashonaland Central can submit specs online or via WhatsApp.
              </p>

              <div className="space-y-3 text-xs text-slate-300">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{company.address}</span>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{company.phone}</span>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{company.email}</span>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Mon–Fri: 07:30 – 17:30 · Sat: 08:00 – 14:00</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-slate-900/70 rounded-2xl border border-slate-700/60 p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-white">Ready to Schedule a Print Run?</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Submit an online cotation request for SDC/procurement approval or chat directly with our production desk.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
                    'Hello MIBS team! I would like to get a quote on a custom job.'
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl transition flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Chat on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={() => setIsCotationModalOpen(true)}
                  className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl transition flex items-center justify-center gap-2 border border-slate-600 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>Request Full Cotation</span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Authorized Staff &amp; Sales Tellers
                </span>
                <button
                  type="button"
                  onClick={() =>
                    activeStaffUser && onEnterPosDirectly
                      ? onEnterPosDirectly()
                      : setIsStaffLoginOpen(true)
                  }
                  className="text-emerald-400 hover:underline font-semibold cursor-pointer"
                >
                  Open POS Terminal &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS */}
      <section className="py-14 bg-white border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
              Production &amp; Procurement FAQ
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Common Questions for Schools &amp; Businesses
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-left">
            <div className="rounded-2xl border border-slate-200 p-5 space-y-1.5">
              <h3 className="font-bold text-sm text-slate-950">
                How fast do you deliver bulk school printing &amp; DTF uniforms?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Standard walk-in printing, lamination, and spiral binding are completed same-day. Institutional runs and multi-size DTF t-shirt batches ship within 24–48 hours.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-5 space-y-1.5">
              <h3 className="font-bold text-sm text-slate-950">
                Can we get official pro-forma quotations for SDC approval?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Yes. Use our{' '}
                <Link href="/quote" className="text-emerald-700 font-semibold hover:underline">
                  online quote builder
                </Link>{' '}
                to submit itemized specs and receive an immediate reference number for procurement approval.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-5 space-y-1.5">
              <h3 className="font-bold text-sm text-slate-950">
                What payment methods do you accept at Stand 448?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                We accept USD Cash, EcoCash merchant transfers, and Local Cash, issuing itemized thermal or PDF receipts for every transaction.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-5 space-y-1.5">
              <h3 className="font-bold text-sm text-slate-950">
                Where can we inspect every active service and unit rate?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Browse our searchable{' '}
                <Link href="/services" className="text-emerald-700 font-semibold hover:underline">
                  full services directory
                </Link>{' '}
                covering DTF apparel, syllabus modules, graphic design, banners, and consultancy reports.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-slate-950 text-slate-400 text-xs py-7 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MagenLogo variant="compact" size="xs" lightText />
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              &copy; {new Date().getFullYear()} {company.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <Link href="/services" className="hover:text-white transition-colors">
              Services Directory
            </Link>
            <span>·</span>
            <Link href="/quote" className="hover:text-white transition-colors">
              Quote Builder
            </Link>
            <span>·</span>
            <span>Mount Darwin Commercial Centre</span>
            <span>·</span>
            <button
              type="button"
              onClick={() =>
                activeStaffUser && onEnterPosDirectly
                  ? onEnterPosDirectly()
                  : setIsStaffLoginOpen(true)
              }
              className="text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              Staff Portal
            </button>
          </div>
        </div>
      </footer>

      <ClientCotationModal
        isOpen={isCotationModalOpen}
        onClose={() => setIsCotationModalOpen(false)}
        services={activeServices}
        company={company}
        initialItems={quoteBasket}
        initialPromoCode={activePromoCode}
      />

      <StaffLoginModal
        isOpen={isStaffLoginOpen}
        onClose={() => setIsStaffLoginOpen(false)}
        onSuccess={user => {
          setIsStaffLoginOpen(false);
          onStaffLoginSuccess(user);
        }}
      />
    </div>
  );
}
