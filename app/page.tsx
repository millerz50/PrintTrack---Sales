import { getPublicShowcaseStateAction } from '@/app/actions/appData';
import { resolveReferralSlugAction } from '@/app/actions/referrals';
import { getSession } from '@/lib/auth';
import { getSiteUrl } from '@/lib/siteUrl';
import { AppShell } from '@/app/AppShell';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ ref?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const [showcaseState, session, resolvedRef] = await Promise.all([
    getPublicShowcaseStateAction(),
    getSession(),
    resolvedParams?.ref ? resolveReferralSlugAction(resolvedParams.ref) : Promise.resolve(null),
  ]);

  const siteUrl = getSiteUrl();
  const homeStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: showcaseState.company.name,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${siteUrl}/services?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How fast do you deliver bulk school printing and DTF uniforms?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Standard walk-in printing, lamination, and spiral binding are completed same-day. Institutional runs and multi-size DTF t-shirt batches ship within 24 to 48 hours.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can schools and NGOs get official pro-forma quotations for procurement approval?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. Submit itemized specifications via our online quote builder to receive an instant reference number for SDC and procurement approval.',
            },
          },
          {
            '@type': 'Question',
            name: 'What payment methods are accepted at Magen Integrated Business Solutions?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'We accept USD Cash, EcoCash transfers, and Local Cash at Stand 448, Chiramba Complex in Mount Darwin.',
            },
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeStructuredData) }}
      />
      <AppShell
        company={showcaseState.company}
        services={showcaseState.services}
        currentStaffUser={session?.user ?? null}
        initialReferrer={resolvedRef?.displayName || ''}
      />
    </>
  );
}
