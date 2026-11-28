'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BrandQr } from './AppScreenMocks';
import { u } from './phone-scale';
import {
  BottomFade,
  BUBBLE_TONES,
  CapsLabel,
  COLORS,
  DEEP_FIELD,
  IconBubble,
  KeyValueRow,
  MOTION,
  PrimaryButton,
  ScreenGround,
  SecondaryButton,
  TOKENS,
  UnderlineTab,
  WalletHeader,
  cardStyle,
  changeColor,
  tabular,
  transition,
} from './mock-kit';
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ArrowsLeftRightIcon,
  EyeIcon,
  FadersIcon,
  PlusIcon,
  QrCodeIcon,
} from './wallet-icons';

/**
 * The Payments Powerup, from turning it on to a paid request, on the same Home as HomeScreenMock and with the
 * same logic: the whole screen is a function of one progress number, so any moment can be drawn exactly.
 *
 * Mirrors salmon-wallet-frontend: the Home in apps/mobile/app/(app)/(tabs)/index.tsx, PaymentsScreen and its
 * sheets in apps/mobile/src/components/PaymentsScreen, BottomSheetContainer, UnderlineTabs, PowerupsFab and
 * usePressMotion, with the texts of packages/shared/src/powerups/payments/locales/en.json.
 *
 * Motion is the app's: every stretch of the progress below is one animation, drawn on the app's own curve
 * (durations.ts). Whoever drives the progress gives each stretch its real length, written beside it.
 */

/** The message that carries the progress, 0..1 (a negative value is the plain Home). */
export const PAYMENTS_PROGRESS_MESSAGE = 'salmon-payments-progress';

/** A CSS cubic-bezier as a function of time 0..1 (Newton's method on x, then y). */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = at(x1, x2, t) - x;
      const slope = 3 * x1 * (1 - t) * (1 - 3 * t) + 3 * x2 * t * (2 - 3 * t) + 3 * t * t;
      if (Math.abs(slope) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - dx / slope));
    }
    return at(y1, y2, t);
  };
}
/** durations.ts — anything entering, something landing, exits. */
export const current = bezier(0.32, 0.72, 0, 1);
export const settle = bezier(0.22, 1, 0.36, 1);
export const sink = bezier(0.4, 0, 1, 1);

/**
 * The app's light mode: the light side of every `pick({ dark, light })` in semantic.ts that the mock draws.
 * The kit's colours are the dark ones; `applyLightPalette` swaps them in this page's own copy of the kit, in
 * the browser only, so a server that also renders the dark mocks never sees the change.
 */
const LIGHT = {
  depthAbyss: '#EDF1F7',
  waterTop: '#F6F8FB',
  waterBottom: '#EDF1F7',
  cardFill: 'rgba(255, 255, 255, 0.85)',
  hairline: 'rgba(22, 28, 45, 0.08)',
  borderDefault: '#DDE3ED',
  borderRaised: '#6F7B95',
  textPrimary: '#212938',
  textSecondary: '#414B61',
  textTertiary: '#58637B',
  textDisabled: '#8B96AD',
  accentTint: '#FFF1EE',
  changePositive: '#14795C',
  changeNegative: '#A32036',
  surfaceCrest: '#FFFFFF',
  backdrop: 'rgba(22, 28, 45, 0.84)',
  sheetFill: 'rgba(255, 255, 255, 0.95)',
} as const;
let light = false;
export const isLight = () => light;
export function applyLightPalette() {
  light = true;
  Object.assign(COLORS as Record<string, string>, LIGHT);
  (DEEP_FIELD as { stroke: string }).stroke = 'rgba(255, 92, 69, 0.06)';
  Object.assign(BUBBLE_TONES, {
    ink: { background: LIGHT.depthAbyss },
    surface: { background: LIGHT.cardFill, border: LIGHT.hairline },
    accentTint: { background: LIGHT.accentTint },
    outline: { background: 'transparent', border: LIGHT.borderRaised },
  });
  Object.assign(cardStyle, { backgroundColor: LIGHT.cardFill, border: `1px solid ${LIGHT.hairline}` });
}
/** accent.ink — salmon as ink: salmon-500 on the dark ground, salmon-700 on the light one. */
export const ink = () => (light ? '#BF3A28' : COLORS.accentFill);

