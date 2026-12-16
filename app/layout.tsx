import React from 'react';
import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from 'next/font/google';
import { getSiteUrl } from '@/lib/siteUrl';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
});

const siteUrl = getSiteUrl();

export const viewport: Viewport = {
  themeColor: '#0A2240',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Magen POS',
  },

  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },

  title: {
    default: 'PrintTrack - Sales & Inventory Tracker',
    template: '%s | PrintTrack - Sales & Inventory Tracker',
  },

  description:
    'Commercial print & media services showcase, client cotation request builder, and teller POS terminal for Magen Integrated Business Solutions (MIBS) in Mount Darwin with live SQLite database persistence.',

  keywords: [
    'Magen Integrated Business Solutions',
    'MIBS',
    'MIBS Mount Darwin',
    'printing services Mount Darwin',
    'commercial printing Mount Darwin',
    'DTF t-shirt printing Zimbabwe',
    'school curriculum printing Zimbabwe',
    'environmental consultancy Mount Darwin',
    'digital media Mount Darwin',
    'branding services Mount Darwin',
    'business printing Mount Darwin',
    'flyer printing Mount Darwin',
    'Chiramba Complex Mount Darwin',
  ],

  authors: [
    {
      name: 'Magen Integrated Business Solutions (MIBS)',
    },
  ],

  creator: 'Magen Integrated Business Solutions (MIBS)',
  publisher: 'Magen Integrated Business Solutions (MIBS)',

  applicationName: 'Magen Integrated Business Solutions (MIBS)',

  category: 'Business Services',

  alternates: {
    canonical: '/',
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },

  openGraph: {
    type: 'website',
    locale: 'en_ZW',
    url: siteUrl,
    siteName: 'PrintTrack - Sales & Inventory Tracker',
    title: 'PrintTrack - Sales & Inventory Tracker',
    description:
      'Commercial print & media services showcase, client cotation request builder, and teller POS terminal for Magen Integrated Business Solutions (MIBS) in Mount Darwin with live SQLite database persistence.',
    images: [
      {
        url: '/images/hero-print-studio.jpg',
        width: 1200,
        height: 750,
        alt: 'Magen Integrated Business Solutions commercial print workshop in Mount Darwin',
      },
    ],
  },

  twitter: {
    card: 'summary_large_image',
    title: 'PrintTrack - Sales & Inventory Tracker',
    description:
      'Commercial print & media services showcase, client cotation request builder, and teller POS terminal for Magen Integrated Business Solutions (MIBS) in Mount Darwin with live SQLite database persistence.',
    images: ['/images/hero-print-studio.jpg'],
  },

  other: {
    'geo.region': 'ZW-MW',
    'geo.placename': 'Mount Darwin',
    'business:contact_data:locality': 'Mount Darwin',
    'business:contact_data:country_name': 'Zimbabwe',
    'business:contact_data:street_address': 'Chiramba Complex',
    'business:contact_data:email': 'magenmediahub@gmail.com',
    'business:contact_data:phone_number': '+263777923262',
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',

  '@id': `${siteUrl}/#business`,

  name: 'Magen Integrated Business Solutions (MIBS)',

  alternateName: [
    'Magen Media Hub',
    'Magen Integrated Services Mount Darwin',
  ],

  description:
    'Magen Integrated Business Solutions (MIBS) provides commercial printing, DTF apparel, graphic design, book binding, and environmental consultancy printing in Mount Darwin, Zimbabwe.',

  url: siteUrl,
  image: `${siteUrl}/images/hero-print-studio.jpg`,

  email: 'magenmediahub@gmail.com',

  telephone: '+263777923262',

  priceRange: '$',

  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Stand 448, Chiramba Complex',
    addressLocality: 'Mount Darwin',
    addressRegion: 'Mashonaland Central',
    addressCountry: 'ZW',
  },

  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '07:30',
      closes: '17:30',
    },
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Saturday'],
      opens: '08:00',
      closes: '14:00',
    },
  ],

  areaServed: [
    {
      '@type': 'City',
      name: 'Mount Darwin',
    },
    {
      '@type': 'Country',
      name: 'Zimbabwe',
    },
  ],

  knowsAbout: [
    'Commercial Printing',
    'DTF T-Shirt Printing',
    'School Curriculum Binding',
    'Graphic Design',
    'Digital Media',
    'Branding',
    'Business Cards',
    'Flyers',
    'Posters',
    'Environmental Consultancy Documentation',
  ],

  sameAs: [],

  potentialAction: {
    '@type': 'ContactAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: 'https://wa.me/263777923262',
      actionPlatform: [
        'https://schema.org/DesktopWebPlatform',
        'https://schema.org/MobileWebPlatform',
      ],
    },
    name: 'Contact Magen Integrated Business Solutions on WhatsApp',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-ZW"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased bg-[#F8FAFC] text-[#0F172A] dark:bg-slate-950 dark:text-slate-100 min-h-screen">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData),
          }}
        />
        {children}
      </body>
    </html>
  );
}
