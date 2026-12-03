"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Choki } from "./Choki";
import { readRecent, type RecentStock } from "./recent";

export function StockSearch({ stocks }: { stocks: { code: string; name: string }[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<RecentStock[]>([]);
  // localStorage 는 브라우저에서만 읽을 수 있어 마운트 후에 불러온다
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setRecent(readRecent()), []);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return stocks.filter((s) => s.name.toLowerCase().includes(t) || s.code.includes(t)).slice(0, 8);
  }, [q, stocks]);

  const go = () => {
    const first = matches[0];
    if (first) router.push(`/stocks/${first.code}`);
  };

  return (
    <div className="flex items-start gap-4 rounded-[18px] border-2 border-ink bg-white p-4 shadow-pop md:p-5">
      <Choki mood="happy" size={56} effects={false} className="hidden sm:block" />
      <div className="min-w-0 flex-1">
        <label htmlFor="stock-search" className="mb-3 block font-display text-[22px]">어떤 종목 소식이 궁금하세요?</label>
        <form
          className="relative flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            id="stock-search"
            placeholder="종목명 또는 코드 (예: 삼성전자)"
            className="h-12 min-w-0 flex-1 rounded-xl border-2 border-ink bg-page px-4 text-[15px] outline-none focus:bg-white focus:ring-2 focus:ring-news/40"
          />
          <button type="submit" className="h-12 shrink-0 whitespace-nowrap rounded-xl border-2 border-ink bg-news px-4 text-sm font-bold text-white disabled:opacity-50 md:px-5" disabled={matches.length === 0}>
            보기
          </button>
          {q.trim() && (
            <ul className="absolute left-0 right-0 top-[54px] z-10 overflow-hidden rounded-xl border-2 border-ink bg-white shadow-pop-sm">
              {matches.length === 0 ? (
                <li className="px-4 py-3 text-sm text-muted">시가총액 상위 {stocks.length}개 종목 중에서 찾지 못했어요.</li>
              ) : (
                matches.map((s) => (
                  <li key={s.code}>
                    <Link href={`/stocks/${s.code}`} className="flex justify-between px-4 py-2.5 text-sm hover:bg-page">
                      <span>{s.name}</span>
                      <span className="text-muted tabular-nums">{s.code}</span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          )}
        </form>
        {recent.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted">최근 본 종목</span>
            {recent.map((s) => (
              <Link key={s.code} href={`/stocks/${s.code}`} className="rounded-full border border-ink/30 bg-page px-2.5 py-1 hover:border-news hover:text-news">
                {s.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