export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const span = (p: number, from: number, to: number) => clamp((p - from) / (to - from));

/**
 * The flow, one animation per stretch of the progress. Real lengths, in ms:
 *
 * 0.00–0.10  500  + is pressed (in 90, out 90) and leaps (up 180, down 180); the catalogue rises
 * 0.18            the Payments switch turns on (the system's own animation)
 * 0.20–0.26  280  the Payments tab floats in, under the sheet
 * 0.30–0.36  180  the backdrop is tapped: the catalogue ebbs
 * 0.38–0.40   90  the Payments tab is pressed
 * 0.40–0.50 1560  focus mode: underline slides and the list sinks, the balance sinks, the row rises,
 *                 the Payments body floats in — one after the other
 * 0.50–0.52  180  + (ask) is pressed
 * 0.52–0.60  500  the New request sheet rises
 * 0.61–0.62  250  the amount is touched: the number pad rises
 * 0.63, 0.64      "2", "25"; the note stays empty
 * 0.78–0.80  180  Create is pressed
 * 0.80–0.82  180  the New request sheet ebbs, with the keyboard
 * 0.82–0.90  500  the Payment request sheet rises; the backdrop never left
 * 0.95–0.96  500  the request is paid: Status reads Paid and its card lights up, then lets go
 * 0.96–1.00  360  the code and Copy fold away and the facts of the payment take their place
 *
 * The app swaps the paid sheet in one frame. Here the status turns first and the sheet follows, so that a
 * viewer who cannot feel the phone sees the cause before the effect.
 */
export interface PaymentsFlowState {
  fabPress: number;
  fabLeap: number;
  catalog: number;
  on: boolean;
  added: number;
  tabPress: number;
  focus: number;
  askPress: number;
  ask: number;
  keyboard: number;
  amount: string;
  amountFocused: boolean;
  createPress: number;
  request: number;
  paid: boolean;
  /** 1 as the payment lands, fading to 0. */
  paidFlash: number;
  /** 0 while the code shows, 1 once the paid sheet has taken its place. */
  settled: number;
}

export const pressOf = (p: number, from: number, to: number) => {
  const t = span(p, from, to);
  return t < 0.5 ? current(t * 2) : 1 - current(t * 2 - 2 + 1);
};

export function paymentsFlowState(p: number): PaymentsFlowState {
  const leap = span(p, 0, 0.072);
  const askGone = sink(span(p, 0.8, 0.82));
  return {
    fabPress: pressOf(p, 0, 0.036),
    fabLeap: leap < 0.5 ? current(leap * 2) : 1 - sink(leap * 2 - 1),
    catalog: current(span(p, 0, 0.1)) - sink(span(p, 0.3, 0.36)),
    on: p >= 0.18,
    added: span(p, 0.2, 0.26),
    tabPress: p >= 0.38 && p < 0.41 ? 1 : 0,
    focus: span(p, 0.4, 0.5),
    askPress: pressOf(p, 0.5, 0.52),
    ask: current(span(p, 0.52, 0.6)) - askGone,
    keyboard: settle(span(p, 0.61, 0.62)) - askGone,
    amount: p < 0.63 ? '' : p < 0.64 ? '2' : '25',
    amountFocused: p >= 0.61 && p < 0.8,
    createPress: pressOf(p, 0.78, 0.8),
    request: current(span(p, 0.82, 0.9)),
    paid: p >= 0.95,
    paidFlash: p >= 0.95 ? 1 - sink(span(p, 0.95, 0.96)) : 0,
    settled: settle(span(p, 0.96, 1)),
  };
}

