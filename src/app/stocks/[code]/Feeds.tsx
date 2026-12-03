import type { ReactNode } from "react";
import type { StockPageData } from "@/lib/data/queries";
import { formatProb } from "@/lib/view/format";
import { Card } from "../../_components/ui";

const VISIBLE = 5;

export function Feeds({ data }: { data: StockPageData }) {
  return (
    <div className={`grid gap-5 ${data.stock.kind === "etf" ? "" : "lg:grid-cols-2"}`}>
      <FeedCard
        title="뉴스"
        source="Google 뉴스 · 최근 7일"
        empty="최근 7일 뉴스가 없어요."
        items={data.news.map((n) => ({ key: String(n.id), href: n.url, title: n.title, date: n.date, mark: newsMark(n.positiveProb) }))}
      />
      {data.stock.kind !== "etf" && (
      <FeedCard
        title="공시"
        source="OpenDART · 최근 30일"
        empty="최근 30일 공시가 없어요."
        items={data.filings.map((f) => ({ key: f.rceptNo, href: f.url, title: f.title, date: f.date, mark: filingMark(f.negativeProb) }))}
      />
      )}
    </div>
  );
}

type Mark = { dot: string; label: ReactNode } | null;

function newsMark(p: number | null): Mark {
  if (p === null) return null;
  if (p >= 0.6) return { dot: "bg-emerald-500", label: <span className="text-emerald-700">긍정 {formatProb(p)}</span> };
  if (p <= 0.4) return { dot: "bg-rose-500", label: <span className="text-rose-700">부정 {formatProb(1 - p)}</span> };
  return { dot: "bg-gray-300", label: <span className="text-muted">중립</span> };
}

function filingMark(p: number | null): Mark {
  if (p === null) return null;
  if (p >= 0.5) return { dot: "bg-amber-500", label: <span className="font-medium text-held">불리할 수 있음 {formatProb(p)}</span> };
  return { dot: "bg-gray-300", label: <span className="text-muted">특이사항 없음</span> };
}

interface Item {
  key: string;
  href: string;
  title: string;
  date: string;
  mark: Mark;
}

function FeedCard({ title, source, empty, items }: { title: string; source: string; empty: string; items: Item[] }) {
  const head = items.slice(0, VISIBLE);
  const rest = items.slice(VISIBLE);
  return (
    <Card>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="font-display text-xl">
          {title} <span className="font-sans text-sm font-normal text-muted">{items.length}건</span>
        </h3>
        <span className="text-xs text-muted">{source}</span>
      </div>
      {items.length === 0 ? (
        <p className="py-4 text-sm text-muted">{empty}</p>
      ) : (
        <>
          <ul>{head.map((it) => <FeedRow key={it.key} it={it} />)}</ul>
          {rest.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer select-none pt-3 text-sm font-bold text-news">
                <span className="group-open:hidden">{rest.length}건 더 보기</span>
                <span className="hidden group-open:inline">접기</span>
              </summary>
              <ul>{rest.map((it) => <FeedRow key={it.key} it={it} />)}</ul>
            </details>
          )}
        </>
      )}
    </Card>
  );
}

function FeedRow({ it }: { it: Item }) {
  return (
    <li className="border-b border-dashed border-line py-3 last:border-0">
      <a href={it.href} target="_blank" rel="noopener noreferrer" className="flex gap-3">
        <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${it.mark?.dot ?? "bg-gray-200"}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-snug hover:text-news hover:underline">{it.title}</span>
          <span className="mt-1 flex gap-2 text-xs text-muted tabular-nums">
            {it.date}
            {it.mark && <span>· {it.mark.label}</span>}
          </span>
        </span>
      </a>
    </li>
  );
}
