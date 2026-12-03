import type { ReactNode } from "react";
import { OPINION_LABEL, SIGNAL_LABEL, formatChange, formatProb, type SignalKey, type Tone } from "@/lib/view/format";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line/70 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:p-6 ${className}`}>{children}</div>;
}

/** 섹션 제목 + 한 줄 설명. 무엇을 보여 주는 칸인지 먼저 말한다 */
export function SectionTitle({ title, desc, aside }: { title: ReactNode; desc?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        {desc && <p className="mt-0.5 text-sm text-muted">{desc}</p>}
      </div>
      {aside && <div className="shrink-0 text-xs text-muted">{aside}</div>}
    </div>
  );
}

/** 좋다·나쁘다 판정 색. 가격 오르내림(빨강·파랑)과 헷갈리지 않게 초록·주황 계열을 쓴다 */
export const TONE_TEXT: Record<Tone, string> = {
  good: "text-emerald-700",
  bad: "text-rose-700",
  warn: "text-held",
  neutral: "text-ink",
};

export const TONE_BG: Record<Tone, string> = {
  good: "bg-emerald-50",
  bad: "bg-rose-50",
  warn: "bg-held-soft",
  neutral: "bg-page",
};

export function Change({ value, className = "" }: { value: number | null; className?: string }) {
  const color = value === null || Math.abs(value) < 0.0005 ? "text-muted" : value > 0 ? "text-rise" : "text-fall";
  const arrow = value === null || Math.abs(value) < 0.0005 ? "" : value > 0 ? "▲ " : "▼ ";
  return (
    <span className={`tabular-nums ${color} ${className}`}>
      {arrow}
      {formatChange(value === null ? null : Math.abs(value)).replace("+", "")}
    </span>
  );
}

const SIGNAL_STYLE: Record<SignalKey, string> = {
  add: "bg-rise text-white",
  hold: "bg-gray-700 text-white",
  reduce: "bg-fall text-white",
  held: "bg-held-soft text-held ring-1 ring-held/25",
  none: "bg-page text-muted",
};

/** 참고 신호. 판단 보류면 모델이 기운 쪽을 작게 덧붙인다 */
export function SignalChip({
  signal,
  lean,
  size = "sm",
}: {
  signal: SignalKey;
  lean?: { answer: string; prob: number | null } | null;
  size?: "sm" | "lg";
}) {
  const chip = size === "lg" ? "px-3.5 py-1.5 text-base" : "px-2 py-0.5 text-xs";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`whitespace-nowrap rounded-full font-bold ${chip} ${SIGNAL_STYLE[signal]}`}>{SIGNAL_LABEL[signal]}</span>
      {signal === "held" && lean && (
        <span className={`whitespace-nowrap text-muted ${size === "lg" ? "text-sm" : "text-[11px]"}`}>
          {OPINION_LABEL[lean.answer]} 쪽 {formatProb(lean.prob)}
        </span>
      )}
    </span>
  );
}

export function Keyword({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${dark ? "bg-white/12 text-white/90" : "bg-accent-soft text-accent"}`}>
      #{children}
    </span>
  );
}

/** 근거(✓)와 주의할 점(!) 목록 */
export function PointList({ items, kind }: { items: string[]; kind: "reason" | "risk" }) {
  if (items.length === 0) return <p className="text-sm text-muted">없음</p>;
  const icon = kind === "reason" ? "✓" : "!";
  const iconStyle = kind === "reason" ? "bg-accent-soft text-accent" : "bg-held-soft text-held";
  return (
    <ul className="space-y-3">
      {items.map((x, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
          <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${iconStyle}`}>{icon}</span>
          <span>{x}</span>
        </li>
      ))}
    </ul>
  );
}
