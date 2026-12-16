'use client';

import React from 'react';
import { CompanyInfo } from '../services/storage';
import { AppMode } from '../types';
import { MagenLogo } from './MagenLogo';

interface HeaderBrandProps {
  company: CompanyInfo;
  appMode: AppMode;
}

export function HeaderBrand({
  company,
  appMode,
}: HeaderBrandProps) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-slate-200 dark:ring-slate-700">
        <MagenLogo
          variant="monogram"
          size="sm"
          className="h-9 w-9"
        />
      </div>

      <div className="min-w-0">
        <h1 className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
          {company.name}
        </h1>
        <p className="hidden truncate text-[11px] text-slate-500 dark:text-slate-400 sm:block">
          {appMode === 'pos' ? 'POS Terminal' : 'Marketing Studio'} &middot; {company.tagline}
        </p>
      </div>
    </div>
  );
}
