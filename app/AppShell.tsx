'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ServiceItem, User } from '@/types';
import { CompanyInfo, storage } from '@/services/storage';
import { PublicShowcaseWebsite } from '@/components/showcase/PublicShowcaseWebsite';

interface AppShellProps {
  company: CompanyInfo;
  services: ServiceItem[];
  currentStaffUser?: User | null;
}

export function AppShell({
  company,
  services,
  currentStaffUser = null
}: AppShellProps) {
  const router = useRouter();

  useEffect(() => {
    storage.hydrateFromDatabase({ company, services });
  }, [company, services]);

  const handleStaffLoginSuccess = () => {
    router.push('/pos');
    router.refresh();
  };

  const handleEnterPosDirectly = () => {
    router.push('/pos');
  };

  return (
    <PublicShowcaseWebsite
      company={company}
      services={services}
      activeStaffUser={currentStaffUser}
      onStaffLoginSuccess={handleStaffLoginSuccess}
      onEnterPosDirectly={currentStaffUser ? handleEnterPosDirectly : undefined}
    />
  );
}
