import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TOPICS, topicBySlug, type Topic } from "@/lib/study/topics";
import { Choki } from "../../_components/Choki";
import { NewsTag } from "../../_components/ui";
import { ArticleToc } from "./ArticleToc";
import { Figure } from "./figures";
import { RippleMap } from "./RippleMap";

export const metadata: Metadata = { title: "촉이의 경제교실" };

export function generateStaticParams() {
  return TOPICS.map((t) => ({ slug: t.slug }));
}

export default function TopicPage(props: PageProps<"/study/[slug]">) {
  return (
    <Suspense fallback={null}>
      <TopicLoader params={props.params} />
    </Suspense>
  );
}

async function TopicLoader({ params }: { params: PageProps<"/study/[slug]">["params"] }) {
  const topic = topicBySlug((await params).slug);
  if (!topic) notFound();
  return <Article t={topic} />;
}

function Article({ t }: { t: Topic }) {
  return (
    <article className="mx-auto max-w-[1240px]">
      <Link href="/study" className="text-sm text-muted hover:text-news">
        ← 경제교실로
      </Link>

      {/* 기사 머리 */}
      <header className="mt-4 border-b-2 border-ink pb-6">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <NewsTag>경제교실</NewsTag>
          <span className="font-bold text-news">{t.chapter}</span>
          <span className="text-muted">· {t.title}</span>
        </p>
        <h1 className="mt-3 font-display text-[32px] leading-tight md:text-[44px]">{t.headline}</h1>
        <p className="mt-3 text-lg leading-relaxed text-ink/75 md:text-xl">{t.deck}</p>
        <div className="mt-5 flex items-center gap-3">
          <Choki mood="default" size={44} effects={false} className="rounded-full border-2 border-ink bg-desk-soft" />
          <div className="text-sm">
            <p className="font-bold">촉이 기자</p>
            <p className="text-muted">촉보 경제교실 · 읽는 시간 {t.minutes}분</p>
          </div>
        </div>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)_260px] lg:gap-8 xl:gap-10">
        {/* 왼쪽 칸: 목차와 읽은 양 */}
        <ArticleToc articleId="article-body" items={t.sections.map((s, i) => ({ id: `sec-${i}`, heading: s.heading }))} />

        {/* 본문 */}
        <div id="article-body" className="min-w-0 text-[17px] leading-[1.85]">
          <p className="font-bold">{t.lead}</p>

          <blockquote className="my-7 flex items-center gap-4 rounded-[18px] border-2 border-ink bg-desk px-5 py-4 text-white">
            <Choki mood="happy" size={56} effects={false} className="shrink-0" />
            <p className="font-display text-[20px] leading-snug md:text-[22px]">“{t.quote}”</p>
          </blockquote>

          {t.sections.map((s, i) => (
            <section key={s.heading} id={`sec-${i}`} className="mt-10 scroll-mt-6">
              <h2 className="border-l-[6px] border-news pl-3 font-display text-[24px] leading-snug md:text-[26px]">{s.heading}</h2>
              <div className="mt-4 space-y-4">
                {s.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              {s.figure && (
                <Figure id={s.figure} caption={s.caption}>
                  {s.figure === "ripple" && <RippleMap subject={t.title} up={t.ripple.up} down={t.ripple.down} />}
                </Figure>
              )}
            </section>
          ))}

          <p className="mt-12 border-t border-dashed border-line pt-4 text-xs text-muted">
            촉보 경제교실은 일반 경제 상식을 쉽게 풀어 쓴 참고용 학습 기사이며 투자 권유가 아닙니다.
          </p>
        </div>

        {/* 오른쪽 칸: 한눈에 보기 + 관련 개념 */}
        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-[18px] border-2 border-ink bg-white p-5 shadow-pop">
            <p className="flex items-center gap-2 font-display text-xl">
              <Choki mood="calm" size={28} effects={false} />
              한눈에 보기
            </p>
            <ol className="mt-3 space-y-2.5">
              {t.summary.map((x, i) => (
                <li key={x} className="flex gap-2.5 text-sm leading-relaxed">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-news text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                  {x}
                </li>
              ))}
            </ol>
          </div>

          <div>
            <p className="mb-2 border-b-2 border-ink pb-1.5 font-display text-lg">관련 개념</p>
            <ul>
              {t.related.map((r) => {
                const ready = TOPICS.find((x) => x.title === r);
                return (
                  <li key={r} className="flex items-center justify-between border-b border-dashed border-line py-2.5 text-sm">
                    {ready ? (
                      <Link href={`/study/${ready.slug}`} className="font-bold hover:text-news">
                        {r}
                      </Link>
                    ) : (
                      <>
                        <span className="text-ink/70">{r}</span>
                        <span className="text-xs text-muted">준비 중</span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>
    </article>
  );
}
