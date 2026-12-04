"use client";

import { useId, useState } from "react";
import type { Chain, Dir } from "@/lib/study/topics";
import { josa } from "@/lib/view/format";

const ARROW: Record<Dir, { mark: string; className: string; word: string }> = {
  up: { mark: "▲", className: "bg-rise-soft text-rise", word: "오름" },
  down: { mark: "▼", className: "bg-fall-soft text-fall", word: "내림" },
};

/** "오르면 / 내리면" 탭으로 바꿔 보는 도미노 파급 지도 */
export function RippleMap({ subject, up, down }: { subject: string; up: Chain[]; down: Chain[] }) {
  const [dir, setDir] = useState<Dir>("up");
  const id = useId();
  const chains = dir === "up" ? up : down;

  return (
    <div>
      <div role="tablist" aria-label={`${subject} 방향`} className="flex gap-1 border-b-2 border-ink">
        {(["up", "down"] as const).map((d) => {
          const on = d === dir;
          return (
            <button
              key={d}
              role="tab"
              id={`${id}-${d}`}
              aria-selected={on}
              aria-controls={`${id}-panel`}
              onClick={() => setDir(d)}
              className={`-mb-0.5 rounded-t-xl border-2 px-4 py-2.5 font-display text-lg transition ${
                on ? "border-ink border-b-white bg-white" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {josa(subject, "이", "가")} {d === "up" ? "오르면" : "내리면"} <span className={d === "up" ? "text-rise" : "text-fall"}>{ARROW[d].mark}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${dir}`} className="space-y-7 pt-5">
        {chains.map((c) => (
          <div key={c.title}>
            <h3 className="mb-2 text-sm font-bold text-muted">{c.title}</h3>
            <ol className="flex flex-col">
              {c.steps.map((s, i) => {
                const a = ARROW[s.dir];
                return (
                  <li key={s.label} className="flex flex-col">
                    {i > 0 && (
                      <span aria-hidden className="ml-[52px] h-4 w-[2px] bg-ink/30" />
                    )}
                    <div className={`flex items-center gap-3 rounded-2xl border-2 border-ink px-3 py-2.5 sm:gap-4 ${i === 0 ? "bg-desk text-white" : "bg-page"}`}>
                      <p className="flex w-[118px] shrink-0 items-center justify-between gap-1.5 font-bold sm:w-[150px]">
                        <span className="leading-tight">{s.label}</span>
                        <span className={`shrink-0 rounded-full px-1.5 text-xs ${a.className}`} aria-label={a.word}>
                          {a.mark}
                        </span>
                      </p>
                      <p className={`min-w-0 border-l pl-3 text-[13px] leading-relaxed sm:pl-4 ${i === 0 ? "border-white/30 text-white/80" : "border-line text-ink/75"}`}>
                        {s.note}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}
