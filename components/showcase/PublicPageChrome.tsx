import React from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, Lock } from 'lucide-react';
import { CompanyInfo } from '@/services/storage';
import { User } from '@/types';
import { MagenLogo } from '@/components/MagenLogo';

interface PublicPageChromeProps {
  company: CompanyInfo;
  activePath: '/' | '/services' | '/quote';
  activeStaffUser?: User | null;
  children: React.ReactNode;
}

export function PublicPageChrome({
  company,
  activePath,
  activeStaffUser = null,
  children,
}: PublicPageChromeProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col selection:bg-emerald-600 selection:text-white">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center shrink-0">
            <MagenLogo variant="full" size="sm" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-600">
            <Link
              href="/"
              className={`transition-colors whitespace-nowrap ${
                activePath === '/' ? 'text-slate-950 font-bold' : 'hover:text-slate-950'
              }`}
            >
              Overview
            </Link>
            <Link
              href="/services"
              className={`transition-colors whitespace-nowrap ${
                activePath === '/services' ? 'text-slate-950 font-bold' : 'hover:text-slate-950'
              }`}
            >
              Services Directory
            </Link>
            <Link
              href="/quote"
              className={`transition-colors whitespace-nowrap ${
                activePath === '/quote' ? 'text-slate-950 font-bold' : 'hover:text-slate-950'
              }`}
            >
              Quote Builder
            </Link>
            <Link href="/#location" className="hover:text-slate-950 transition-colors whitespace-nowrap">
              Mount Darwin Hub
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/quote"
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl transition flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Request Quote</span>
            </Link>

            <Link
              href="/pos"
              className="px-3.5 py-2 bg-[#0A2240] hover:bg-slate-900 text-white font-semibold text-xs rounded-xl transition flex items-center gap-1.5 whitespace-nowrap"
            >
              {activeStaffUser ? (
                <>
                  <span>Open POS</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Staff Portal</span>
                </>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-950 text-slate-400 text-xs py-8 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MagenLogo variant="compact" size="xs" lightText />
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              &copy; {new Date().getFullYear()} {company.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <span>·</span>
            <Link href="/services" className="hover:text-white transition-colors">
              All Services
            </Link>
            <span>·</span>
            <Link href="/quote" className="hover:text-white transition-colors">
              Online Cotation
            </Link>
            <span>·</span>
            <span>Mount Darwin Commercial Centre</span>
            <span>·</span>
            <Link href="/pos" className="text-slate-300 hover:text-white transition-colors">
              Staff POS
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
