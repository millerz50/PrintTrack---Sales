import { getDatabaseStateAction, getPublicShowcaseStateAction } from '@/app/actions/appData';
import { getAuthGateStateAction } from '@/app/actions/auth';
import { getSession } from '@/lib/auth';
import { PosTerminalShell } from '@/components/pos/PosTerminalShell';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Teller POS & Workshop Terminal | Magen Integrated Business Solutions',
  description:
    'Authorized Staff POS Terminal, sales receipts, stock inventory, and daily cost tracking for Mount Darwin workshop.'
};

export default async function PosPage() {
  const [session, showcaseState, gateState] = await Promise.all([
    getSession(),
    getPublicShowcaseStateAction(),
    getAuthGateStateAction()
  ]);

  const initialData = session ? await getDatabaseStateAction() : null;

  return (
    <PosTerminalShell
      initialData={initialData || undefined}
      initialSessionUser={session?.user ?? null}
      initialGateState={gateState}
      initialCompany={showcaseState.company}
    />
  );
}
