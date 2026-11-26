import type { Metadata } from 'next';
import PaymentsFlowMock from '@/components/hero/PaymentsFlowMock';

// The Payments Powerup flow on the phone mock, driven by one progress number sent by message
// (see PaymentsFlowMock). ?p= pins a progress for checking a moment alone; ?theme=light draws the app's light mode.
export const metadata: Metadata = { robots: { index: false }, other: { 'darkreader-lock': 'true' } };

export default async function PaymentsFlow({ searchParams }: { searchParams: Promise<{ p?: string; theme?: string }> }) {
  const { p, theme } = await searchParams;
  const light = theme === 'light';
  const pinned = Number(p);
  return (
    <main className="@container fixed inset-0 overflow-hidden" style={{ backgroundColor: light ? '#F6F8FB' : '#10131c' }}>
      <PaymentsFlowMock initialProgress={p !== undefined && Number.isFinite(pinned) ? pinned : -1} theme={light ? 'light' : 'dark'} />
    </main>
  );
}
