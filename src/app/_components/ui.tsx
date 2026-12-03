import type { ReactNode } from "react";
import { OPINION_LABEL, SIGNAL_LABEL, formatChange, formatProb, type SignalKey, type Tone } from "@/lib/view/format";
import { Choki, SIGNAL_MOOD, type Mood } from "./Choki";

/** 두꺼운 테두리와 그림자를 가진 카드 (뉴스 스티커 느낌) */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[18px] border-2 border-ink bg-white p-5 shadow-pop md:p-6 ${className}`}>{children}</div>;
}

/** 섹션 제목 + 한 줄 설명. 무엇을 보여 주는 칸인지 먼저 말한다 */
export function SectionTitle({ title, desc, aside }: { title: ReactNode; desc?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-[26px] leading-tight">{title}</h2>
        {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
      </div>
      {aside && <div className="shrink-0 text-xs text-muted">{aside}</div>}
    </div>
  );
}

/** 말풍선. 왼쪽 꼬리는 넓은 화면에서만 보인다 (좁으면 캐릭터가 위에 있어서) */
export function Bubble({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative rounded-[22px] border-2 border-ink bg-white px-5 py-5 text-ink md:px-7 md:py-6 ${className}`}>
      <span
        aria-hidden
        className="absolute -left-[11px] top-12 hidden h-[18px] w-[18px] rotate-45 border-b-2 border-l-2 border-ink bg-white md:block"
      />
      {children}
    </div>
  );
}

/** "촉보" 빨간 딱지 */
export function NewsTag({ children = "촉보" }: { children?: ReactNode }) {
  return <span className="rounded bg-news px-2 py-0.5 text-xs font-bold text-white">{children}</span>;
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
  neutral: "bg-[#eeeeea]",
};

export function Change({ value, className = "" }: { value: number | null; className?: string }) {
  const color = value === null || Math.abs(value) < 0.0005 ? "text-muted" : value > 0 ? "text-rise" : "text-fall";
  const arrow = value === null || Math.abs(value) < 0.0005 ? "" : value > 0 ? "▲ " : "▼ ";
  return (
    <span className={`whitespace-nowrap tabular-nums ${color} ${className}`}>
      {arrow}
      {formatChange(value === null ? null : Math.abs(value)).replace("+", "")}
    </span>
  );
}

const SIGNAL_STYLE: Record<SignalKey, string> = {
  add: "bg-rise-soft text-[#a3301c]",
  hold: "bg-[#eeeeea] text-[#3d3f45]",
  reduce: "bg-fall-soft text-fall",
  held: "bg-held-soft text-held",
  none: "bg-[#eeeeea] text-muted",
};

/** 참고 신호 스티커: 촉이 얼굴 + 신호. 판단 보류면 모델이 기운 쪽을 작게 덧붙인다 */
export function SignalChip({
  signal,
  lean,
  size = "sm",
}: {
  signal: SignalKey;
  lean?: { answer: string; prob: number | null } | null;
  size?: "sm" | "lg";
}) {
  const lg = size === "lg";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-bold ${
          lg ? "py-1 pl-1 pr-4 text-base" : "py-0.5 pl-0.5 pr-2.5 text-xs"
        } ${SIGNAL_STYLE[signal]}`}
      >
        <Choki mood={SIGNAL_MOOD[signal]} size={lg ? 34 : 24} effects={false} />
        {SIGNAL_LABEL[signal]}
      </span>
      {signal === "held" && lean && (
        <span className={`whitespace-nowrap text-muted ${lg ? "text-sm" : "text-[11px]"}`}>
          {OPINION_LABEL[lean.answer]} 쪽 {formatProb(lean.prob)}
        </span>
      )}
    </span>
  );
}

export function Keyword({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-full bg-page px-3 py-1 text-sm">#{children}</span>;
}

/** 촉이가 들려주는 메모 카드: "이렇게 봤어요" / "이건 조심해요" */
export function NoteCard({ mood, title, kind, items }: { mood: Mood; title: string; kind: "reason" | "risk"; items: string[] }) {
  return (
    <Card className="flex items-start gap-4">
      <Choki mood={mood} size={64} effects={false} className="mt-1 hidden sm:block" />
      <div className="min-w-0 flex-1">
        <h3 className={`font-display text-[22px] ${kind === "reason" ? "text-accent" : "text-held"}`}>{title}</h3>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-muted">없음</p>
        ) : (
          <ul className="mt-1">
            {items.map((x, i) => (
              <li key={i} className="border-b border-dashed border-line py-2.5 text-[15px] leading-relaxed last:border-0">
                {x}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
