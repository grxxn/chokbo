import "server-only";
import { googleNewsQuery, parseRss, type NewsItem } from "./parse";

const GOOGLE_NEWS_RSS = "https://news.google.com/rss/search";

/** Google 뉴스 RSS 검색 (한국어·한국). 키 없이 최대 100건 */
export async function fetchGoogleNews(name: string, days: number, terms?: readonly string[]): Promise<NewsItem[]> {
  const qs = new URLSearchParams({ q: googleNewsQuery(name, days, terms), hl: "ko", gl: "KR", ceid: "KR:ko" });
  const res = await fetch(`${GOOGLE_NEWS_RSS}?${qs}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Google News RSS "${name}": HTTP ${res.status}`);
  return parseRss(await res.text());
}