/** usePressMotion: scale(0.985) on flick; the bubble's pressed opacity. */
export const pressed = (press: number): CSSProperties => ({ transform: `scale(${1 - 0.015 * press})`, opacity: 1 - 0.2 * press });

/** Where the catalogue stands: on the sub-tabs row. In focus mode that row sits right under the header. */
export const ROW_TOP = 270;
const ROW_TOP_FOCUS = 120;
/** The system number pad on the 440 pt reference phone. */
const PAD_HEIGHT = 302;

export const sheetStyle = (): CSSProperties => ({
  borderTopLeftRadius: u(24),
  borderTopRightRadius: u(24),
  border: `0.75px solid ${COLORS.borderDefault}`,
  borderBottom: 0,
  backgroundColor: COLORS.sheetFill,
  boxShadow: light ? '0 -3px 15px rgba(22, 28, 45, 0.18)' : '0 -3px 15px rgba(0, 0, 0, 0.8)',
});
/** A sheet leaves by its own height (BottomSheetContainer); 3% more keeps its shadow off the screen. */
export const sheetAt = (shown: number) => `translateY(${103 * (1 - shown)}%)`;

export function SheetHandle() {
  return (
    <div className="flex justify-center" style={{ paddingTop: u(12), paddingBottom: u(8) }}>
      <span style={{ width: u(44), height: u(5), borderRadius: '9999px', backgroundColor: COLORS.textTertiary, opacity: 0.4 }} />
    </div>
  );
}

export function SheetTitle({ children }: { children: ReactNode }) {
  return (
    <p className="text-center font-semibold" style={{ fontSize: u(24), lineHeight: 1.25, letterSpacing: u(-0.12), color: COLORS.textPrimary }}>
      {children}
    </p>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col" style={{ gap: u(12) }}>
      <CapsLabel>{label}</CapsLabel>
      {children}
    </div>
  );
}

