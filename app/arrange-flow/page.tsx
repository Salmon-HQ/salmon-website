import type { Metadata } from 'next';
import ArrangeFlowMock from '@/components/hero/ArrangeFlowMock';

// Reordering Home's tabs on the phone mock, driven by one progress number sent by message (see
// ArrangeFlowMock). ?p= pins a progress for checking a moment alone; ?theme=light draws the app's light mode;
// ?build=swap or ?build=payments starts on a Home with no Powerups and turns that one on first.
export const metadata: Metadata = { robots: { index: false }, other: { 'darkreader-lock': 'true' } };

export default async function ArrangeFlow({ searchParams }: { searchParams: Promise<{ p?: string; theme?: string; build?: string }> }) {
  const { p, theme, build } = await searchParams;
  const light = theme === 'light';
  const pinned = Number(p);
  return (
    <main className="@container fixed inset-0 overflow-hidden" style={{ backgroundColor: light ? '#F6F8FB' : '#10131c' }}>
      <ArrangeFlowMock initialProgress={p !== undefined && Number.isFinite(pinned) ? pinned : -1} theme={light ? 'light' : 'dark'} build={build} />
    </main>
  );
}
