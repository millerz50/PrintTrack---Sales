import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPublicShowcaseStateAction } from '@/app/actions/appData';
import { resolveReferralSlugAction } from '@/app/actions/referrals';
import { getSession } from '@/lib/auth';
import { getSiteUrl } from '@/lib/siteUrl';
import { PublicPageChrome } from '@/components/showcase/PublicPageChrome';
import { PublicQuoteBuilder } from '@/components/showcase/PublicQuoteBuilder';

export const dynamic = 'force-dynamic';

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: 'Online Print & Media Cotation Builder',
  description:
    'Build an instant official pro-forma quotation for commercial printing, school syllabus binding, and DTF apparel from Magen Integrated Business Solutions in Mount Darwin.',
  alternates: {
    canonical: '/quote',
  },
  openGraph: {
    title: 'Online Print & Media Cotation Builder | MIBS Mount Darwin',
    description:
      'Generate an official multi-item commercial print quotation with live SQLite catalog pricing.',
    url: `${siteUrl}/quote`,
    images: [{ url: '/IMG-20260907-WA0015.jpg', width: 1080, height: 1080 }],
  },
};

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; qty?: string; ref?: string }>;
}) {
  const [{ service, qty, ref }, showcaseState, session] = await Promise.all([
    searchParams,
    getPublicShowcaseStateAction(),
    getSession(),
  ]);

  const resolvedRef = ref ? await resolveReferralSlugAction(ref) : null;

  const parsedQty = qty ? Math.max(1, parseInt(qty, 10) || 10) : 10;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Quote Builder', item: `${siteUrl}/quote` },
    ],
  };

  return (
    <PublicPageChrome
      company={showcaseState.company}
      activePath="/quote"
      activeStaffUser={session?.user ?? null}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="bg-white border-b border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-slate-900">
              Home
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-900">Quote Builder</span>
          </div>

          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
            Server-Verified Pricing &amp; Procurement Desk
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
            Build Your Official Print &amp; Media Cotation
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Combine multiple print services, specify quantities, and submit directly to our Mount Darwin shop queue.
          </p>
        </div>
      </section>

      <section className="py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <PublicQuoteBuilder
            company={showcaseState.company}
            services={showcaseState.services}
            initialServiceCode={service}
            initialQty={parsedQty}
            initialReferrer={resolvedRef?.displayName || ''}
          />
        </div>
      </section>
    </PublicPageChrome>
  );
}
