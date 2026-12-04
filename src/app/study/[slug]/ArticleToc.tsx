"use client";

import { useEffect, useState } from "react";

/** 이 높이(px)보다 위로 올라간 소제목을 지금 읽는 곳으로 본다 */
const ACTIVE_OFFSET = 140;

export interface TocItem {
  id: string;
  heading: string;
}

/** 기사를 얼마나 읽었는지(0~1)와 지금 읽는 소제목 */
function useReading(articleId: string, items: TocItem[]) {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const article = document.getElementById(articleId);
      if (article) {
        const rect = article.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        setProgress(total <= 0 ? 1 : Math.min(1, Math.max(0, -rect.top / total)));
      }
      let current: string | null = null;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= ACTIVE_OFFSET) current = it.id;
      }
      // 맨 아래까지 내리면 마지막 소제목이 짧아도 표시되게 한다
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = items.at(-1)?.id ?? current;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [articleId, items]);

  return { progress, active };
}

/** 화면 맨 위 읽은 양 막대 + 넓은 화면 왼쪽 목차 */
export function ArticleToc({ articleId, items }: { articleId: string; items: TocItem[] }) {
  const { progress, active } = useReading(articleId, items);
  const pct = Math.round(progress * 100);

  return (
    <>
      <div
        className="fixed inset-x-0 top-0 z-50 h-1.5 bg-transparent"
        role="progressbar"
        aria-label="기사 읽은 양"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="h-full bg-news transition-[width] duration-150" style={{ width: `${pct}%` }} />
      </div>

      <nav aria-label="기사 목차" className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="font-display text-lg">목차</p>
          <p className="text-xs tabular-nums text-muted">{pct}% 읽음</p>
        </div>
        <div className="mb-4 h-2 rounded-full border-2 border-ink bg-white">
          <div className="h-full rounded-full bg-news transition-[width] duration-150" style={{ width: `${pct}%` }} />
        </div>
        <ol className="border-l-2 border-line">
          {items.map((it, i) => {
            const on = it.id === active;
            return (
              <li key={it.id}>
                <a
                  href={`#${it.id}`}
                  aria-current={on ? "location" : undefined}
                  className={`-ml-[2px] flex gap-2 border-l-2 py-2 pl-3 text-sm leading-snug transition-colors ${
                    on ? "border-news font-bold text-ink" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <span className="tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span>{it.heading}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
