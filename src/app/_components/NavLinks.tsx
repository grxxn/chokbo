"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "오늘의 소식", short: "소식", match: (p: string) => p === "/" || p.startsWith("/stocks") },
  { href: "/backtest", label: "촉이의 성적표", short: "성적표", match: (p: string) => p.startsWith("/backtest") },
  { href: "/study", label: "촉이의 경제교실", short: "경제교실", match: (p: string) => p.startsWith("/study") },
];

/** 헤더 메뉴. 지금 보고 있는 메뉴를 굵게 표시한다 */
export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="flex gap-3.5 text-sm sm:gap-5">
      {LINKS.map((l) => {
        const on = l.match(path);
        return (
          <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={`whitespace-nowrap hover:text-news ${on ? "font-bold" : ""}`}>
            <span className="sm:hidden">{l.short}</span>
            <span className="hidden sm:inline">{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
