/**
 * 경제교실 기사 그래픽. 신문 인포그래픽처럼 숫자와 흐름을 그림으로 보여 준다.
 * 색: 오름은 빨강(rise), 내림은 파랑(fall). 가격 색과 같은 약속을 쓴다.
 */
import type { ReactNode } from "react";
import { rsi } from "@/lib/indicators/compute";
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

/* ---------- 주식 = 회사의 조각 ---------- */

function SlicesFigure() {
  // 100칸 = 1,000주, 한 칸 = 10주
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="mx-auto w-full max-w-[220px] shrink-0">
        <div className="grid grid-cols-10 gap-1" role="img" aria-label="주식 1,000주를 100칸으로 나눈 그림. 그중 한 칸이 내 주식 10주">
          {Array.from({ length: 100 }, (_, i) => (
            <span key={i} className={`aspect-square rounded-[3px] border ${i === 0 ? "border-ink bg-rise" : "border-ink/20 bg-[#eeeeea]"}`} />
          ))}
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          한 칸 = 10주 · <b className="text-rise">빨간 칸</b>이 내 몫
        </p>
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <Tile label="회사가 발행한 주식" value="1,000주" />
        <Tile label="내가 가진 주식" value={<span className="text-rise">10주</span>} tone="rise" />
        <Tile label="회사에서 내 몫" value="1%" tone="dark">
          <p className="mt-1 text-xs text-white/70">10주 ÷ 1,000주</p>
        </Tile>
      </div>
    </div>
  );
}

/* ---------- 빌리기 vs 주식 팔기 ---------- */

