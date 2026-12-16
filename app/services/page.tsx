import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  Search,
  ArrowRight,
  Layers,
  FileText,
  BookOpen,
  Shirt,
  Flag,
  Copy,
  Briefcase,
  Gift,
  Printer,
  Sparkles,
} from 'lucide-react';
import { getPublicShowcaseStateAction } from '@/app/actions/appData';
import { getSession } from '@/lib/auth';
import { getSiteUrl } from '@/lib/siteUrl';
import { PublicPageChrome } from '@/components/showcase/PublicPageChrome';

export const dynamic = 'force-dynamic';

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: 'Commercial Print & Media Services Directory',
  description:
    'Browse live rates for DTF t-shirt printing, curriculum binding, flyers, banners, business cards, and environmental consultancy documentation in Mount Darwin.',
  alternates: {
    canonical: '/services',
  },
  openGraph: {
    title: 'Commercial Print & Media Services Directory | MIBS Mount Darwin',
    description:
      'Live commercial printing, DTF apparel, book binding, and creative design pricing for Mount Darwin and Mashonaland Central.',
    url: `${siteUrl}/services`,
    images: [{ url: '/images/hero-print-studio.jpg', width: 1200, height: 750 }],
  },
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  'T-Shirt Printing': <Shirt className="w-4 h-4" />,
  'Paper Printing': <Copy className="w-4 h-4" />,
  'Book Printing': <BookOpen className="w-4 h-4" />,
  'Banners & Signage': <Flag className="w-4 h-4" />,
  'Merchandise & Branding': <Gift className="w-4 h-4" />,
  'Photocopy & Lamination': <Printer className="w-4 h-4" />,
  'Graphic Design & Branding': <Sparkles className="w-4 h-4" />,
  'Other Services': <Briefcase className="w-4 h-4" />,
};

export default async function ServicesDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const [{ category = 'all', q = '' }, showcaseState, session] = await Promise.all([
    searchParams,
    getPublicShowcaseStateAction(),
    getSession(),
  ]);

  const { company, services } = showcaseState;
  const currency = company.currency || '$';

  const categories = ['all', ...Array.from(new Set(services.map((s) => s.category)))];
  const normalizedQuery = q.trim().toLowerCase();

  const filtered = services.filter((s) => {
    const matchesCat = category === 'all' || s.category === category;
    const matchesQ =
      !normalizedQuery ||
      s.name.toLowerCase().includes(normalizedQuery) ||
      s.code.toLowerCase().includes(normalizedQuery) ||
      s.category.toLowerCase().includes(normalizedQuery) ||
      (s.notes && s.notes.toLowerCase().includes(normalizedQuery));
    return matchesCat && matchesQ;
  });

  const catalogStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Services Directory', item: `${siteUrl}/services` },
        ],
      },
      {
        '@type': 'OfferCatalog',
        name: `${company.name} — Print & Media Service Directory`,
        url: `${siteUrl}/services`,
        numberOfItems: filtered.length,
        itemListElement: filtered.slice(0, 50).map((svc, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Service',
            name: svc.name,
            serviceType: svc.category,
            url: `${siteUrl}/services/${encodeURIComponent(svc.code)}`,
            offers: {
              '@type': 'Offer',
              price: svc.price.toFixed(2),
              priceCurrency: 'USD',
              availability: 'https://schema.org/InStock',
            },
          },
        })),
      },
    ],
  };

  return (
    <PublicPageChrome
      company={company}
      activePath="/services"
      activeStaffUser={session?.user ?? null}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(catalogStructuredData) }}
      />

      {/* Editorial SSR Hero Header */}
      <section className="bg-white border-b border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-slate-900">
              Home
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-900">Services Directory</span>
            {category !== 'all' && (
              <>
                <span>/</span>
                <span className="font-semibold text-emerald-700">{category}</span>
              </>
            )}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                Server-Rendered Price Directory · {services.length} Active Rates
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
                Commercial Printing, Apparel &amp; Media Catalog
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Every rate below is served directly from our live Mount Darwin production database. Inspect full specifications or launch a multi-item cotation for institutional procurement.
              </p>
            </div>

            {/* SSR Search Form */}
            <form method="GET" action="/services" className="w-full lg:w-96 flex items-center gap-2">
              {category !== 'all' && <input type="hidden" name="category" value={category} />}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="q"
                  defaultValue={q}
                  placeholder="Search service, code, or print type..."
                  className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 bg-[#0A2240] hover:bg-slate-900 text-white text-xs font-semibold rounded-xl transition cursor-pointer whitespace-nowrap"
              >
                Filter
              </button>
            </form>
          </div>

          {/* Crawl-friendly Category Links */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => {
              const count =
                cat === 'all'
                  ? services.length
                  : services.filter((s) => s.category === cat).length;
              const isSelected = category === cat;
              const href =
                cat === 'all'
                  ? q
                    ? `/services?q=${encodeURIComponent(q)}`
                    : '/services'
                  : `/services?category=${encodeURIComponent(cat)}${q ? `&q=${encodeURIComponent(q)}` : ''}`;

              return (
                <Link
                  key={cat}
                  href={href}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap flex items-center gap-2 shrink-0 ${
                    isSelected
                      ? 'bg-[#0A2240] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {CATEGORY_ICONS[cat] || <Layers className="w-3.5 h-3.5" />}
                  <span>{cat === 'all' ? 'All Categories' : cat}</span>
                  <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto space-y-3">
              <Search className="w-7 h-7 text-slate-400 mx-auto" />
              <h2 className="font-bold text-slate-900 text-base">No matching print services</h2>
              <p className="text-xs text-slate-500">
                Try clearing your search filter or browsing all categories.
              </p>
              <Link
                href="/services"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
              >
                View all {services.length} services &rarr;
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((service) => (
                <article
                  key={service.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 transition flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">
                        {service.code}
                      </span>
                      <span>{service.category}</span>
                    </div>

                    <h2 className="font-bold text-base text-slate-950 leading-snug">
                      <Link
                        href={`/services/${encodeURIComponent(service.code)}`}
                        className="hover:text-emerald-700 transition-colors"
                      >
                        {service.name}
                      </Link>
                    </h2>

                    {service.notes && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {service.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                        Standard Rate
                      </span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-bold text-slate-950 tabular-nums">
                          {currency}{service.price.toFixed(2)}
                        </span>
                        <span className="text-xs text-slate-500">/ {service.unit}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/services/${encodeURIComponent(service.code)}`}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 hover:text-slate-950 transition whitespace-nowrap"
                      >
                        Specs
                      </Link>
                      <Link
                        href={`/quote?service=${encodeURIComponent(service.code)}&qty=10`}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Quote</span>
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Institutional Quote Callout */}
          <div className="mt-12 bg-[#0A2240] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Schools, NGOs &amp; Corporate Procurement
              </p>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Need a combined multi-item pro-forma quotation?
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Combine modules, DTF apparel, flyers, and design packages into a single official cotation with institutional promo codes.
              </p>
            </div>
            <Link
              href="/quote"
              className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition flex items-center gap-2 shrink-0 whitespace-nowrap"
            >
              <span>Open Quote Builder</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicPageChrome>
  );
}