const stroke = (color: string, weight: number) => ({ stroke: color, strokeWidth: weight, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' });
const glyph = (size: string) => ({ style: { width: size, height: size, flexShrink: 0 }, viewBox: '0 0 256 256', 'aria-hidden': true as const });

/** Phosphor Clock, bold — the action bubbles draw every glyph bold. */
export function ClockBold({ size, color }: { size: string; color: string }) {
  return (
    <svg {...glyph(size)}>
      <g {...stroke(color, 24)}>
        <circle cx="128" cy="128" r="96" />
        <polyline points="128 72 128 128 184 128" />
      </g>
    </svg>
  );
}

/** Phosphor ArrowSquareOut — "off to the web". */
function ArrowSquareOut({ size, color }: { size: string; color: string }) {
  return (
    <svg {...glyph(size)}>
      <g {...stroke(color, 16)}>
        <polyline points="216 100 216 40 156 40" />
        <line x1="144" y1="112" x2="216" y2="40" />
        <path d="M184,144v64a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8h64" />
      </g>
    </svg>
  );
}

/** RN Switch on current iOS: a 63×28 track and a 37×24 capsule thumb. Only the colours are the app's. */
function SystemSwitch({ on }: { on: boolean }) {
  return (
    <span
      className="relative shrink-0"
      style={{
        width: u(63),
        height: u(28),
        borderRadius: '9999px',
        backgroundColor: on ? ink() : COLORS.borderDefault,
        ...transition(['background-color'], 250, MOTION.current),
      }}
    >
      <span
        className="absolute"
        style={{
          top: u(2),
          left: u(2),
          width: u(37),
          height: u(24),
          borderRadius: '9999px',
          backgroundColor: COLORS.textPrimary,
          transform: `translateX(${on ? u(22) : '0'})`,
          ...transition(['transform'], 250, MOTION.settle),
        }}
      />
    </span>
  );
}

export function CatalogRow({ icon, title, subtitle, on }: { icon: ReactNode; title: string; subtitle: string; on: boolean }) {
  return (
    <div className="flex items-center" style={{ ...cardStyle, gap: u(12) }}>
      <IconBubble size={44} tone="accentTint" radius={16}>
        {icon}
      </IconBubble>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold" style={{ fontSize: u(16), lineHeight: 1.4, color: COLORS.textPrimary }}>
          {title}
        </p>
        <p className="truncate font-medium" style={{ fontSize: u(14), lineHeight: 1.4, color: COLORS.textSecondary }}>
          {subtitle}
        </p>
      </div>
      <SystemSwitch on={on} />
    </div>
  );
}

const keys = () => (light ? { ground: 'rgba(206, 210, 217, 0.97)', fill: '#ffffff', ink: '#000000' } : { ground: 'rgba(34, 36, 42, 0.96)', fill: 'rgba(255, 255, 255, 0.28)', ink: '#ffffff' });

function Key({ children, sub }: { children?: ReactNode; sub?: string }) {
  return (
    <span
      className="flex flex-col items-center justify-center"
      style={{ flex: 1, height: '100%', borderRadius: u(9), backgroundColor: keys().fill, color: keys().ink, lineHeight: 1 }}
    >
      {children}
      {sub !== undefined && (
        <span className="font-bold" style={{ fontSize: u(9), letterSpacing: u(1.6), marginTop: u(2), minHeight: u(9) }}>
          {sub}
        </span>
      )}
    </span>
  );
}

/** The system number pad, dark, for the amount. Not the app's to style. */
function Keyboard() {
  const row = (children: ReactNode) => (
    <div className="flex" style={{ gap: u(6), height: u(50) }}>
      {children}
    </div>
  );
  const pad: [string, string][][] = [
    [['1', ''], ['2', 'ABC'], ['3', 'DEF']],
    [['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO']],
    [['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ']],
  ];
  return (
    <div
      className="flex h-full flex-col"
      style={{
        backgroundColor: keys().ground,
        borderTopLeftRadius: u(20),
        borderTopRightRadius: u(20),
        paddingInline: u(6),
        paddingTop: u(8),
        gap: u(7),
        fontFamily: '-apple-system, "SF Pro Text", "Helvetica Neue", sans-serif',
      }}
    >
      {pad.map((keys) => (
        <div key={keys[0][0]}>
          {row(
            keys.map(([digit, sub]) => (
              <Key key={digit} sub={sub}>
                <span style={{ fontSize: u(26) }}>{digit}</span>
              </Key>
            )),
          )}
        </div>
      ))}
      {row(
        <>
          <span className="flex flex-1 items-center justify-center" style={{ color: keys().ink, fontSize: u(26) }}>
            .
          </span>
          <Key sub="">
            <span style={{ fontSize: u(26) }}>0</span>
          </Key>
          <span className="flex flex-1 items-center justify-center" style={{ color: keys().ink, fontSize: u(22) }}>
            ⌫
          </span>
        </>,
      )}
    </div>
  );
}

/** PaymentsAskSheet's form: AmountEntryCard, TextField, ChipGroup, and the action riding on top of the keyboard. */
function AskForm({ state }: { state: PaymentsFlowState }) {
  const { amount, amountFocused, createPress, keyboard } = state;
  const ready = amount !== '';
  const edge = (lit: boolean) => (lit ? { border: `1px solid ${ink()}` } : {});
  const caret = <span style={{ display: 'inline-block', width: u(2), height: '1em', marginLeft: u(1), verticalAlign: '-0.12em', backgroundColor: ink() }} />;
  // useKeyboardLift: 34 + 34 at rest, the keyboard's height + 8 while it is up.
  const lift = 68 + (PAD_HEIGHT + 8 - 68) * keyboard;
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col" style={{ paddingInline: u(12), paddingBlock: u(12), gap: u(20) }}>
        <Field label="Amount in USDC">
          <div className="flex flex-col items-center" style={{ ...cardStyle, ...edge(amountFocused), gap: u(10) }}>
            <span className="font-bold" style={{ ...tabular, fontSize: u(46), lineHeight: 1.4, color: ready ? COLORS.textPrimary : COLORS.textTertiary }}>
              {amount || '0'}
              {amountFocused && caret}
            </span>
            <span className="font-medium" style={{ ...tabular, fontSize: u(13), color: COLORS.textSecondary }}>
              ≈ {amount === '25' ? '25.00' : amount === '2' ? '2.00' : '0.00'} USD
            </span>
          </div>
        </Field>
        <Field label="Note">
          <div style={cardStyle}>
            <span style={{ fontSize: u(16), lineHeight: 1.4, color: COLORS.textTertiary }}>What is it for? (optional)</span>
          </div>
        </Field>
        <Field label="Open for">
          <div className="flex" style={{ gap: u(8) }}>
            {['1 hour', '24 hours', '7 days'].map((chip) => {
              const lit = chip === '24 hours';
              return (
                <span
                  key={chip}
                  className="flex flex-1 items-center justify-center font-bold"
                  style={{
                    paddingBlock: u(8),
                    paddingInline: u(12),
                    borderRadius: '9999px',
                    border: `1px solid ${lit ? ink() : COLORS.borderRaised}`,
                    fontSize: u(14),
                    letterSpacing: u(0.3),
                    color: lit ? ink() : COLORS.textSecondary,
                  }}
                >
                  {chip}
                </span>
              );
            })}
          </div>
        </Field>
      </div>
      <div className="mt-auto" style={{ paddingInline: u(12), paddingTop: u(8), paddingBottom: u(lift) }}>
        <span className="block" style={pressed(createPress)}>
          {ready ? (
            <PrimaryButton label="Create request" />
          ) : (
            <span
              className="flex items-center justify-center font-bold"
              style={{ height: u(56), borderRadius: u(12), backgroundColor: COLORS.surfaceCrest, fontSize: u(16), color: COLORS.textDisabled }}
            >
              Create request
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

/**
 * PaymentRequestSheet. While it waits: the code, the amount, when it expires, Copy and Remove. Paid: the code
 * and Copy are gone and the facts say who paid and when, with the way out to the explorer.
 */
function RequestBody({ paid, paidFlash, settled }: { paid: boolean; paidFlash: number; settled: number }) {
  const block = { marginBottom: u(20) };
  // A block that leaves or arrives by folding: its height, its opacity and the gap under it go together.
  const fold = (shown: number, gap: number, children: ReactNode) => (
    <div className="grid" style={{ gridTemplateRows: `${shown}fr`, opacity: shown, marginBottom: u(gap * shown) }}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
  const green = (alpha: number) => (light ? `rgba(20, 121, 92, ${alpha})` : `rgba(51, 214, 166, ${alpha})`);
  return (
    <div className="flex flex-col" style={{ paddingInline: u(12), paddingTop: u(12), paddingBottom: u(74) }}>
      {fold(
        1 - settled,
        20,
        <div className="flex flex-col">
          <BrandQr />
        </div>,
      )}
      <div className="text-center font-bold" style={{ ...cardStyle, ...tabular, ...block, fontSize: u(48), color: COLORS.textPrimary }}>
        25.00 USDC
      </div>
      <div
        className="flex flex-col"
        style={{
          ...cardStyle,
          ...block,
          borderColor: paidFlash > 0 ? green(0.1 + 0.9 * paidFlash) : COLORS.hairline,
          backgroundColor: paidFlash > 0 ? green(0.2 * paidFlash) : COLORS.cardFill,
          boxShadow: `0 0 ${u(24)} ${green(0.35 * paidFlash)}`,
        }}
      >
        {fold(1 - settled, 12, <KeyValueRow label="Expires in" value="23 h 59 min" />)}
        <KeyValueRow label="Status" value={paid ? 'Paid' : 'Waiting for payment'} tone={paid ? 'success' : 'primary'} />
        {fold(
          settled,
          0,
          <div className="flex flex-col" style={{ gap: u(12), paddingTop: u(12) }}>
            <div className="flex items-center justify-between" style={{ gap: u(12) }}>
              <span className="font-medium" style={{ fontSize: u(14), lineHeight: u(19.6), color: COLORS.textSecondary }}>
                Paid by
              </span>
              {/* valueFont="mono": the address in the mono face at 13 */}
              <span style={{ fontFamily: '"Geist Mono", ui-monospace, "SF Mono", Menlo, monospace', fontSize: u(13), lineHeight: u(18.2), color: COLORS.textPrimary }}>
                9xQe…4Fbk
              </span>
            </div>
            <KeyValueRow label="Paid" value="11/30/2026, 9:41:07 AM" />
          </div>,
        )}
      </div>
      {fold(
        settled,
        20,
        <span
          className="flex items-center justify-center font-bold"
          style={{ minHeight: u(56), gap: u(8), borderRadius: u(12), border: `1px solid ${COLORS.borderRaised}`, fontSize: u(16), color: COLORS.textPrimary }}
        >
          <ArrowSquareOut size={u(16)} color={COLORS.textPrimary} />
          View on Solscan
        </span>,
      )}
      {fold(1 - settled, 20, <SecondaryButton label="Copy request" />)}
      <SecondaryButton label="Remove request" danger />
    </div>
  );
}

/** UnderlineTabs: the labels, and one bar that slides from the active tab to the next (drift, on current). */
function SubTabs({ added, paymentsActive, slide, tabPress }: { added: number; paymentsActive: boolean; slide: number; tabPress: number }) {
  const row = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<{ x: number; w: number }[]>([]);
  useLayoutEffect(() => {
    const host = row.current;
    if (!host) return;
    const box = host.getBoundingClientRect();
    const share = (n: number) => Math.round((n / (box.width || 1)) * 10000) / 100;
    const next = [...host.querySelectorAll<HTMLElement>('[data-tab]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { x: share(r.left - box.left), w: share(r.width) };
    });
    if (JSON.stringify(next) !== JSON.stringify(marks)) setMarks(next);
  });
  const from = marks[0];
  const to = marks[2] ?? from;
  const label = (text: string, active: boolean) => (
    <span
      data-tab
      style={{
        paddingBottom: u(4),
        fontSize: u(16),
        lineHeight: 1.4,
        fontWeight: active ? 700 : 600,
        color: active ? COLORS.textPrimary : COLORS.textSecondary,
        ...transition(['color'], MOTION.drift, MOTION.current),
      }}
    >
      {text}
    </span>
  );
  return (
    <div ref={row} className="relative flex items-start">
      {label('Assets', !paymentsActive)}
      <span style={{ marginLeft: u(20) }}>{label('NFTs', false)}</span>
      {/* A new tab floats in: 8 pt up and from 0.95 on settle, its opacity on sink. */}
      <span
        style={{
          marginLeft: u(20 * Math.min(1, added * 4)),
          opacity: sink(added),
          transform: `translateY(${u(8 * (1 - settle(added)))}) scale(${0.95 + 0.05 * settle(added)})`,
          display: added > 0 ? undefined : 'none',
        }}
      >
        <span className="block" style={{ opacity: 1 - 0.3 * tabPress }}>
          {label('Payments', paymentsActive)}
        </span>
      </span>
      {from && (
        <span
          className="absolute bottom-0"
          style={{
            left: `${from.x + (to.x - from.x) * slide}%`,
            width: `${from.w + (to.w - from.w) * slide}%`,
            height: u(2),
            borderRadius: u(4),
            backgroundColor: ink(),
          }}
        />
      )}
    </div>
  );
}

export function PaymentsHomeMock({ state }: { state: PaymentsFlowState }) {
  const { fabPress, fabLeap, catalog, on, added, tabPress, focus, askPress, ask, request, paid, paidFlash, settled, keyboard } = state;
  // Focus mode, in the app's order (useFocusModePhase, useSettledSubTab): drift, then sink, then the row's
  // move, then the float — 280 + 360 + 360 + 560 ms of the 1560.
  const slide = current(span(focus, 0, 0.179));
  const listGone = sink(span(focus, 0, 0.231));
  const balanceGone = sink(span(focus, 0.179, 0.41));
  const rowUp = settle(span(focus, 0.41, 0.641));
  const bodyIn = span(focus, 0.641, 1);
  const hasRequest = request > 0 && !paid;

  return (
    <div aria-hidden="true" className="wallet-mock absolute inset-0 overflow-hidden">
      <ScreenGround />

      <div className="relative z-10 flex flex-col">
        <WalletHeader />

        <div style={{ paddingInline: u(12), paddingTop: u(20), paddingBottom: u(20) }}>
          <div className="grid" style={{ gridTemplateRows: `${1 - rowUp}fr` }}>
            <div className="min-h-0 overflow-hidden">
              <div
                className="flex flex-col"
                style={{ gap: u(4), paddingBottom: u(20), opacity: 1 - balanceGone, transform: `translateY(${u(8 * balanceGone)}) scale(${1 - 0.1 * balanceGone})` }}
              >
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
            </div>
          </div>

          <div className="flex items-center justify-between" style={{ gap: u(12) }}>
            <SubTabs added={added} paymentsActive={focus > 0} slide={slide} tabPress={tabPress} />
            <IconBubble size={36} tone="outline">
              <FadersIcon size={u(18)} color={COLORS.textSecondary} />
            </IconBubble>
          </div>
        </div>

        <div className="relative">
          {/* The outgoing list sinks: 8 pt down, to 0.9, out on the sink curve. */}
          <div
            className="flex flex-col"
            style={{ paddingInline: u(12), gap: u(12), opacity: 1 - listGone, transform: `translateY(${u(8 * listGone)}) scale(${1 - 0.1 * listGone})` }}
          >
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

          {/* PowerupTabBody: the usage line, then PaymentsScreen. It floats in: 8 pt up, from 0.9, on settle. */}
          <div
            className="absolute inset-x-0 top-0 flex flex-col"
            style={{ gap: u(12), opacity: sink(bodyIn), transform: `translateY(${u(8 * (1 - settle(bodyIn)))}) scale(${0.9 + 0.1 * settle(bodyIn)})` }}
          >
            <p className="font-bold" style={{ paddingInline: u(18), fontSize: u(16), lineHeight: 1.4, color: COLORS.textSecondary }}>
              Tap + to ask for USDC and share the code. Tap the code icon to pay one you were sent, the clock to see every request.
            </p>
            <div className="flex flex-col" style={{ paddingInline: u(18), gap: u(12) }}>
              <div className="flex items-center" style={{ gap: u(12) }}>
                <CapsLabel>Requests</CapsLabel>
                <div className="ml-auto flex items-center" style={{ gap: u(8) }}>
                  <IconBubble size={36} tone="outline">
                    <ClockBold size={u(18)} color={COLORS.textPrimary} />
                  </IconBubble>
                  <span style={pressed(askPress)}>
                    <IconBubble size={36} tone="accent">
                      <PlusIcon size={u(18)} color={COLORS.accentOnFill} />
                    </IconBubble>
                  </span>
                  <IconBubble size={36} tone="outline">
                    <QrCodeIcon size={u(18)} color={COLORS.textPrimary} bold />
                  </IconBubble>
                </div>
              </div>
              {hasRequest ? (
                <div className="flex items-center" style={{ ...cardStyle, gap: u(12) }}>
                  <IconBubble size={40} tone="accentTint" radius={16}>
                    <QrCodeIcon size={u(18)} color={ink()} bold />
                  </IconBubble>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold" style={{ ...tabular, fontSize: u(16), lineHeight: 1.4, color: COLORS.textPrimary }}>
                      25.00 USDC
                    </p>
                    <p className="truncate font-medium" style={{ fontSize: u(14), lineHeight: 1.4, color: COLORS.textSecondary }}>
                      No note
                    </p>
                  </div>
                  <span className="font-bold" style={{ fontSize: u(14), color: COLORS.textPrimary }}>
                    Waiting for payment
                  </span>
                </div>
              ) : (
                <div style={{ paddingBlock: u(20) }}>
                  <div className="flex flex-col text-center" style={{ ...cardStyle, padding: u(24), gap: u(8) }}>
                    <p className="font-bold" style={{ fontSize: u(18), lineHeight: 1.4, color: COLORS.textPrimary }}>
                      Nothing waiting
                    </p>
                    <p className="font-medium" style={{ fontSize: u(14), lineHeight: 1.4, color: COLORS.textSecondary }}>
                      Paid and expired requests live in the history, behind the clock.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* water.fadeBottom: on the light ground it fades from the ground's own colour, never from black */}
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
          transform: `translateY(${u(-6 * fabLeap)}) rotate(${-14 * fabLeap}deg)`,
        }}
      >
        <span className="block" style={pressed(fabPress)}>
          <IconBubble size={48} tone="accent">
            <PlusIcon size={u(24)} color={COLORS.accentOnFill} />
          </IconBubble>
        </span>
      </span>

      {/* One backdrop: the catalogue's, then the ask sheet's, which stays up under the request it gives way to. */}
      <div className="absolute inset-0 z-30" style={{ backgroundColor: COLORS.backdrop, opacity: Math.max(catalog, request > 0 ? 1 : ask) }} />

      {/* PowerupsCatalog — it stands exactly on the sub-tabs row */}
      <div className="absolute inset-x-0 bottom-0 z-40 flex flex-col" style={{ ...sheetStyle(), top: u(ROW_TOP), transform: sheetAt(catalog) }}>
        <SheetHandle />
        <div className="flex flex-col text-center" style={{ gap: u(4), paddingInline: u(12) }}>
          <SheetTitle>Powerups</SheetTitle>
          <p className="font-medium" style={{ fontSize: u(16), lineHeight: 1.4, color: COLORS.textSecondary }}>
            Add-ons that give your wallet new abilities.
          </p>
        </div>
        <div className="flex flex-col" style={{ gap: u(20), paddingInline: u(12), paddingTop: u(12) }}>
          <CapsLabel>Core</CapsLabel>
          <CatalogRow icon={<ArrowsLeftRightIcon size={u(20)} color={ink()} bold />} title="Swap" subtitle="Exchange one token for another" on={false} />
          <CatalogRow icon={<QrCodeIcon size={u(20)} color={ink()} bold />} title="Payments" subtitle="Ask for USDC with a QR code" on={on} />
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

      {/* PaymentsAskSheet — the catalogue's height, measured in focus mode */}
      <div className="absolute inset-x-0 bottom-0 z-40 flex flex-col" style={{ ...sheetStyle(), top: u(ROW_TOP_FOCUS), transform: sheetAt(ask) }}>
        <SheetHandle />
        <SheetTitle>New request</SheetTitle>
        <AskForm state={state} />
      </div>

      {/* PaymentRequestSheet — hugs its content, up to 92% of the screen; what does not fit scrolls */}
      <div className="absolute inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden" style={{ ...sheetStyle(), maxHeight: '92%', transform: sheetAt(request) }}>
        <SheetHandle />
        <SheetTitle>Payment request</SheetTitle>
        <RequestBody paid={paid} paidFlash={paidFlash} settled={settled} />
      </div>

      <div className="absolute inset-x-0 bottom-0 z-50" style={{ height: u(PAD_HEIGHT), transform: `translateY(${100 * (1 - keyboard)}%)` }}>
        <Keyboard />
      </div>
    </div>
  );
}

export default function PaymentsFlowMock({ initialProgress = -1, theme = 'dark' }: { initialProgress?: number; theme?: 'dark' | 'light' }) {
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
      if (data?.type !== PAYMENTS_PROGRESS_MESSAGE || !Number.isFinite(data.progress)) return;
      setProgress(data.progress as number);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return ready ? <PaymentsHomeMock state={paymentsFlowState(progress)} /> : null;
}
