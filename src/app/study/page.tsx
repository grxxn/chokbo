import type { Metadata } from "next";
import Link from "next/link";
import { CHAPTERS, TOPICS } from "@/lib/study/topics";
import { Choki } from "../_components/Choki";
import { Bubble, NewsTag, SectionTitle } from "../_components/ui";

export const metadata: Metadata = { title: "촉이의 경제교실" };

/** 단원마다 카드뉴스 색 (진한 배경은 열린 기사, 옅은 배경은 취재 중) */
const CHAPTER_COLOR: Record<string, { strong: string; soft: string; ink: string }> = {
  "돈의 값": { strong: "#e8553d", soft: "#ffe3de", ink: "#a3301c" },
  "물가와 환율": { strong: "#f2b536", soft: "#fdf1d2", ink: "#7a5a00" },
  경기: { strong: "#1f44a8", soft: "#e3ebff", ink: "#1f44a8" },
  "주식 기초": { strong: "#2f5d50", soft: "#e2efe9", ink: "#2f5d50" },
  "차트 읽기": { strong: "#5b3fa8", soft: "#ece6fa", ink: "#5b3fa8" },
  "내 돈 관리": { strong: "#0f7c8c", soft: "#dff3f5", ink: "#0f6370" },
};
const FALLBACK = { strong: "#1f2a44", soft: "#eeeeea", ink: "#1f2a44" };

export default function StudyPage() {
  return (
    <div className="space-y-10">
      <section className="flex flex-col items-center gap-6 rounded-[28px] border-2 border-ink bg-[#2f5d50] px-5 pt-6 md:flex-row md:items-end md:gap-8 md:px-9 md:pt-8">
        <div className="flex shrink-0 flex-col items-center">
          <Choki mood="happy" size={150} label="경제 기사를 쓰는 촉이" />
          <div className="-mt-5 h-5 w-[190px] rounded-t-lg bg-[#24483e]" aria-hidden />
        </div>
        <Bubble className="mb-6 w-full min-w-0 md:mb-8 md:flex-1">
          <p className="flex items-center gap-2 text-sm text-muted">
            <NewsTag>경제교실</NewsTag>
            촉이 기자의 경제 기초 리포트
          </p>
          <h1 className="mt-3 font-display text-[26px] leading-snug md:text-[32px]">
            오늘의 취재 주제는 &apos;경제 기초&apos;예요.
            <br />
            촉이가 발로 뛰어 그림 기사로 정리했어요.
          </h1>
        </Bubble>
      </section>

      {CHAPTERS.map((c, i) => {
        const color = CHAPTER_COLOR[c.name] ?? FALLBACK;
        const ready = TOPICS.filter((t) => t.chapter === c.name);
        return (
          <section key={c.name}>
            <SectionTitle title={`${i + 1}교시 · ${c.name}`} desc={c.desc} />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {ready.map((t) => (
                <Link
                  key={t.slug}
                  href={`/study/${t.slug}`}
                  aria-label={`${t.title}: ${t.headline}`}
                  className="group relative flex aspect-square flex-col overflow-hidden rounded-[18px] border-2 border-ink p-4 text-white shadow-pop transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#2b2118] sm:p-5"
                  style={{ background: color.strong }}
                >
                  <Symbol char={t.symbol} className="text-white/15" />
                  <span className="relative self-start rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold sm:text-xs" style={{ color: color.ink }}>
                    {t.title}
                  </span>
                  <p className="relative mt-auto break-keep font-display text-[19px] leading-snug sm:pr-12 sm:text-[24px]">{t.headline}</p>
                  <Choki mood="default" size={44} effects={false} className="absolute bottom-3 right-3 hidden opacity-90 sm:block" />
                </Link>
              ))}
              {c.upcoming.map((u) => (
                <div
                  key={u.title}
                  className="relative flex aspect-square flex-col overflow-hidden rounded-[18px] border-2 border-dashed border-ink/25 p-4 sm:p-5"
                  style={{ background: color.soft }}
                >
                  <Symbol char={u.symbol} className="opacity-[0.08]" style={{ color: color.ink }} />
                  <span className="relative flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-[11px] font-bold sm:text-xs" style={{ color: color.ink }}>
                      {u.title}
                    </span>
                    <span className="rounded border border-ink/20 px-1.5 text-[11px] text-ink/45">취재 중</span>
                  </span>
                  <p className="relative mt-auto break-keep font-display text-[19px] leading-snug text-ink/45 sm:text-[24px]">{u.question}</p>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <p className="text-xs text-muted">경제교실은 일반 상식을 쉽게 풀어 쓴 참고용 학습 기사예요. 실제 시장은 여러 요인이 함께 움직여요.</p>
    </div>
  );
}

/** 카드 오른쪽 위에 크게 깔리는 기호 */
function Symbol({ char, className = "", style }: { char: string; className?: string; style?: React.CSSProperties }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute -right-2 -top-6 select-none font-display text-[150px] leading-none sm:text-[180px] ${className}`}
      style={style}
    >
      {char}
    </span>
  );
}
