'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { u } from './phone-scale';
import { BottomFade, CapsLabel, COLORS, IconBubble, ScreenGround, TOKENS, UnderlineTab, WalletHeader, cardStyle, changeColor, tabular } from './mock-kit';
import {
  CatalogRow,
  ClockBold,
  ROW_TOP,
  SheetHandle,
  SheetTitle,
  applyLightPalette,
  clamp,
  current,
  ink,
  isLight,
  paymentsFlowState,
  pressOf,
  pressed,
  settle,
  sheetAt,
  sheetStyle,
  sink,
  span,
} from './PaymentsFlowMock';
import { ArrowDownLeftIcon, ArrowUpRightIcon, ArrowsLeftRightIcon, EyeIcon, FadersIcon, PlusIcon, QrCodeIcon } from './wallet-icons';

/**
 * Reordering Home's tabs, on the same Home and with the same logic as the other flows: the whole screen is a
 * function of one progress number.
 *
 * Mirrors salmon-wallet-frontend: HomeTabOrderSheet (the sheet, its rows, the drag), PortfolioSubTabs and
 * UnderlineTabs (the row and how it re-flows), BottomSheetContainer and usePressMotion. Two Powerups are
 * installed, so the row reads Assets, NFTs, Swap, Payments; Payments is dragged to the top.
 *
 * A setup with `add` starts one step earlier, on a Home with no Powerups: progress 0..1 is the catalogue turning
 * that Powerup on (the Payments flow's own stretches), and 1..2 is the arranging, on the three tabs that result.
 */

/** The message that carries the progress, 0..1 (a negative value is the plain Home). */
export const ARRANGE_PROGRESS_MESSAGE = 'salmon-arrange-progress';

/** The tabs on Home, the row that is dragged and where it lands; `add` is the Powerup the catalogue turns on first. */
export interface ArrangeSetup {
  tabs: readonly string[];
  from: number;
  to: number;
  add?: 'Swap' | 'Payments';
}
const DEFAULT: ArrangeSetup = { tabs: ['Assets', 'NFTs', 'Swap', 'Payments'], from: 3, to: 0 };
export const BUILD_SETUPS: Record<string, ArrangeSetup> = {
  swap: { tabs: ['Assets', 'NFTs', 'Swap'], from: 2, to: 0, add: 'Swap' },
  payments: { tabs: ['Assets', 'NFTs', 'Payments'], from: 2, to: 1, add: 'Payments' },
};
const orderAfter = ({ tabs, from, to }: ArrangeSetup) => {
  const order = tabs.map((_, i) => i);
  order.splice(to, 0, order.splice(from, 1)[0]);
  return order;
};
/** A row is 74 pt (a 44 pt grip inside 14 of padding and a 1 pt edge); 20 between rows. */
const ROW = 74;
const STRIDE = ROW + 20;
/** Of the drag's stretch, the share the finger spends travelling; it then holds the row before letting go. */
const TRAVEL = 800 / 1100;
/** `drift`, the time a row takes to make room, as a share of that stretch. */
const DRIFT = 280 / 1100;

/**
 * One animation per stretch of the progress. Real lengths, in ms:
 *
 * 0.00–0.04  180  the arrange control is pressed
 * 0.04–0.14  500  the Arrange tabs sheet rises
 * 0.20            the grip of Payments is touched: the row lifts at once
 * 0.22–0.44 1100  the finger carries it to the top in 800 and holds; each row it crosses makes room (280)
 * 0.44            it is let go: the order is applied in one frame
 * 0.44–0.50  280  behind the sheet, Home's tabs slide to their new places and the underline follows Assets
 * 0.60–0.66  180  the backdrop is tapped: the sheet ebbs
 */
export interface ArrangeFlowState {
  press: number;
  sheet: number;
  lifted: boolean;
  /** How far the dragged row has travelled, in rows (negative is up). */
  drag: number;
  /** For each row above the dragged one, how far it has moved down to make room, 0..1. */
  room: number[];
  /** Home's row: 0 in the old order, 1 in the new one. */
  reflow: number;
  /** The catalogue step of a setup with `add`: the button, the sheet, the switch and the tab that arrives. */
  install?: { fabPress: number; fabLeap: number; catalog: number; on: boolean; added: number };
}