function FundingFigure() {
  const cards = [
    {
      title: "빌리기",
      sub: "은행 대출 · 채권",
      icon: <BankIcon className="h-9 w-9" />,
      rows: [
        ["돈을 대는 사람", "채권자"],
        ["갚아야 할까", "정해진 날까지 갚는다"],
        ["회사가 치르는 값", "이자"],
      ],
    },
    {
      title: "주식 팔기",
      sub: "새 주주 맞이",
      icon: (
        <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-rise-soft font-display text-lg text-rise">
          ¼
        </span>
      ),
      rows: [
        ["돈을 대는 사람", "주주"],
        ["갚아야 할까", "갚지 않는다"],
        ["회사가 치르는 값", "이익과 결정권을 나눈다"],
      ],
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map((c) => (
        <div key={c.title} className="rounded-2xl border-2 border-ink">
          <div className="flex items-center gap-3 border-b-2 border-ink px-4 py-3">
            {c.icon}
            <div>
              <p className="font-display text-lg leading-tight">{c.title}</p>
              <p className="text-xs text-muted">{c.sub}</p>
            </div>
          </div>
          <dl className="divide-y divide-dashed divide-line px-4">
            {c.rows.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="shrink-0 text-xs text-muted">{k}</dt>
                <dd className="text-right text-sm font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

/* ---------- 주주의 세 가지 ---------- */

function RightsFigure() {
  const items = [
    { mark: "1주=1표", title: "의결권", text: "주주총회에서 회사의 중요한 일에 표를 던진다" },
    { mark: "₩", title: "배당", text: "회사가 번 이익의 일부를 현금으로 나눠 받는다" },
    { mark: "↗", title: "시세차익", text: "산 값보다 비싸게 팔면 그 차이가 이익이 된다" },
  ];
  return (
    <ol className="grid gap-3 sm:grid-cols-3">
      {items.map((it, i) => (
        <li key={it.title} className="flex gap-3 rounded-2xl border-2 border-ink bg-white p-4 sm:flex-col sm:gap-2">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-desk px-1 font-display text-[15px] text-white sm:h-14 sm:w-full sm:text-xl">
            {it.mark}
          </span>
          <div>
            <p className="font-display text-lg leading-tight">
              <span className="mr-1 text-news">{i + 1}</span>
              {it.title}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink/75">{it.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ---------- 사자와 팔자의 줄다리기 ---------- */

function TugFigure() {
  const cases = [
    { buy: 70, up: true, note: "실적이 좋아질 거란 기대가 커질 때" },
    { buy: 30, up: false, note: "실적이 나빠질 거란 걱정이 퍼질 때" },
  ];
  return (
    <div>
      <ul className="space-y-4">
        {cases.map((c) => (
          <li key={c.note}>
            <p className="mb-1.5 text-xs text-muted">{c.note}</p>
            <div className="flex items-center gap-3">
              <div className="flex h-9 flex-1 overflow-hidden rounded-lg border-2 border-ink text-xs font-bold">
                <div className="flex items-center justify-start whitespace-nowrap bg-rise-soft pl-2 text-rise" style={{ width: `${c.buy}%` }}>
                  사자
                </div>
                <div className="flex flex-1 items-center justify-end whitespace-nowrap border-l-2 border-ink bg-fall-soft pr-2 text-fall">팔자</div>
              </div>
              <span className={`w-[68px] shrink-0 whitespace-nowrap text-right font-display text-lg ${c.up ? "text-rise" : "text-fall"}`}>
                주가 {c.up ? "▲" : "▼"}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-xl bg-[#eeeeea] px-4 py-2.5 text-center text-sm">
        <b className="text-rise">사자</b>는 사려는 사람, <b className="text-fall">팔자</b>는 팔려는 사람. 더 센 쪽으로 값이 움직인다
      </p>
    </div>
  );
}

/* ---------- 배당 계산 ---------- */

function Op({ char }: { char: string }) {
  return (
    <span aria-hidden className="flex items-center justify-center text-2xl font-bold text-ink/40">
      {char}
    </span>
  );
}

function DividendFigure() {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold">내가 받는 배당금</p>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row">
          <Tile label="1주당 배당금" value="1,000원" />
          <Op char="×" />
          <Tile label="가진 주식" value="10주" />
          <Op char="=" />
          <Tile label="받는 배당 (세금 떼기 전)" value="1만 원" tone="dark" />
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">배당수익률</p>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row">
          <Tile label="1주당 배당금" value="1,000원" />
          <Op char="÷" />
          <Tile label="주가" value="5만 원" />
          <Op char="=" />
          <Tile label="배당수익률" value={<span className="text-rise">2%</span>} tone="rise" />
        </div>
      </div>
    </div>
  );
}

/* ---------- 주가 vs 시가총액 ---------- */

function CapCompareFigure() {
  const cos = [
    { name: "A 회사", price: "10만 원", shares: "100만 주", cap: "1,000억 원", w: 10 },
    { name: "B 회사", price: "1만 원", shares: "1억 주", cap: "1조 원", w: 100 },
  ];
  return (
    <div className="space-y-5">
      {cos.map((c) => (
        <div key={c.name}>
          <p className="mb-2 text-sm font-bold">{c.name}</p>
          <div className="flex flex-col items-stretch gap-2 sm:flex-row">
            <Tile label="주가" value={c.price} />
            <Op char="×" />
            <Tile label="주식 수" value={c.shares} />
            <Op char="=" />
            <Tile label="시가총액" value={c.cap} tone="dark" />
          </div>
        </div>
      ))}
      <div>
        <p className="mb-2 text-sm font-bold">몸집 비교</p>
        <ul className="space-y-2">
          {cos.map((c) => (
            <li key={c.name} className="flex items-center gap-3">
              <span className="w-12 shrink-0 text-sm font-bold">{c.name.slice(0, 1)}</span>
              <div className="h-7 flex-1">
                <div className="h-full rounded-md border-2 border-ink bg-desk" style={{ width: `${c.w}%` }} />
              </div>
              <span className="w-[72px] shrink-0 whitespace-nowrap text-right text-sm tabular-nums">{c.cap}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-xl bg-[#eeeeea] px-4 py-2.5 text-center text-sm">
          주가는 A가 10배 비싸지만, <b>회사 몸집은 B가 10배 크다</b>
        </p>
      </div>
    </div>
  );
}

/* ---------- 주가가 움직이면 시가총액도 ---------- */

function CapDailyFigure() {
  // 주식 수 1,000만 주 고정, 막대 길이는 시가총액 (5,500억 = 100%)
  const rows = [
    { label: "어제", price: "5만 원", cap: "5,000억 원", w: 91, tone: "bg-[#eeeeea]", text: "" },
    { label: "주가 10% ▲", price: "5만 5천 원", cap: "5,500억 원", w: 100, tone: "bg-rise", text: "text-rise" },
    { label: "주가 10% ▼", price: "4만 5천 원", cap: "4,500억 원", w: 82, tone: "bg-fall", text: "text-fall" },
  ];
  return (
    <div>
      <p className="mb-3 text-sm font-bold">주식 1,000만 주를 발행한 회사의 시가총액</p>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[110px_minmax(0,1fr)]">
            <div className="text-right">
              <p className={`text-sm font-bold ${r.text}`}>{r.label}</p>
              <p className="text-[11px] text-muted">주가 {r.price}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-8 min-w-0 flex-1">
                <div className={`h-full rounded-md border-2 border-ink ${r.tone}`} style={{ width: `${r.w}%` }} />
              </div>
              <span className={`w-[76px] shrink-0 whitespace-nowrap text-right text-sm font-bold tabular-nums ${r.text}`}>{r.cap}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- 액면분할: 피자를 더 잘게 ---------- */

function Pizza({ slices, mark }: { slices: number; mark: number }) {
  const r = 52;
  const lines = Array.from({ length: slices }, (_, i) => {
    const a = (i / slices) * Math.PI * 2 - Math.PI / 2;
    return { x: 60 + r * Math.cos(a), y: 60 + r * Math.sin(a) };
  });
  // 내 몫(mark 조각) 부채꼴
  const end = (mark / slices) * Math.PI * 2 - Math.PI / 2;
  const ex = 60 + r * Math.cos(end);
  const ey = 60 + r * Math.sin(end);
  const large = mark / slices > 0.5 ? 1 : 0;
  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 sm:h-32 sm:w-32" aria-hidden>
      <circle cx="60" cy="60" r={r} fill="#fdf1d2" stroke="#2b2118" strokeWidth="3" />
      <path d={`M60 60 L60 8 A${r} ${r} 0 ${large} 1 ${ex} ${ey} Z`} fill="#e8553d" />
      {lines.map((p, i) => (
        <line key={i} x1="60" y1="60" x2={p.x} y2={p.y} stroke="#2b2118" strokeWidth="2" />
      ))}
      <circle cx="60" cy="60" r={r} fill="none" stroke="#2b2118" strokeWidth="3" />
    </svg>
  );
}

function CapSplitFigure() {
  const sides = [
    { title: "나누기 전", slices: 4, mark: 1, price: "20만 원", mine: "10주", total: "200만 원" },
    { title: "1주를 2주로", slices: 8, mark: 2, price: "10만 원", mine: "20주", total: "200만 원" },
  ];
  return (
    <div role="img" aria-label="피자를 4조각에서 8조각으로 잘라도 내 몫의 크기는 같다" className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-6">
      {sides.map((s, i) => (
        <div key={s.title} className="contents">
          {i === 1 && <Arrow className="rotate-90 sm:rotate-0" />}
          <div className="flex w-full max-w-[220px] flex-col items-center rounded-2xl border-2 border-ink bg-white p-4">
            <p className="font-display text-lg">{s.title}</p>
            <Pizza slices={s.slices} mark={s.mark} />
            <dl className="mt-2 w-full space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-muted">주가</dt><dd className="font-bold tabular-nums">{s.price}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">내 주식</dt><dd className="font-bold tabular-nums">{s.mine}</dd></div>
              <div className="flex justify-between border-t border-dashed border-line pt-1"><dt className="text-muted">내 몫</dt><dd className="font-bold tabular-nums text-news">{s.total}</dd></div>
            </dl>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- 대형주·중형주·소형주 ---------- */

function CapTiersFigure() {
  const tiers = [
    { name: "대형주", rank: "1~100위", w: 100, tone: "bg-desk text-white" },
    { name: "중형주", rank: "101~300위", w: 72, tone: "bg-desk-soft text-white" },
    { name: "소형주", rank: "301위부터", w: 48, tone: "bg-[#eeeeea] text-ink" },
  ];
  return (
    <div>
      <p className="mb-3 text-sm font-bold">코스피 종목을 시가총액 순위로 줄 세우면</p>
      <ul className="space-y-2">
        {tiers.map((t) => (
          <li key={t.name}>
            <div
              className={`flex h-12 items-center justify-between rounded-xl border-2 border-ink px-4 ${t.tone}`}
              style={{ width: `${t.w}%`, minWidth: "190px" }}
            >
              <span className="font-display text-lg">{t.name}</span>
              <span className="whitespace-nowrap text-sm tabular-nums opacity-80">{t.rank}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">한국거래소가 해마다 한 번 최근 3개월 평균 시가총액으로 다시 나눈다</p>
    </div>
  );
}

/* ---------- 지수 속 무게 ---------- */

function CapWeightFigure() {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold">어떤 지수 안의 시가총액 비중</p>
        <div className="flex h-10 overflow-hidden rounded-lg border-2 border-ink text-xs font-bold">
          <div className="flex items-center justify-center bg-rise text-white" style={{ width: "20%" }}>C 20%</div>
          <div className="flex items-center justify-center border-l-2 border-ink bg-rise-soft" style={{ width: "10%" }}>D</div>
          <div className="flex flex-1 items-center justify-center border-l-2 border-ink bg-[#eeeeea] text-muted">나머지 종목 70%</div>
        </div>
      </div>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Tile label="C의 비중" value="20%" />
        <Op char="×" />
        <Tile label="C 주가 상승률" value={<span className="text-rise">10%</span>} tone="rise" />
        <Op char="=" />
        <Tile label="지수 상승 (다른 종목이 그대로일 때)" value="2%" tone="dark" />
      </div>
    </div>
  );
}

/* ---------- PER: 가게 인수 ---------- */

function PerShopFigure() {
  const years = 10;
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Tile label="가게를 사는 값" value="10억 원" />
        <Op char="÷" />
        <Tile label="가게가 1년에 버는 돈" value="1억 원" />
        <Op char="=" />
        <Tile label="PER" value="10배" tone="dark">
          <p className="mt-1 text-xs text-white/70">본전까지 10년</p>
        </Tile>
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">해마다 1억 원씩 벌면</p>
        <ol className="grid grid-cols-10 gap-1" aria-label="10년 동안 1억 원씩 모여 10억 원이 되는 그림">
          {Array.from({ length: years }, (_, i) => (
            <li key={i} className="flex flex-col items-center gap-1">
              <span className="flex h-9 w-full items-center justify-center rounded-md border-2 border-ink bg-rise-soft text-[10px] font-bold text-rise sm:text-xs">
                1억
              </span>
              <span className="text-[10px] tabular-nums text-muted sm:text-[11px]">{i + 1}년</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/* ---------- PER 두 가지 계산 ---------- */

function PerFormulaFigure() {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold">회사 전체로 계산</p>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row">
          <Tile label="시가총액" value="1조 원" />
          <Op char="÷" />
          <Tile label="1년 순이익" value="1,000억 원" />
          <Op char="=" />
          <Tile label="PER" value="10배" tone="dark" />
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">주식 한 주로 계산 (주식 2,000만 주)</p>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row">
          <Tile label="주가" value="5만 원" />
          <Op char="÷" />
          <Tile label="주당순이익 (EPS)" value="5,000원" />
          <Op char="=" />
          <Tile label="PER" value="10배" tone="dark" />
        </div>
      </div>
    </div>
  );
}

/* ---------- PER 높음 vs 낮음 ---------- */

function PerCompareFigure() {
  const rows = [
    { name: "E 회사", per: 5, read: ["실적에 비해 싸게 거래된다", "앞으로 이익이 줄 거란 걱정이 크다"] },
    { name: "F 회사", per: 30, read: ["실적에 비해 비싸게 거래된다", "앞으로 이익이 크게 늘 거란 기대가 크다"] },
  ];
  return (
    <div className="space-y-4">
      {rows.map((r) => (
        <div key={r.name} className="rounded-2xl border-2 border-ink p-4">
          <div className="flex items-center gap-3">
            <span className="w-14 shrink-0 text-sm font-bold">{r.name}</span>
            <div className="h-7 min-w-0 flex-1">
              <div className="h-full rounded-md border-2 border-ink bg-desk" style={{ width: `${(r.per / 30) * 100}%` }} />
            </div>
            <span className="w-[56px] shrink-0 whitespace-nowrap text-right font-display text-lg tabular-nums">{r.per}배</span>
          </div>
          <p className="mt-3 text-xs font-bold text-muted">이렇게 읽을 수 있다</p>
          <ul className="mt-1 space-y-1 text-sm">
            {r.read.map((x, i) => (
              <li key={x} className="flex gap-2">
                <span className="shrink-0 text-news">{i === 0 ? "①" : "②"}</span>
                {x}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="rounded-xl bg-[#eeeeea] px-4 py-2.5 text-center text-sm">
        같은 숫자도 <b>①과 ② 두 가지로 읽힌다.</b> 그래서 같은 업종끼리 견줘 본다
      </p>
    </div>
  );
}

/* ---------- PBR: 회사 재산 ---------- */

function PbrBalanceFigure() {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold">회사의 재산표</p>
        <div className="flex h-24 overflow-hidden rounded-xl border-2 border-ink text-sm font-bold" role="img" aria-label="자산 3조 원은 부채 2조 원과 순자산 1조 원으로 나뉜다">
          <div className="flex w-[66%] flex-col items-center justify-center bg-[#eeeeea] text-muted">
            부채 2조 원
            <span className="text-[11px] font-normal">갚아야 할 빚</span>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center border-l-2 border-ink bg-rise-soft text-rise">
            순자산 1조 원
            <span className="text-[11px] font-normal text-ink/60">주주 몫</span>
          </div>
        </div>
        <p className="mt-1.5 text-center text-xs text-muted">자산 3조 원 = 부채 2조 원 + 순자산 1조 원</p>
      </div>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Tile label="시가총액" value="5,000억 원" />
        <Op char="÷" />
        <Tile label="순자산" value="1조 원" tone="rise" />
        <Op char="=" />
        <Tile label="PBR" value="0.5배" tone="dark" />
      </div>
    </div>
  );
}

/* ---------- PBR 눈금 ---------- */

function PbrScaleFigure() {
  // 0 ~ 2.5배 눈금, 1배가 기준선
  const MAX = 2.5;
  const marks = [
    { v: 0.5, label: "0.5배", note: "재산의 절반 값", color: "bg-fall" },
    { v: 1, label: "1배", note: "재산과 같은 값", color: "bg-ink" },
    { v: 2, label: "2배", note: "재산의 두 배 값", color: "bg-rise" },
  ];
  return (
    <div>
      <div className="relative mx-2 mb-16 mt-2 h-4 rounded-full border-2 border-ink bg-gradient-to-r from-fall-soft via-white to-rise-soft">
        {marks.map((m) => (
          <div key={m.v} className="absolute top-1/2" style={{ left: `${(m.v / MAX) * 100}%` }}>
            <span className={`absolute left-0 top-0 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink ${m.color}`} />
            <div className="absolute left-0 top-4 w-[52px] -translate-x-1/2 text-center sm:w-[92px]">
              <p className="font-display text-base leading-tight">{m.label}</p>
              <p className="break-keep text-[11px] leading-tight text-muted">{m.note}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-fall-soft px-4 py-3 text-sm">
          <p className="font-bold text-fall">1배보다 낮으면</p>
          <p className="mt-1 text-ink/75">재산보다 싸게 거래된다. 저평가일 수도, 재산으로 돈을 잘 못 번다는 평가일 수도 있다.</p>
        </div>
        <div className="rounded-xl bg-rise-soft px-4 py-3 text-sm">
          <p className="font-bold text-rise">1배보다 높으면</p>
          <p className="mt-1 text-ink/75">재산보다 비싸게 거래된다. 재산을 굴려 돈을 잘 번다는 기대가 담긴다.</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- 캔들 공통 ---------- */

const C_RISE = "#c8321d";
const C_FALL = "#1f44a8";
const C_INK = "#2b2118";

/** SVG 캔들 하나. y 는 가격을 세로 좌표로 바꾸는 함수 */
function CandleMark({ x, w, o, h, l, c, y }: { x: number; w: number; o: number; h: number; l: number; c: number; y: (p: number) => number }) {
  const color = c === o ? C_INK : c > o ? C_RISE : C_FALL;
  const top = y(Math.max(o, c));
  const bottom = y(Math.min(o, c));
  return (
    <g>
      <line x1={x} x2={x} y1={y(h)} y2={y(l)} stroke={color} strokeWidth="2.5" />
      <rect x={x - w / 2} y={top} width={w} height={Math.max(3, bottom - top)} fill={color} stroke={color} strokeWidth="1.5" />
    </g>
  );
}

/* ---------- 캔들 해부도 ---------- */

function CandleAnatomyFigure() {
  const y = (p: number) => 20 + ((10900 - p) / 1300) * 200;
  const prices = [
    { p: 10800, label: "고가", note: "하루 중 가장 높은 값" },
    { p: 10500, label: "종가", note: "장이 끝날 때 값" },
    { p: 10000, label: "시가", note: "장이 열릴 때 값" },
    { p: 9700, label: "저가", note: "하루 중 가장 낮은 값" },
  ];
  const X = 120;
  return (
    <svg viewBox="0 0 400 240" className="mx-auto w-full max-w-lg" role="img" aria-label="양봉 캔들 하나의 구조. 위에서부터 고가 10,800원, 종가 10,500원, 시가 10,000원, 저가 9,700원">
      {prices.map((r) => (
        <g key={r.label}>
          <line x1={X + 30} x2="250" y1={y(r.p)} y2={y(r.p)} stroke={C_INK} strokeOpacity="0.35" strokeDasharray="4 4" />
          <text x="258" y={y(r.p) - 2} fontSize="15" fontWeight="700" fill={C_INK}>
            {r.label} <tspan fill={C_RISE}>{r.p.toLocaleString("ko-KR")}</tspan>
          </text>
          <text x="258" y={y(r.p) + 14} fontSize="11" fill="#6b6560">{r.note}</text>
        </g>
      ))}
      <CandleMark x={X} w={48} o={10000} h={10800} l={9700} c={10500} y={y} />
      {/* 왼쪽 구간 이름 */}
      {[
        { from: 10800, to: 10500, label: "위꼬리" },
        { from: 10500, to: 10000, label: "몸통" },
        { from: 10000, to: 9700, label: "아래꼬리" },
      ].map((b) => (
        <g key={b.label}>
          <path d={`M78 ${y(b.from) + 2} H72 V${y(b.to) - 2} H78`} fill="none" stroke={C_INK} strokeWidth="1.5" />
          <text x="66" y={(y(b.from) + y(b.to)) / 2 + 5} fontSize="13" fontWeight="700" textAnchor="end" fill={C_INK}>{b.label}</text>
        </g>
      ))}
    </svg>
  );
}

/* ---------- 양봉과 음봉 ---------- */

function CandleColorsFigure() {
  const y = (p: number) => 12 + (100 - p) * 1.16;
  const cards = [
    { name: "양봉", o: 30, c: 80, tone: "bg-rise-soft", text: "text-rise", rule: "종가 > 시가", note: "시작보다 높게 끝난 날" },
    { name: "음봉", o: 80, c: 30, tone: "bg-fall-soft", text: "text-fall", rule: "종가 < 시가", note: "시작보다 낮게 끝난 날" },
  ];
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        {cards.map((k) => (
          <div key={k.name} className={`flex flex-col items-center rounded-2xl border-2 border-ink px-3 py-4 ${k.tone}`}>
            <svg viewBox="0 0 80 140" className="h-28 w-16" aria-hidden>
              <CandleMark x={40} w={30} o={k.o} h={92} l={14} c={k.c} y={y} />
              <text x="66" y={y(k.c) + 4} fontSize="11" fontWeight="700" fill={C_INK}>종</text>
              <text x="66" y={y(k.o) + 4} fontSize="11" fontWeight="700" fill={C_INK}>시</text>
            </svg>
            <p className={`mt-2 font-display text-xl ${k.text}`}>{k.name}</p>
            <p className="whitespace-nowrap text-sm font-bold">{k.rule}</p>
            <p className="text-center text-xs text-ink/70">{k.note}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 rounded-xl bg-[#eeeeea] px-4 py-2.5 text-center text-sm">
        미국 등 해외 차트는 <b className="text-[#1f8a4c]">오름을 초록</b>, <b className="text-rise">내림을 빨강</b>으로 그리는 경우가 많다
      </p>
    </div>
  );
}

/* ---------- 꼬리와 몸통 모양 ---------- */

function CandleShapesFigure() {
  const y = (p: number) => 8 + (100 - p) * 1.04;
  const shapes = [
    { name: "긴 양봉", o: 18, h: 94, l: 12, c: 90, note: "하루 내내 사려는 힘이 강했다" },
    { name: "긴 위꼬리", o: 30, h: 95, l: 24, c: 44, note: "크게 올랐다가 팔자에 밀려 내려왔다" },
    { name: "긴 아래꼬리", o: 70, h: 82, l: 8, c: 78, note: "크게 떨어졌다가 사자가 받쳐 올렸다" },
    { name: "도지", o: 52, h: 82, l: 20, c: 52, note: "시가와 종가가 같다. 사자와 팔자가 팽팽했다" },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {shapes.map((k) => (
        <li key={k.name} className="flex flex-col items-center rounded-2xl border-2 border-ink bg-white px-3 py-4">
          <svg viewBox="0 0 60 116" className="h-24 w-12" aria-hidden>
            <CandleMark x={30} w={24} o={k.o} h={k.h} l={k.l} c={k.c} y={y} />
          </svg>
          <p className="mt-2 font-display text-lg">{k.name}</p>
          <p className="mt-1 break-keep text-center text-xs leading-relaxed text-ink/70">{k.note}</p>
        </li>
      ))}
    </ul>
  );
}

/* ---------- 일봉 다섯 개 = 주봉 하나 ---------- */

function CandleMergeFigure() {
  const days = [
    { d: "월", o: 10000, h: 10300, l: 9900, c: 10200 },
    { d: "화", o: 10200, h: 10400, l: 10100, c: 10150 },
    { d: "수", o: 10150, h: 10600, l: 10100, c: 10550 },
    { d: "목", o: 10550, h: 10700, l: 10350, c: 10400 },
    { d: "금", o: 10400, h: 10650, l: 10300, c: 10600 },
  ];
  const week = { o: 10000, h: 10700, l: 9900, c: 10600 };
  const y = (p: number) => 14 + ((10800 - p) / 1000) * 170;
  return (
    <div>
      <svg viewBox="0 0 380 216" className="mx-auto w-full max-w-lg" role="img" aria-label="월요일부터 금요일까지 일봉 다섯 개를 합치면 시가 10,000원, 고가 10,700원, 저가 9,900원, 종가 10,600원인 주봉 하나가 된다">
        <rect x="8" y="4" width="214" height="190" rx="12" fill="#fbf7ef" stroke={C_INK} strokeOpacity="0.2" />
        {days.map((k, i) => (
          <g key={k.d}>
            <CandleMark x={36 + i * 40} w={20} o={k.o} h={k.h} l={k.l} c={k.c} y={y} />
            <text x={36 + i * 40} y="210" fontSize="12" textAnchor="middle" fill="#6b6560">{k.d}</text>
          </g>
        ))}
        <text x="252" y="108" fontSize="26" fontWeight="700" textAnchor="middle" fill={C_INK} fillOpacity="0.4">→</text>
        <rect x="282" y="4" width="90" height="190" rx="12" fill="#ffe3de" stroke={C_INK} strokeOpacity="0.2" />
        <CandleMark x={327} w={36} {...week} y={y} />
        <text x="327" y="210" fontSize="12" fontWeight="700" textAnchor="middle" fill={C_INK}>주봉</text>
      </svg>
      <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
        <li><b>시가</b> 10,000원 <span className="text-muted">= 월요일 시가</span></li>
        <li><b>종가</b> 10,600원 <span className="text-muted">= 금요일 종가</span></li>
        <li><b>고가</b> 10,700원 <span className="text-muted">= 한 주의 가장 높은 값 (목)</span></li>
        <li><b>저가</b> 9,900원 <span className="text-muted">= 한 주의 가장 낮은 값 (월)</span></li>
      </ul>
    </div>
  );
}

/* ---------- 거래량은 한 번만 센다 ---------- */

function VolumeTradeFigure() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Tile label="팔려는 사람" value={<span className="text-fall">300주 팔자</span>} tone="fall" />
        <Op char="+" />
        <Tile label="사려는 사람" value={<span className="text-rise">300주 사자</span>} tone="rise" />
        <Op char="=" />
        <Tile label="거래량" value="300주" tone="dark">
          <p className="mt-1 text-xs text-white/70">600주가 아니다</p>
        </Tile>
      </div>
      <p className="rounded-xl bg-[#eeeeea] px-4 py-2.5 text-center text-sm">
        한 번 거래에는 반드시 파는 쪽과 사는 쪽이 있다. 그래서 <b>산 주식 수와 판 주식 수는 언제나 같다</b>
      </p>
    </div>
  );
}

/* ---------- 거래량 vs 거래대금 ---------- */

function VolumeAmountFigure() {
  const rows = [
    { name: "G 종목", price: "1,000원", vol: "500만 주", amount: "50억 원" },
    { name: "H 종목", price: "50만 원", vol: "1만 주", amount: "50억 원" },
  ];
  return (
    <div className="space-y-5">
      {rows.map((r) => (
        <div key={r.name}>
          <p className="mb-2 text-sm font-bold">{r.name}</p>
          <div className="flex flex-col items-stretch gap-2 sm:flex-row">
            <Tile label="주가" value={r.price} />
            <Op char="×" />
            <Tile label="거래량" value={r.vol} />
            <Op char="=" />
            <Tile label="거래대금" value={r.amount} tone="dark" />
          </div>
        </div>
      ))}
      <p className="rounded-xl bg-[#eeeeea] px-4 py-2.5 text-center text-sm">
        거래량은 500배 차이지만 <b>오간 돈은 똑같이 50억 원</b>
      </p>
    </div>
  );
}

/* ---------- 평소보다 몇 배 ---------- */

function VolumeSpikeFigure() {
  // 단위: 만 주. 마지막 날이 평소의 5배
  const days = [9, 11, 10, 8, 12, 10, 9, 11, 10, 50];
  const AVG = 10;
  const MAX = 55;
  const H = 150;
  const y = (v: number) => H - (v / MAX) * H;
  return (
    <div>
      <svg viewBox="0 0 360 190" className="mx-auto w-full max-w-lg" role="img" aria-label="평소 10만 주 안팎이던 거래량이 마지막 날 50만 주로 다섯 배 늘어난 막대그래프">
        {days.map((v, i) => {
          const x = 20 + i * 32;
          const last = i === days.length - 1;
          return (
            <g key={i}>
              <rect x={x} y={y(v) + 10} width="22" height={(v / MAX) * H} rx="3" fill={last ? C_RISE : "#d8d2c6"} stroke={C_INK} strokeWidth={last ? 2 : 1} />
              <text x={x + 11} y="182" fontSize="11" textAnchor="middle" fill="#6b6560">{last ? "오늘" : i + 1}</text>
            </g>
          );
        })}
        <line x1="14" x2="346" y1={y(AVG) + 10} y2={y(AVG) + 10} stroke={C_FALL} strokeWidth="2" strokeDasharray="6 4" />
        <line x1="16" x2="36" y1="16" y2="16" stroke={C_FALL} strokeWidth="2" strokeDasharray="6 4" />
        <text x="42" y="20" fontSize="12" fontWeight="700" fill={C_FALL}>평소(평균) 10만 주</text>
        <text x="296" y="44" fontSize="13" fontWeight="700" textAnchor="end" fill={C_RISE}>오늘 50만 주 → 평소의 5배</text>
      </svg>
    </div>
  );
}

/* ---------- 가격 × 거래량 네 칸 ---------- */

function VolumeMatrixFigure() {
  const cells = [
    { price: "up", vol: "up", title: "힘이 실린 오름", text: "사려는 사람이 몰리며 값이 오른다" },
    { price: "up", vol: "down", title: "힘이 약한 오름", text: "값은 올랐지만 따라 사는 사람이 적다" },
    { price: "down", vol: "up", title: "팔자가 몰린 내림", text: "많은 사람이 앞다퉈 팔며 값이 내린다" },
    { price: "down", vol: "down", title: "관심이 식은 내림", text: "거래가 줄어든 채 값이 조금씩 내린다" },
  ] as const;
  return (
    <div>
      <div className="mb-2 grid grid-cols-[52px_1fr_1fr] gap-2 text-center text-xs font-bold text-muted sm:grid-cols-[64px_1fr_1fr]">
        <span />
        <span>거래량 많음 ▮▮▮</span>
        <span>거래량 적음 ▮</span>
      </div>
      {(["up", "down"] as const).map((p) => (
        <div key={p} className="mb-2 grid grid-cols-[52px_1fr_1fr] gap-2 sm:grid-cols-[64px_1fr_1fr]">
          <span className={`flex items-center justify-center whitespace-nowrap text-sm font-bold ${p === "up" ? "text-rise" : "text-fall"}`}>
            주가 {p === "up" ? "▲" : "▼"}
          </span>
          {cells
            .filter((c) => c.price === p)
            .map((c) => (
              <div
                key={c.title}
                className={`rounded-xl border-2 border-ink p-3 ${c.vol === "up" ? (p === "up" ? "bg-rise-soft" : "bg-fall-soft") : "bg-white"}`}
              >
                <p className={`break-keep text-sm font-bold ${p === "up" ? "text-rise" : "text-fall"}`}>{c.title}</p>
                <p className="mt-1 break-keep text-xs leading-relaxed text-ink/75">{c.text}</p>
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}

/* ---------- 이동평균 계산 ---------- */

const MA20_COLOR = "#f59e0b";
const MA60_COLOR = "#10b981";

function MaCalcFigure() {
  const closes = [10000, 10200, 10400, 10100, 10300];
  return (
    <div className="space-y-4">
      <p className="text-sm font-bold">최근 5일 종가</p>
      <ol className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {closes.map((c, i) => (
          <li key={i} className="rounded-xl border-2 border-ink bg-white px-1 py-2 text-center">
            <p className="text-[11px] text-muted">{i + 1}일</p>
            <p className="whitespace-nowrap font-display text-[15px] tabular-nums sm:text-lg">{c.toLocaleString("ko-KR")}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Tile label="5일 종가 합계" value="51,000원" />
        <Op char="÷" />
        <Tile label="날짜 수" value="5" />
        <Op char="=" />
        <Tile label="5일 이동평균" value="10,200원" tone="dark" />
      </div>
    </div>
  );
}

/* ---------- 하루씩 밀며 다시 계산 ---------- */

function MaSlideFigure() {
  const closes = [10000, 10200, 10400, 10100, 10300, 10500];
  const windows = [
    { from: 0, avg: "10,200원", label: "5일째 평균" },
    { from: 1, avg: "10,300원", label: "6일째 평균" },
  ];
  return (
    <div className="space-y-4">
      {windows.map((w, k) => (
        <div key={w.label}>
          <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
            {closes.map((c, i) => {
              const inWin = i >= w.from && i < w.from + 5;
              const isNew = k === 1 && i === 5;
              const isOut = k === 1 && i === 0;
              return (
                <div
                  key={i}
                  className={`rounded-lg border-2 px-0.5 py-1.5 text-center ${
                    inWin ? (isNew ? "border-ink bg-rise-soft" : "border-ink bg-white") : "border-dashed border-ink/25 bg-transparent text-ink/35"
                  }`}
                >
                  <p className="text-[10px] text-muted">{i + 1}일</p>
                  <p className={`whitespace-nowrap text-[11px] font-bold tabular-nums sm:text-sm ${isOut ? "line-through" : ""}`}>{c.toLocaleString("ko-KR")}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-1.5 text-sm">
            <span className="text-muted">{w.label}</span> <b className="tabular-nums">{w.avg}</b>
            {k === 1 && <span className="ml-1 text-xs text-muted">· 1일을 빼고 6일을 넣었다</span>}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ---------- 주가와 20일선·60일선 ---------- */

/** 오르다가 꺾이는 가상의 주가 120일치 */
function samplePrices(): number[] {
  return Array.from({ length: 120 }, (_, t) => {
    const trend = t < 85 ? 100 + t * 0.6 : 151 - (t - 85) * 1.4;
    return trend + 3 * Math.sin(t * 0.8) + 2 * Math.sin(t * 2.1);
  });
}

function sma(values: number[], end: number, period: number): number {
  let sum = 0;
  for (let i = end - period + 1; i <= end; i++) sum += values[i];
  return sum / period;
}

function MaLinesFigure() {
  const p = samplePrices();
  const start = 60;
  const idx = Array.from({ length: p.length - start }, (_, k) => start + k);
  const series = {
    price: idx.map((i) => p[i]),
    ma20: idx.map((i) => sma(p, i, 20)),
    ma60: idx.map((i) => sma(p, i, 60)),
  };
  const all = [...series.price, ...series.ma20, ...series.ma60];
  const lo = Math.min(...all) - 2;
  const hi = Math.max(...all) + 2;
  const W = 360;
  const H = 180;
  const x = (k: number) => 10 + (k / (idx.length - 1)) * (W - 20);
  const y = (v: number) => 10 + ((hi - v) / (hi - lo)) * (H - 20);
  const path = (vs: number[]) => vs.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="오르다 꺾이는 주가와 20일선, 60일선. 20일선은 주가를 빨리 따라가고 60일선은 느리게 따라간다">
        <path d={path(series.price)} fill="none" stroke={C_INK} strokeWidth="1.5" strokeOpacity="0.55" />
        <path d={path(series.ma60)} fill="none" stroke={MA60_COLOR} strokeWidth="3" />
        <path d={path(series.ma20)} fill="none" stroke={MA20_COLOR} strokeWidth="3" />
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-bold">
        <li className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-ink/55" />주가</li>
        <li className="flex items-center gap-1.5"><span className="h-1 w-5 rounded" style={{ background: MA20_COLOR }} />20일선 · 빠르게 따라감</li>
        <li className="flex items-center gap-1.5"><span className="h-1 w-5 rounded" style={{ background: MA60_COLOR }} />60일선 · 느리게 따라감</li>
      </ul>
    </div>
  );
}

/* ---------- 골든크로스와 데드크로스 ---------- */

function MaCrossFigure() {
  const N = 120;
  const W = 360;
  const H = 190;
  const longV = (u: number) => 0.5 + 0.12 * Math.sin(Math.PI * u);
  const shortV = (u: number) => 0.5 + 0.34 * Math.sin(2 * Math.PI * u - 1.2);
  const x = (u: number) => 14 + u * (W - 28);
  const y = (v: number) => 20 + (1 - v) * (H - 40);
  const us = Array.from({ length: N + 1 }, (_, i) => i / N);
  const path = (f: (u: number) => number) => us.map((u, i) => `${i ? "L" : "M"}${x(u).toFixed(1)} ${y(f(u)).toFixed(1)}`).join(" ");
  const crosses: { u: number; type: "golden" | "dead" }[] = [];
  for (let i = 1; i <= N; i++) {
    const a = shortV(us[i - 1]) - longV(us[i - 1]);
    const b = shortV(us[i]) - longV(us[i]);
    if (a <= 0 && b > 0) crosses.push({ u: us[i], type: "golden" });
    if (a >= 0 && b < 0) crosses.push({ u: us[i], type: "dead" });
  }
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="짧은 이동평균선이 긴 선을 아래에서 위로 뚫는 골든크로스와, 위에서 아래로 뚫는 데드크로스">
        <path d={path(longV)} fill="none" stroke={MA60_COLOR} strokeWidth="3" />
        <path d={path(shortV)} fill="none" stroke={MA20_COLOR} strokeWidth="3" />
        {crosses.map((c) => {
          const cx = x(c.u);
          const cy = y(longV(c.u));
          const golden = c.type === "golden";
          return (
            <g key={c.u}>
              <circle cx={cx} cy={cy} r="9" fill="white" stroke={golden ? C_RISE : C_FALL} strokeWidth="3" />
              <text x={cx + 14} y={golden ? cy + 30 : cy - 16} fontSize="13" fontWeight="700" textAnchor="start" fill={golden ? C_RISE : C_FALL}>
                {golden ? "골든크로스" : "데드크로스"}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-bold">
        <li className="flex items-center gap-1.5"><span className="h-1 w-5 rounded" style={{ background: MA20_COLOR }} />짧은 선 (20일선)</li>
        <li className="flex items-center gap-1.5"><span className="h-1 w-5 rounded" style={{ background: MA60_COLOR }} />긴 선 (60일선)</li>
      </ul>
    </div>
  );
}

/* ---------- RSI 계산 ---------- */

function RsiCalcFigure() {
  // 14일 동안의 전일 대비 변화(원). 오른 폭 합 1,400, 내린 폭 합 600
  const diffs = [200, -100, 100, 250, -50, 150, -150, 200, 100, -100, 250, -150, 150, -50];
  const MAX = 260;
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold">최근 14일, 전날보다 오르고 내린 폭</p>
        <div className="relative grid h-36 items-center gap-0.5 sm:gap-1" style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }} role="img" aria-label="14일 중 8일은 오르고 6일은 내린 막대그래프">
          <div className="absolute inset-x-0 top-1/2 h-0.5 bg-ink/60" />
          {diffs.map((d, i) => (
            <div key={i} className="relative h-full">
              <div
                className={`absolute inset-x-0 rounded-sm border border-ink ${d > 0 ? "bg-rise" : "bg-fall"}`}
                style={d > 0 ? { bottom: "50%", height: `${(d / MAX) * 50}%` } : { top: "50%", height: `${(-d / MAX) * 50}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-muted">
          <span>14일 전</span>
          <span>오늘</span>
        </div>
      </div>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Tile label="오른 폭 합계" value={<span className="text-rise">1,400원</span>} tone="rise" />
        <Op char="÷" />
        <Tile label="오른 폭 + 내린 폭" value="1,400 + 600원" />
        <Op char="=" />
        <Tile label="RSI" value="70" tone="dark">
          <p className="mt-1 text-xs text-white/70">움직임의 70%가 오름</p>
        </Tile>
      </div>
    </div>
  );
}

/* ---------- RSI 눈금 ---------- */

function RsiGaugeFigure() {
  const zones = [
    { from: 0, to: 30, label: "침체", note: "단기간에 많이 내렸다", tone: "bg-fall-soft", text: "text-fall" },
    { from: 30, to: 70, label: "보통", note: "과열도 침체도 아니다", tone: "bg-white", text: "text-ink" },
    { from: 70, to: 100, label: "과열", note: "단기간에 많이 올랐다", tone: "bg-rise-soft", text: "text-rise" },
  ];
  return (
    <div>
      <div className="flex h-14 overflow-hidden rounded-xl border-2 border-ink">
        {zones.map((z, i) => (
          <div
            key={z.label}
            className={`flex flex-col items-center justify-center ${z.tone} ${i ? "border-l-2 border-ink" : ""}`}
            style={{ width: `${z.to - z.from}%` }}
          >
            <span className={`font-display text-lg leading-none ${z.text}`}>{z.label}</span>
          </div>
        ))}
      </div>
      <div className="relative mt-1 h-4 text-[11px] font-bold tabular-nums text-muted">
        {[0, 30, 70, 100].map((v) => (
          <span key={v} className="absolute -translate-x-1/2" style={{ left: `${v}%` }}>
            {v}
          </span>
        ))}
      </div>
      <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-3">
        {zones.map((z) => (
          <li key={z.label} className={`rounded-lg px-3 py-2 ${z.tone} border border-ink/15`}>
            <b className={z.text}>{z.label}</b> <span className="text-muted">({z.from}~{z.to})</span>
            <p className="text-xs text-ink/75">{z.note}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- 과열이 이어지는 오름세 ---------- */

function RsiStayFigure() {
  // 꾸준히 오르다 멈추는 가상의 주가 80일치
  const prices = Array.from({ length: 80 }, (_, t) => {
    const trend = t < 55 ? 100 + t * 0.9 : 149.5 - (t - 55) * 0.3;
    return trend + 0.7 * Math.sin(t * 1.3) + 0.4 * Math.sin(t * 3.1);
  });
  const start = 20;
  const idx = Array.from({ length: prices.length - start }, (_, k) => start + k);
  const rsis = idx.map((i) => rsi(prices.slice(0, i + 1)) ?? 50);
  const W = 360;
  const x = (k: number) => 10 + (k / (idx.length - 1)) * (W - 20);
  const pv = idx.map((i) => prices[i]);
  const lo = Math.min(...pv);
  const hi = Math.max(...pv);
  const yp = (v: number) => 10 + ((hi - v) / (hi - lo)) * 90;
  const yr = (v: number) => 130 + ((100 - v) / 100) * 80;
  const line = (vals: number[], y: (v: number) => number) => vals.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} 222`} className="w-full" role="img" aria-label="주가가 꾸준히 오르는 동안 RSI가 70 위에 오래 머무는 모습">
      <text x="12" y="10" fontSize="11" fontWeight="700" fill="#6b6560">주가</text>
      <path d={line(pv, yp)} fill="none" stroke={C_INK} strokeWidth="2" />
      <rect x="10" y={yr(100)} width={W - 20} height={yr(70) - yr(100)} fill="#ffe3de" />
      <rect x="10" y={yr(30)} width={W - 20} height={yr(0) - yr(30)} fill="#e3ebff" />
      <rect x="10" y={yr(100)} width={W - 20} height={yr(0) - yr(100)} fill="none" stroke={C_INK} strokeOpacity="0.25" />
      <text x={W - 14} y={yr(70) - 4} fontSize="10" fontWeight="700" textAnchor="end" fill={C_RISE}>70 과열</text>
      <text x={W - 14} y={yr(0) - 4} fontSize="10" fontWeight="700" textAnchor="end" fill={C_FALL}>30 침체</text>
      <text x="12" y="124" fontSize="11" fontWeight="700" fill="#6b6560">RSI</text>
      <path d={line(rsis, yr)} fill="none" stroke="#5b3fa8" strokeWidth="2.5" />
    </svg>
  );
}

/* ---------- 다이버전스 ---------- */

function RsiDivergenceFigure() {
  // 손으로 그린 개념도: 주가 고점은 높아지고 RSI 고점은 낮아진다
  const price = [[10, 90], [60, 40], [100, 70], [160, 25], [210, 60], [260, 15], [300, 45], [350, 55]];
  const rsiPts = [[10, 190], [60, 128], [100, 165], [160, 140], [210, 168], [260, 152], [300, 180], [350, 186]];
  const path = (pts: number[][]) => pts.map(([px, py], i) => `${i ? "L" : "M"}${px} ${py}`).join(" ");
  return (
    <div>
      <svg viewBox="0 0 360 210" className="w-full" role="img" aria-label="주가 고점은 점점 높아지는데 RSI 고점은 점점 낮아지는 다이버전스">
        <text x="10" y="12" fontSize="11" fontWeight="700" fill="#6b6560">주가</text>
        <path d={path(price)} fill="none" stroke={C_INK} strokeWidth="2.5" />
        <line x1="60" y1="40" x2="260" y2="15" stroke={C_RISE} strokeWidth="2" strokeDasharray="5 4" />
        <text x="72" y="16" fontSize="12" fontWeight="700" fill={C_RISE}>고점 ▲ 높아짐</text>
        <line x1="10" x2="350" y1="110" y2="110" stroke={C_INK} strokeOpacity="0.15" />
        <text x="10" y="124" fontSize="11" fontWeight="700" fill="#6b6560">RSI</text>
        <path d={path(rsiPts)} fill="none" stroke="#5b3fa8" strokeWidth="2.5" />
        <line x1="60" y1="128" x2="260" y2="152" stroke={C_FALL} strokeWidth="2" strokeDasharray="5 4" />
        <text x="72" y="204" fontSize="12" fontWeight="700" fill={C_FALL}>고점 ▼ 낮아짐</text>
        {[[60, 40], [160, 25], [260, 15], [60, 128], [160, 140], [260, 152]].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" fill="white" stroke={C_INK} strokeWidth="2" />
        ))}
      </svg>
      <p className="mt-2 rounded-xl bg-[#eeeeea] px-4 py-2.5 text-center text-sm">
        값은 더 오르는데 <b>오르는 힘은 약해지는</b> 모습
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
  "stock-slices": SlicesFigure,
  "stock-funding": FundingFigure,
  "stock-rights": RightsFigure,
  "stock-tug": TugFigure,
  "stock-dividend": DividendFigure,
  "cap-compare": CapCompareFigure,
  "cap-daily": CapDailyFigure,
  "cap-split": CapSplitFigure,
  "cap-tiers": CapTiersFigure,
  "cap-weight": CapWeightFigure,
  "per-shop": PerShopFigure,
  "per-formula": PerFormulaFigure,
  "per-compare": PerCompareFigure,
  "pbr-balance": PbrBalanceFigure,
  "pbr-scale": PbrScaleFigure,
  "candle-anatomy": CandleAnatomyFigure,
  "candle-colors": CandleColorsFigure,
  "candle-shapes": CandleShapesFigure,
  "candle-merge": CandleMergeFigure,
  "volume-trade": VolumeTradeFigure,
  "volume-amount": VolumeAmountFigure,
  "volume-spike": VolumeSpikeFigure,
  "volume-matrix": VolumeMatrixFigure,
  "ma-calc": MaCalcFigure,
  "ma-slide": MaSlideFigure,
  "ma-lines": MaLinesFigure,
  "ma-cross": MaCrossFigure,
  "rsi-calc": RsiCalcFigure,
  "rsi-gauge": RsiGaugeFigure,
  "rsi-stay": RsiStayFigure,
  "rsi-divergence": RsiDivergenceFigure,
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
