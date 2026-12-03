"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { StockOverview } from "@/lib/data/queries";
import { TREND_LABEL, formatPrice } from "@/lib/view/format";
import { Change, SignalChip } from "./ui";

type SortKey = "change" | "name";

const TREND_STYLE: Record<string, string> = { up: "text-rise", down: "text-fall", sideways: "text-muted" };
const TREND_ARROW: Record<string, string> = { up: "↗", down: "↘", sideways: "→" };

export function StockTable({ stocks }: { stocks: StockOverview[] }) {
  const [sort, setSort] = useState<SortKey>("change");
  const rows = useMemo(
    () =>
      [...stocks].sort((a, b) =>
        sort === "name" ? a.name.localeCompare(b.name, "ko") : (b.change ?? -Infinity) - (a.change ?? -Infinity),
      ),
    [stocks, sort],
  );

  return (
    <div>
      <div className="mb-3 flex justify-end gap-1 text-xs" role="group" aria-label="정렬">
        {(
          [
            ["change", "등락률순"],
            ["name", "이름순"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setSort(k)}
            aria-pressed={sort === k}
            className={`rounded-full px-3 py-1 ${sort === k ? "bg-ink text-white" : "text-muted hover:bg-page"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="py-2 pr-3 font-normal">종목</th>
              <th className="py-2 pr-3 text-right font-normal">종가</th>
              <th className="py-2 pr-3 text-right font-normal">전일 대비</th>
              <th className="py-2 pr-3 font-normal">추세</th>
              <th className="py-2 pr-3 font-normal">촉이 의견</th>
              <th className="hidden py-2 font-normal xl:table-cell">촉이 한 줄</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.code} className="group border-b border-dashed border-line last:border-0 hover:bg-page">
                <td className="py-3 pr-3">
                  <Link href={`/stocks/${s.code}`} className="font-bold group-hover:text-news">
                    {s.name}
                    <span className="ml-1.5 text-xs font-normal text-muted tabular-nums">{s.code}</span>
                  </Link>
                  {s.kind === "etf" && s.underlying && <div className="mt-0.5 text-xs text-muted">기초지수 {s.underlying}</div>}
                </td>
                <td className="py-3 pr-3 text-right tabular-nums">{s.close === null ? "-" : formatPrice(s.close)}</td>
                <td className="py-3 pr-3 text-right font-medium">
                  <Change value={s.change} />
                </td>
                <td className={`py-3 pr-3 whitespace-nowrap ${s.trend ? TREND_STYLE[s.trend] : "text-muted"}`}>
                  {s.trend ? `${TREND_ARROW[s.trend] ?? ""} ${TREND_LABEL[s.trend] ?? s.trend}` : "-"}
                </td>
                <td className="py-3 pr-3">
                  <SignalChip signal={s.signal} lean={s.lean} />
                </td>
                <td className="hidden max-w-[360px] py-3 text-xs leading-relaxed text-muted xl:table-cell">
                  <span className="line-clamp-2">{s.summary ?? "-"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
