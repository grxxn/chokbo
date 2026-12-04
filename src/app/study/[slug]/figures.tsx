/**
 * 경제교실 기사 그래픽. 신문 인포그래픽처럼 숫자와 흐름을 그림으로 보여 준다.
 * 색: 오름은 빨강(rise), 내림은 파랑(fall). 가격 색과 같은 약속을 쓴다.
 */
import type { ReactNode } from "react";
import type { FigureId } from "@/lib/study/topics";

/* ---------- 공통 조각 ---------- */

function Arrow({ dir = "right", className = "" }: { dir?: "right" | "down"; className?: string }) {
  return (
    <span aria-hidden className={`flex items-center justify-center text-2xl font-bold text-ink/40 ${className}`}>
      {dir === "right" ? "→" : "↓"}
    </span>
  );
}

function Tile({ label, value, tone = "plain", children }: { label: string; value?: ReactNode; tone?: "plain" | "dark" | "rise" | "fall"; children?: ReactNode }) {
  const bg = { plain: "bg-white", dark: "bg-desk text-white", rise: "bg-rise-soft", fall: "bg-fall-soft" }[tone];
  return (
    <div className={`flex-1 rounded-2xl border-2 border-ink px-4 py-3 text-center ${bg}`}>
      <p className={`text-xs ${tone === "dark" ? "text-white/70" : "text-muted"}`}>{label}</p>
      {value && <p className="mt-1 font-display text-[22px] leading-tight">{value}</p>}
      {children}
    </div>
  );
}

/** 은행 건물 아이콘 */
function BankIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <path d="M4 15 L20 5 L36 15 Z" fill="#e8553d" stroke="#2b2118" strokeWidth="2" strokeLinejoin="round" />
      {[9, 17, 25, 31].map((x) => (
        <rect key={x} x={x - 1.5} y="17" width="3" height="14" fill="#fbf7ef" stroke="#2b2118" strokeWidth="1.5" />
      ))}
      <rect x="4" y="31" width="32" height="4" fill="#2b2118" />
    </svg>
  );
}

/* ---------- 금리 = 대여료 ---------- */

