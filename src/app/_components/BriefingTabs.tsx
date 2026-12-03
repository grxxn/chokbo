"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { StockOverview } from "@/lib/data/queries";
import { StockTable } from "./StockTable";

export interface BriefingTab {
  key: string;
  label: string;
  /** 표 위에 보여 줄 한 줄 설명 */
  desc: string;
  /** 오른쪽 작은 글씨 (기준일 등) */
  aside?: string;
  stocks: StockOverview[];
}

/** 국내 주식과 해외주식 ETF 브리핑을 한 칸에서 탭으로 바꿔 본다 */
export function BriefingTabs({ tabs }: { tabs: BriefingTab[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const tab = tabs[active];

  // 화살표 키로 탭 이동 (WAI-ARIA 탭 패턴)
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + tabs.length) % tabs.length;
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="rounded-[18px] border-2 border-ink bg-white shadow-pop">
      <div role="tablist" aria-label="종목 브리핑" className="flex gap-1 border-b-2 border-ink px-3 pt-3 md:px-5" onKeyDown={onKey}>
        {tabs.map((t, i) => {
          const on = i === active;
          return (
            <button
              key={t.key}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              id={`${id}-tab-${t.key}`}
              aria-selected={on}
              aria-controls={`${id}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i)}
              className={`-mb-0.5 flex items-center gap-2 rounded-t-xl border-2 px-4 py-2.5 font-display text-lg transition ${
                on ? "border-ink border-b-white bg-white" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-2 py-0.5 font-sans text-xs font-bold ${on ? "bg-news text-white" : "bg-page text-muted"}`}>
                {t.stocks.length}
              </span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab.key}`} className="px-3 pb-4 pt-4 md:px-5">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm text-muted">{tab.desc}</p>
          {tab.aside && <p className="text-xs text-muted">{tab.aside}</p>}
        </div>
        <StockTable key={tab.key} stocks={tab.stocks} />
      </div>
    </div>
  );
}
