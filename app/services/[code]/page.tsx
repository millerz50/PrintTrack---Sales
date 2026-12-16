import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  FileText,
  MapPin,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { getPublicServiceByCodeAction } from '@/app/actions/appData';
import { getSession } from '@/lib/auth';
import { getSiteUrl } from '@/lib/siteUrl';
import { PublicPageChrome } from '@/components/showcase/PublicPageChrome';

export const dynamic = 'force-dynamic';

const siteUrl = getSiteUrl();

function getCategoryImage(category: string): { src: string; alt: string } {
  if (category === 'T-Shirt Printing' || category === 'Merchandise & Branding') {
    return {
      src: '/images/dtf-apparel-showcase.jpg',
      alt: 'Custom DTF printed corporate polos and apparel transfers at Magen Mount Darwin',
    };
  }
  if (category === 'Book Printing') {
    return {
      src: '/images/book-binding-craft.jpg',
      alt: 'Spiral-bound curriculum modules and hardcover executive reports at Magen Mount Darwin',
    };
  }
  return {
    src: '/images/hero-print-studio.jpg',
    alt: 'Magen Integrated Business Solutions commercial print studio in Mount Darwin',
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const { company, service } = await getPublicServiceByCodeAction(code);

  if (!service) {
    return {
      title: 'Service Not Found',
      description: 'Requested print or media service could not be located.',
    };
  }

  const currency = company.currency || '$';
  const hero = getCategoryImage(service.category);
  const title = `${service.name} (${service.code}) — ${currency}${service.price.toFixed(2)}/${service.unit}`;
  const description =
    service.notes ||
    `Order ${service.name} in Mount Darwin at ${currency}${service.price.toFixed(2)} per ${service.unit} from ${company.name}. Same-day workshop turnaround and bulk school rates.`;

  return {
    title,
    description: description.slice(0, 160),
    alternates: {
      canonical: `/services/${encodeURIComponent(service.code)}`,
    },
    openGraph: {
      title,
      description: description.slice(0, 160),
      url: `${siteUrl}/services/${encodeURIComponent(service.code)}`,
      images: [{ url: hero.src, width: 1200, height: 800, alt: hero.alt }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: description.slice(0, 160),
      images: [hero.src],
    },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const [{ company, service, relatedServices }, session] = await Promise.all([
    getPublicServiceByCodeAction(code),
    getSession(),
  ]);

  if (!service) {
    notFound();
  }

  const currency = company.currency || '$';
  const heroImage = getCategoryImage(service.category);
  const whatsappPhone = company.phone?.split('/')[0]?.replace(/[^0-9]/g, '') || '263777923262';
  const whatsappText = `Hello ${company.name} team! I would like to order [${service.code}] ${service.name} (${currency}${service.price.toFixed(2)}/${service.unit}).`;

  const bulkTiers = [
    { qty: 10, discount: 0, label: 'Standard Run' },
    { qty: 50, discount: 0, label: 'Team Batch' },
    { qty: 100, discount: 10, label: '10% Institutional Tier' },
    { qty: 500, discount: 15, label: '15% Bulk Contract' },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Services', item: `${siteUrl}/services` },
          {
            '@type': 'ListItem',
            position: 3,
            name: service.name,
            item: `${siteUrl}/services/${encodeURIComponent(service.code)}`,
          },
        ],
      },
      {
        '@type': 'Service',
        name: service.name,
        serviceType: service.category,
        provider: {
          '@type': 'LocalBusiness',
          name: company.name,
          address: {
            '@type': 'PostalAddress',
            streetAddress: company.address,
            addressLocality: 'Mount Darwin',
            addressCountry: 'ZW',
          },
        },
        areaServed: 'Mount Darwin, Mashonaland Central, Zimbabwe',
        description:
          service.notes ||
          `${service.name} commercial production and finishing by ${company.name}.`,
        offers: {
          '@type': 'Offer',
          price: service.price.toFixed(2),
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          url: `${siteUrl}/services/${encodeURIComponent(service.code)}`,
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `How quickly can ${service.name} be completed in Mount Darwin?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Walk-in and standard quantities are typically processed same-day or within 24–48 hours at Stand 448, Chiramba Complex.',
            },
          },
          {
            '@type': 'Question',
            name: 'Do schools and NGOs receive official quotations for SDC approval?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. Use our online cotation builder to generate an official reference quote immediately, with bulk discounts available on 100+ unit orders.',
            },
          },
        ],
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="bg-white border-b border-slate-200 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Link href="/" className="hover:text-slate-900">
                Home
              </Link>
              <span>/</span>
              <Link href="/services" className="hover:text-slate-900">
                Services
              </Link>
              <span>/</span>
              <Link
                href={`/services?category=${encodeURIComponent(service.category)}`}
                className="hover:text-slate-900"
              >
                {service.category}
              </Link>
              <span>/</span>
              <span className="font-mono font-semibold text-slate-900">{service.code}</span>
            </div>

            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Directory</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left Details & Specifications */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                  {service.category} · Code {service.code}
                </p>
                <h1 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
                  {service.name}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {service.notes ||
                    `Commercial-grade ${service.name} produced in-house at our Mount Darwin workshop using calibrated industrial equipment and quality-checked materials.`}
                </p>
              </div>

              {/* Rate Banner */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Live Database Unit Price
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="text-3xl font-bold text-slate-950 tabular-nums">
                      {currency}{service.price.toFixed(2)}
                    </span>
                    <span className="text-sm text-slate-600">per {service.unit}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={`/quote?service=${encodeURIComponent(service.code)}&qty=50`}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Build Formal Cotation</span>
                  </Link>

                  <a
                    href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappText)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl transition flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Order on WhatsApp</span>
                  </a>
                </div>
              </div>

              {/* Volume Estimate Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Volume Estimates &amp; Institutional Guidance
                  </h2>
                  <span className="text-[11px] text-slate-500">Unit: {service.unit}</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {bulkTiers.map((tier) => {
                    const gross = service.price * tier.qty;
                    const net = gross * (1 - tier.discount / 100);
                    return (
                      <div
                        key={tier.qty}
                        className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-900 tabular-nums">
                            {tier.qty} {service.unit}s
                          </span>
                          <span className="text-slate-500 ml-2">{tier.label}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-bold text-slate-950 tabular-nums">
                            {currency}{net.toFixed(2)}
                          </span>
                          <Link
                            href={`/quote?service=${encodeURIComponent(service.code)}&qty=${tier.qty}${
                              tier.discount >= 15
                                ? '&promo=SCHOOLS15'
                                : tier.discount >= 10
                                ? '&promo=CORP10'
                                : ''
                            }`}
                            className="text-emerald-700 hover:underline font-semibold whitespace-nowrap"
                          >
                            Quote &rarr;
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Production Guarantees */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  <p className="font-bold text-slate-900">24–48h Turnaround</p>
                  <p className="text-slate-500">Same-day options for urgent walk-in jobs.</p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <p className="font-bold text-slate-900">Procurement Ready</p>
                  <p className="text-slate-500">Official cotations &amp; itemized receipts.</p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <p className="font-bold text-slate-900">Chiramba Complex</p>
                  <p className="text-slate-500">Direct collection in Mount Darwin.</p>
                </div>
              </div>
            </div>

            {/* Right Photo & Checklist */}
            <div className="lg:col-span-5 space-y-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <img
                  src={heroImage.src}
                  alt={heroImage.alt}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover block"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3 text-xs">
                <h3 className="font-bold text-slate-900 text-sm">
                  Included with Every {company.name} Order
                </h3>
                <ul className="space-y-2 text-slate-600">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Pre-press file check for crisp resolution &amp; margins</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>USD Cash, EcoCash, and Local Cash payment support</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Instant WhatsApp proof confirmation before bulk run</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Services */}
      {relatedServices.length > 0 && (
        <section className="py-12 bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-950">
                  Related in {service.category}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Other active production rates from the same workshop department.
                </p>
              </div>
              <Link
                href={`/services?category=${encodeURIComponent(service.category)}`}
                className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1 whitespace-nowrap"
              >
                <span>View Category</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {relatedServices.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/services/${encodeURIComponent(rel.code)}`}
                  className="bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] text-slate-500 block">
                      {rel.code}
                    </span>
                    <span className="font-bold text-sm text-slate-900 truncate block">
                      {rel.name}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-emerald-700 tabular-nums shrink-0">
                    {currency}{rel.price.toFixed(2)}/{rel.unit}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </PublicPageChrome>
  );
}