function RentalFigure() {
  const rates = [1, 3, 5];
  return (
    <div className="space-y-6">
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Tile label="빌린 돈 (원금)" value="100만 원" />
        <Arrow className="rotate-90 sm:rotate-0" />
        <Tile label="1년 동안 · 금리" value={<span className="text-rise">연 5%</span>} tone="rise" />
        <Arrow className="rotate-90 sm:rotate-0" />
        <Tile label="1년 뒤 갚을 돈" value="105만 원" tone="dark">
          <p className="mt-1 text-xs text-white/70">원금 100만 + 이자 5만</p>
        </Tile>
      </div>
      <div>
        <p className="mb-3 text-sm font-bold">금리에 따라 달라지는 1년 이자</p>
        <ul className="space-y-2.5">
          {rates.map((r) => (
            <li key={r} className="flex items-center gap-3">
              <span className="w-14 shrink-0 text-right text-sm font-bold tabular-nums">{r}%</span>
              <div className="flex h-8 flex-1 overflow-hidden rounded-lg border-2 border-ink">
                <div className="flex flex-1 items-center bg-[#eeeeea] pl-3 text-xs text-muted">원금 100만 원</div>
                <div className="flex items-center justify-center overflow-hidden whitespace-nowrap border-l-2 border-ink bg-rise text-[10px] font-bold text-white sm:text-xs" style={{ width: `${r * 6}%` }}>
                  {r >= 3 && `+${r}만`}
                </div>
              </div>
              <span className="w-[76px] shrink-0 whitespace-nowrap text-sm tabular-nums text-rise">이자 {r}만 원</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ---------- 기준금리 → 시장금리 ---------- */

function FlowFigure() {
  const leaves = [
    { name: "예금 금리", desc: "내가 맡긴 돈에 받는 이자" },
    { name: "대출 금리", desc: "내가 빌린 돈에 내는 이자" },
    { name: "채권 금리", desc: "나라·기업이 빌린 돈에 내는 이자" },
  ];
  return (
    <div className="flex flex-col items-center">
      <div className="flex w-full max-w-sm items-center gap-3 rounded-2xl border-2 border-ink bg-desk px-4 py-3 text-white">
        <BankIcon className="h-11 w-11 shrink-0 rounded-lg bg-white p-1" />
        <div>
          <p className="text-xs text-white/70">한국은행 금융통화위원회 · 연 8회</p>
          <p className="font-display text-xl">기준금리 결정</p>
        </div>
      </div>
      <Arrow dir="down" className="py-1" />
      <div className="flex w-full max-w-sm items-center gap-3 rounded-2xl border-2 border-ink bg-white px-4 py-3">
        <BankIcon className="h-9 w-9 shrink-0" />
        <div>
          <p className="text-xs text-muted">시중 은행·시장</p>
          <p className="font-bold">기준금리를 보고 각자 금리를 정한다</p>
        </div>
      </div>
      <div aria-hidden className="relative mt-1 h-6 w-full max-w-xl">
        <div className="absolute left-1/2 top-0 h-3 w-[2px] -translate-x-1/2 bg-ink/40" />
        <div className="absolute left-[16.6%] right-[16.6%] top-3 h-[2px] bg-ink/40" />
        {["16.6%", "50%", "83.4%"].map((l) => (
          <div key={l} className="absolute top-3 h-3 w-[2px] -translate-x-1/2 bg-ink/40" style={{ left: l }} />
        ))}
      </div>
      <div className="grid w-full max-w-xl grid-cols-3 gap-2">
        {leaves.map((x) => (
          <div key={x.name} className="rounded-2xl border-2 border-ink bg-page px-2 py-3 text-center">
            <p className="font-bold">{x.name}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted">{x.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 실질금리 ---------- */

function RealRateFigure() {
  // 0 을 기준으로 왼쪽은 마이너스, 1%p = 10%
  const ZERO = 30;
  const rows = [
    { label: "예금 금리", value: 3, note: "통장에 붙는 이자", color: "bg-fall" },
    { label: "물가 상승률", value: 4, note: "돈의 가치가 줄어드는 속도", color: "bg-[#f2b536]" },
    { label: "실질금리", value: -1, note: "3% − 4%", color: "bg-rise" },
  ];
  return (
    <div>
      <ul className="space-y-3">
        {rows.map((r) => {
          const w = Math.abs(r.value) * 10;
          const left = r.value >= 0 ? ZERO : ZERO - w;
          return (
            <li key={r.label} className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[110px_minmax(0,1fr)]">
              <div className="text-right">
                <p className="text-sm font-bold">{r.label}</p>
                <p className="text-[11px] leading-tight text-muted">{r.note}</p>
              </div>
              <div className="relative h-9">
                <div className="absolute inset-y-0 w-[2px] bg-ink" style={{ left: `${ZERO}%` }} />
                <div
                  className={`absolute top-1 flex h-7 items-center rounded-md border-2 border-ink ${r.color}`}
                  style={{ left: `${left}%`, width: `${w}%` }}
                />
                <span
                  className={`absolute top-1.5 whitespace-nowrap font-display text-lg tabular-nums ${r.value < 0 ? "text-rise" : ""}`}
                  style={r.value >= 0 ? { left: `calc(${ZERO + w}% + 8px)` } : { right: `calc(${100 - left}% + 8px)` }}
                >
                  {r.value > 0 ? `${r.value}%` : `${r.value}%`}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 rounded-xl bg-rise-soft px-4 py-2.5 text-center text-sm">
        이자를 받아도 물가가 더 빨리 오르면, <b>살 수 있는 물건은 오히려 줄어든다</b>
      </p>
    </div>
  );
}

/* ---------- 경기 온도계 ---------- */

function Thermometer({ level, color }: { level: number; color: string }) {
  // level 0~1
  const top = 12;
  const bottom = 92;
  const y = bottom - (bottom - top) * level;
  return (
    <svg viewBox="0 0 40 120" className="h-28 w-10 shrink-0" aria-hidden>
      <rect x="13" y="6" width="14" height="92" rx="7" fill="#fff" stroke="#2b2118" strokeWidth="2.5" />
      <rect x="17" y={y} width="6" height={bottom - y + 8} fill={color} />
      <circle cx="20" cy="104" r="11" fill={color} stroke="#2b2118" strokeWidth="2.5" />
      {[25, 45, 65].map((t) => (
        <line key={t} x1="27" x2="32" y1={t} y2={t} stroke="#2b2118" strokeWidth="2" />
      ))}
    </svg>
  );
}

function ThermometerFigure() {
  const panels = [
    {
      state: "경기 과열",
      sign: "물가가 너무 빨리 오른다",
      level: 0.9,
      color: "#c8321d",
      action: "금리 인상 ▲",
      effect: "돈줄을 조여 열을 식힌다",
      tone: "bg-rise-soft",
      text: "text-rise",
    },
    {
      state: "경기 침체",
      sign: "소비와 투자가 얼어붙는다",
      level: 0.15,
      color: "#1f44a8",
      action: "금리 인하 ▼",
      effect: "돈을 풀어 온기를 불어넣는다",
      tone: "bg-fall-soft",
      text: "text-fall",
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {panels.map((p) => (
        <div key={p.state} className={`flex items-center gap-4 rounded-2xl border-2 border-ink p-4 ${p.tone}`}>
          <Thermometer level={p.level} color={p.color} />
          <div className="min-w-0">
            <p className="font-display text-xl">{p.state}</p>
            <p className="mt-0.5 text-sm text-ink/70">{p.sign}</p>
            <p className={`mt-3 inline-block rounded-full border-2 border-ink bg-white px-3 py-1 font-display text-lg ${p.text}`}>{p.action}</p>
            <p className="mt-1.5 text-sm">{p.effect}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- 금리·채권 시소 ---------- */

function SeesawFigure() {
  return (
    <div className="mx-auto max-w-lg">
      <svg viewBox="0 0 400 190" className="w-full" role="img" aria-label="금리가 오르면 채권 가격이 내려가는 시소">
        {/* 바닥 */}
        <line x1="20" y1="170" x2="380" y2="170" stroke="#e4ded2" strokeWidth="4" strokeLinecap="round" />
        {/* 받침 */}
        <path d="M200 105 L170 170 L230 170 Z" fill="#2b2118" />
        {/* 판: 왼쪽이 올라가고 오른쪽이 내려간다 */}
        <g transform="rotate(12 200 105)">
          <rect x="40" y="97" width="320" height="14" rx="7" fill="#e8553d" stroke="#2b2118" strokeWidth="3" />
          {/* 왼쪽 상자: 금리 */}
          <rect x="52" y="40" width="112" height="54" rx="12" fill="#ffe3de" stroke="#2b2118" strokeWidth="3" />
          <text x="108" y="64" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2b2118">금리</text>
          <text x="108" y="84" textAnchor="middle" fontSize="16" fontWeight="700" fill="#c8321d">▲ 오름</text>
          {/* 오른쪽 상자: 채권 가격 */}
          <rect x="236" y="40" width="112" height="54" rx="12" fill="#e3ebff" stroke="#2b2118" strokeWidth="3" />
          <text x="292" y="64" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2b2118">채권 가격</text>
          <text x="292" y="84" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1f44a8">▼ 내림</text>
        </g>
      </svg>
      <p className="mt-1 text-center text-sm text-ink/70">
        금리가 <b className="text-fall">내리면</b> 반대로 채권 가격이 <b className="text-rise">오른다</b>
      </p>
    </div>
  );
}

const FIGURES: Record<Exclude<FigureId, "ripple">, () => ReactNode> = {
  "rate-rental": RentalFigure,
  "rate-flow": FlowFigure,
  "rate-real": RealRateFigure,
  "rate-thermometer": ThermometerFigure,
  "rate-seesaw": SeesawFigure,
};

/** 기사 그래픽 틀: 위에 "그래픽" 딱지, 아래에 설명 */
export function Figure({ id, caption, children }: { id: FigureId; caption?: string; children?: ReactNode }) {
  const Body = id === "ripple" ? null : FIGURES[id];
  return (
    <figure className="my-7">
      <div className="rounded-[18px] border-2 border-ink bg-white p-4 shadow-pop md:p-6">
        <p className="mb-4 flex items-center gap-2 text-xs font-bold text-muted">
          <span className="rounded bg-ink px-1.5 py-0.5 text-white">그래픽</span>
          촉보
        </p>
        {Body ? <Body /> : children}
      </div>
      {caption && <figcaption className="mt-2.5 text-[13px] leading-relaxed text-muted">▲ {caption}</figcaption>}
    </figure>
  );
}