export function arrangeFlowState(p: number, setup: ArrangeSetup = DEFAULT): ArrangeFlowState {
  const { tabs, from: FROM, to: TO } = setup;
  const d = span(p, 0.22, 0.44);
  const hand = (x: number) => (1 - Math.cos(Math.PI * clamp(x))) / 2;
  const distance = FROM - TO;
  const dropped = p >= 0.44;
  // The finger crosses the middle of each row above it; from that moment the row drifts down.
  const room = tabs.map((_, i) => {
    if (i >= FROM || i < TO) return 0;
    if (dropped) return 1;
    const crossedAt = (Math.acos(1 - (2 * (FROM - i - 0.5)) / distance) / Math.PI) * TRAVEL;
    return current(clamp((d - crossedAt) / DRIFT));
  });
  return {
    press: pressOf(p, 0, 0.04),
    sheet: current(span(p, 0.04, 0.14)) - sink(span(p, 0.6, 0.66)),
    lifted: p >= 0.2 && !dropped,
    drag: dropped ? -distance : -distance * hand(d / TRAVEL),
    room,
    reflow: current(span(p, 0.44, 0.5)),
  };
}

/** A setup with `add`: the catalogue first (0..1), then the arranging (1..2). */
export function buildFlowState(q: number, setup: ArrangeSetup): ArrangeFlowState {
  const { fabPress, fabLeap, catalog, on, added } = paymentsFlowState(Math.min(q, 0.36));
  return { ...arrangeFlowState(q - 1, setup), install: { fabPress, fabLeap, catalog, on, added } };
}

const grip = (size: string, color: string) => (
  <svg style={{ width: size, height: size }} viewBox="0 0 256 256" aria-hidden="true">
    {[92, 164].flatMap((x) => [60, 128, 196].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={12} fill={color} />))}
  </svg>
);
const minus = (size: string, color: string) => (
  <svg style={{ width: size, height: size }} viewBox="0 0 256 256" aria-hidden="true">
    <line x1="40" y1="128" x2="216" y2="128" stroke={color} strokeWidth={16} strokeLinecap="round" />
  </svg>
);

/** UnderlineTabs with a changed order: each tab slides to its new place (drift, on current), the bar with Assets. */
function SubTabs({ reflow, setup, added }: { reflow: number; setup: ArrangeSetup; added: number }) {
  const row = useRef<HTMLDivElement>(null);
  const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => {
    const host = row.current;
    if (!host) return;
    const box = host.getBoundingClientRect().width || 1;
    const next = [...host.querySelectorAll<HTMLElement>('[data-tab]')].map((el) => Math.round((el.getBoundingClientRect().width / box) * 10000) / 100);
    if (JSON.stringify(next) !== JSON.stringify(widths)) setWidths(next);
  });
  const gap = (20 / 440) * 100 * (440 / (440 - 24 - 36 - 12)); // 20 pt, as a share of this row's own width
  const place = (order: number[]) => {
    const x: number[] = [];
    let at = 0;
    order.forEach((tab) => {
      x[tab] = at;
      at += (widths[tab] ?? 0) + gap;
    });
    return x;
  };
  const before = place(setup.tabs.map((_, i) => i));
  const after = place(orderAfter(setup));
  const xOf = (tab: number) => before[tab] + (after[tab] - before[tab]) * reflow;
  return (
    <div ref={row} className="relative flex-1" style={{ height: u(26.4) }}>
      {setup.tabs.map((label, tab) => (
        <span
          key={label}
          data-tab
          className="absolute top-0 whitespace-nowrap"
          style={{
            left: `${xOf(tab)}%`,
            fontSize: u(16),
            lineHeight: 1.4,
            fontWeight: tab === 0 ? 700 : 600,
            color: tab === 0 ? COLORS.textPrimary : COLORS.textSecondary,
            visibility: widths.length ? 'visible' : 'hidden',
            // A new tab floats in: 8 pt up and from 0.95 on settle, its opacity on sink.
            ...(label === setup.add && added < 1
              ? { opacity: sink(added), transform: `translateY(${u(8 * (1 - settle(added)))}) scale(${0.95 + 0.05 * settle(added)})` }
              : {}),
          }}
        >
          {label}
        </span>
      ))}
      <span className="absolute bottom-0" style={{ left: `${xOf(0)}%`, width: `${widths[0] ?? 0}%`, height: u(2), borderRadius: u(4), backgroundColor: COLORS.accentFill }} />
    </div>
  );
}

export function ArrangeHomeMock({ state, setup = DEFAULT }: { state: ArrangeFlowState; setup?: ArrangeSetup }) {
  const { press, sheet, lifted, drag, room, reflow } = state;
  const install = state.install ?? { fabPress: 0, fabLeap: 0, catalog: 0, on: true, added: 1 };
  const light = isLight();

  return (
    <div aria-hidden="true" className="wallet-mock absolute inset-0 overflow-hidden">
      <ScreenGround />

      <div className="relative z-10 flex flex-col">
        <WalletHeader />

        {/* The same Home as PaymentsHomeMock: the balance, the row, the holdings. */}
        <div style={{ paddingInline: u(12), paddingTop: u(20), paddingBottom: u(20) }}>
          <div className="flex flex-col" style={{ gap: u(4), paddingBottom: u(20) }}>
            <div className="flex items-start" style={{ gap: u(20) }}>
              <UnderlineTab label="Solana" active underline={COLORS.chainSolana} />
              <UnderlineTab label="Bitcoin" active={false} />
            </div>
            <div className="flex items-center" style={{ gap: u(4) }}>
              <p className="whitespace-nowrap font-bold" style={{ ...tabular, fontSize: u(48), lineHeight: 1.25, letterSpacing: u(-0.25), color: COLORS.textPrimary }}>
                $2,011.54
              </p>
              <IconBubble size={24} tone="ghost">
                <EyeIcon size={u(15)} color={COLORS.textSecondary} />
              </IconBubble>
            </div>
            <div className="flex items-center" style={{ gap: u(12) }}>
              <span className="whitespace-nowrap font-bold" style={{ ...tabular, fontSize: u(16), color: COLORS.changePositive }}>
                +$32.66 · +1.65%
              </span>
              <div className="ml-auto flex shrink-0 items-center" style={{ gap: u(8) }}>
                <IconBubble size={36} tone="outline">
                  <ClockBold size={u(16)} color={COLORS.textPrimary} />
                </IconBubble>
                <IconBubble size={36} tone="accent">
                  <ArrowUpRightIcon size={u(16)} color={COLORS.accentOnFill} bold />
                </IconBubble>
                <IconBubble size={36} tone="outline">
                  <ArrowDownLeftIcon size={u(16)} color={COLORS.textPrimary} />
                </IconBubble>
              </div>
            </div>
          </div>

          {/* PortfolioSubTabs: the tabs, and the arrange control pinned at the right */}
          <div className="flex items-center" style={{ gap: u(12) }}>
            <SubTabs reflow={reflow} setup={setup} added={install.added} />
            <span style={pressed(press)}>
              <IconBubble size={36} tone="outline">
                <FadersIcon size={u(18)} color={COLORS.textSecondary} />
              </IconBubble>
            </span>
          </div>
        </div>

        <div className="flex flex-col" style={{ paddingInline: u(12), gap: u(12) }}>
          {TOKENS.map((token) => (
            <div key={token.symbol} className="flex items-center" style={{ ...cardStyle, gap: u(12) }}>
              <Image src={token.logo} alt="" width={88} height={88} className="shrink-0 object-cover" style={{ width: u(44), height: u(44), borderRadius: u(22) }} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold" style={{ fontSize: u(18), lineHeight: 1.4, color: COLORS.textPrimary }}>
                  {token.name}
                </p>
                <p className="truncate font-medium" style={{ ...tabular, fontSize: u(12), lineHeight: 1.4, color: COLORS.textSecondary }}>
                  {token.symbol} · {token.price} ·{' '}
                  <span className="font-semibold" style={{ color: changeColor(token.direction) }}>
                    {token.change}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end" style={{ gap: u(2) }}>
                <span className="whitespace-nowrap font-bold" style={{ ...tabular, fontSize: u(16), lineHeight: 1.4, color: COLORS.textPrimary }}>
                  {token.amount}
                </span>
                <span className="whitespace-nowrap font-medium" style={{ ...tabular, fontSize: u(12), lineHeight: 1.4, color: COLORS.textSecondary }}>
                  {token.usdValue}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {light ? (
        <div className="absolute inset-x-0 bottom-0 z-20" style={{ height: u(180), background: 'linear-gradient(to bottom, rgba(237, 241, 247, 0), #EDF1F7)' }} />
      ) : (
        <BottomFade />
      )}

      {/* PowerupsFab: it leaps when tapped — 6 pt up, tilted 14° — and lands. */}
      <span
        className="absolute z-20"
        style={{
          right: u(12),
          bottom: u(54),
          borderRadius: '9999px',
          boxShadow: light ? '0 0 12px rgba(22, 28, 45, 0.24)' : '0 0 12px rgba(0, 0, 0, 0.64)',
          transform: `translateY(${u(-6 * install.fabLeap)}) rotate(${-14 * install.fabLeap}deg)`,
        }}
      >
        <span className="block" style={pressed(install.fabPress)}>
          <IconBubble size={48} tone="accent">
            <PlusIcon size={u(24)} color={COLORS.accentOnFill} />
          </IconBubble>
        </span>
      </span>

      <div className="absolute inset-0 z-30" style={{ backgroundColor: COLORS.backdrop, opacity: Math.max(sheet, install.catalog) }} />

      {/* PowerupsCatalog — it stands exactly on the sub-tabs row */}
      {setup.add && (
        <div className="absolute inset-x-0 bottom-0 z-40 flex flex-col" style={{ ...sheetStyle(), top: u(ROW_TOP), transform: sheetAt(install.catalog) }}>
          <SheetHandle />
          <div className="flex flex-col text-center" style={{ gap: u(4), paddingInline: u(12) }}>
            <SheetTitle>Powerups</SheetTitle>
            <p className="font-medium" style={{ fontSize: u(16), lineHeight: 1.4, color: COLORS.textSecondary }}>
              Add-ons that give your wallet new abilities.
            </p>
          </div>
          <div className="flex flex-col" style={{ gap: u(20), paddingInline: u(12), paddingTop: u(12) }}>
            <CapsLabel>Core</CapsLabel>
            <CatalogRow icon={<ArrowsLeftRightIcon size={u(20)} color={ink()} bold />} title="Swap" subtitle="Exchange one token for another" on={setup.add === 'Swap' && install.on} />
            <CatalogRow icon={<QrCodeIcon size={u(20)} color={ink()} bold />} title="Payments" subtitle="Ask for USDC with a QR code" on={setup.add === 'Payments' && install.on} />
            <CapsLabel>Community</CapsLabel>
            <div style={{ paddingBlock: u(20) }}>
              <div className="text-center" style={{ ...cardStyle, padding: u(24) }}>
                <p className="font-bold" style={{ fontSize: u(18), lineHeight: 1.4, color: COLORS.textPrimary }}>
                  Nothing here yet
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HomeTabOrderSheet — it hugs its content; nothing to confirm, every drop is applied */}
      <div className="absolute inset-x-0 bottom-0 z-40 flex flex-col" style={{ ...sheetStyle(), transform: sheetAt(sheet) }}>
        <SheetHandle />
        <div className="flex flex-col text-center" style={{ gap: u(4), paddingInline: u(12) }}>
          <SheetTitle>Arrange tabs</SheetTitle>
          <p className="font-medium" style={{ fontSize: u(16), lineHeight: 1.4, color: COLORS.textSecondary }}>
            Drag to change the order.
          </p>
        </div>
        <div className="flex flex-col" style={{ paddingInline: u(12), paddingTop: u(12), paddingBottom: u(64), gap: u(20) }}>
          {setup.tabs.map((label, i) => {
            const dragged = i === setup.from;
            const shift = dragged ? drag : room[i];
            return (
              <div
                key={label}
                className="relative flex items-center"
                style={{
                  ...cardStyle,
                  padding: u(14),
                  gap: u(12),
                  transform: `translateY(${u(STRIDE * shift)})`,
                  zIndex: dragged ? 1 : 0,
                  // The lift: the row leaves the membrane for the opaque raised surface and casts the card shadow.
                  ...(dragged && lifted
                    ? { backgroundColor: light ? '#FFFFFF' : '#161C2D', boxShadow: light ? '0 12px 8px rgba(22, 28, 45, 0.18)' : '0 12px 8px rgba(0, 0, 0, 0.8)' }
                    : {}),
                }}
              >
                <p className="min-w-0 flex-1 truncate font-bold" style={{ fontSize: u(16), lineHeight: 1.4, color: COLORS.textPrimary }}>
                  {label}
                </p>
                {(label === 'Swap' || label === 'Payments') && <span style={{ padding: u(12) }}>{minus(u(20), COLORS.textTertiary)}</span>}
                <span style={{ padding: u(12) }}>{grip(u(20), COLORS.textTertiary)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function ArrangeFlowMock({
  initialProgress = -1,
  theme = 'dark',
  build,
}: {
  initialProgress?: number;
  theme?: 'dark' | 'light';
  /** A key of BUILD_SETUPS; the page passes the name, because the setups live on the client. */
  build?: string;
}) {
  const setup = (build && BUILD_SETUPS[build]) || DEFAULT;
  const [progress, setProgress] = useState(initialProgress);
  // The light palette is applied in the browser, before the first drawing; the server draws nothing for it.
  const [ready, setReady] = useState(theme === 'dark');
  useEffect(() => {
    if (theme === 'light') {
      applyLightPalette();
      setReady(true);
    }
  }, [theme]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: unknown; progress?: unknown };
      if (data?.type !== ARRANGE_PROGRESS_MESSAGE || !Number.isFinite(data.progress)) return;
      setProgress(data.progress as number);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return ready ? <ArrangeHomeMock state={setup.add ? buildFlowState(progress, setup) : arrangeFlowState(progress, setup)} setup={setup} /> : null;
}
