/**
 * 뉴스 파싱 (순수 함수). 지금 출처는 Google 뉴스 RSS.
 * 다른 출처(예: 네이버 API Hub)를 붙일 때도 NewsItem 으로 맞추면 수집 코드는 그대로 쓴다.
 */
import { decodeXmlEntities } from "@/lib/xml";

export interface NewsItem {
  title: string;
  url: string;
  source: string | null; // 언론사
  publishedAt: string | null; // ISO 8601
}

export interface NewsRow {
  code: string;
  date: string; // KST 기준 YYYY-MM-DD
  published_at: string | null;
  title: string;
  url: string;
}

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  if (!m) return null;
  const raw = m[1].replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1");
  return decodeXmlEntities(raw).trim();
}

/** Google 뉴스 제목은 "기사 제목 - 언론사" 형태라 끝의 언론사를 뗀다 */
export function stripSourceSuffix(title: string, source: string | null): string {
  if (source && title.endsWith(` - ${source}`)) return title.slice(0, -(source.length + 3)).trim();
  return title;
}

export function parseRss(xml: string): NewsItem[] {
  const out: NewsItem[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const rawTitle = tag(m[1], "title");
    const url = tag(m[1], "link");
    if (!rawTitle || !url) continue;
    const source = tag(m[1], "source");
    const pub = tag(m[1], "pubDate");
    const time = pub ? Date.parse(pub) : NaN;
    out.push({
      title: stripSourceSuffix(rawTitle, source),
      url,
      source,
      publishedAt: Number.isNaN(time) ? null : new Date(time).toISOString(),
    });
  }
  return out;
}

/**
 * 기사에서 종목을 부르는 이름. 상장 종목명과 기사 속 이름이 다른 경우만 적는다.
 * SK 처럼 그룹명과 같은 종목은 그룹 계열사 기사와 섞이지 않도록 지주회사 표기만 쓴다.
 */
const NEWS_ALIASES: Record<string, readonly string[]> = {
  NAVER: ["NAVER", "네이버"],
  POSCO홀딩스: ["POSCO홀딩스", "포스코홀딩스"],
  신한지주: ["신한지주", "신한금융"],
  SK: ["SK㈜", "SK(주)", "SK주식회사"],
};

/** 종목명 → 검색·제목 매칭에 쓸 이름들. "OO금융지주" 는 기사에서 흔히 "OO금융" 으로 부른다 */
export function newsTerms(name: string): string[] {
  const alias = NEWS_ALIASES[name];
  if (alias) return [...alias];
  if (name.endsWith("금융지주")) return [name, name.slice(0, -2)];
  return [name];
}

/** 종목 검색 쿼리. 이름 중 하나가 정확히 들어간 최근 기사만 */
export function googleNewsQuery(name: string, days: number, searchTerms: readonly string[] = newsTerms(name)): string {
  const terms = searchTerms.map((t) => `"${t}"`);
  const q = terms.length === 1 ? terms[0] : `(${terms.join(" OR ")})`;
  return `${q} when:${days}d`;
}

export function kstDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(iso),
  );
}

/**
 * 종목에 쓸 기사만 골라 행으로 만든다.
 * - 제목에 종목명(또는 별칭)이 있는 기사만 (본문에만 잠깐 나오는 기사는 판단 근거로 약하다)
 * - 같은 제목은 한 번만 (여러 언론사가 같은 보도자료를 옮긴 경우)
 * - 최신순 limit 개
 */
export function toNewsRows(
  code: string,
  name: string,
  items: readonly NewsItem[],
  limit: number,
  today: string,
  terms: readonly string[] = newsTerms(name),
): NewsRow[] {
  const seen = new Set<string>();
  const rows: NewsRow[] = [];
  const sorted = [...items].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  for (const it of sorted) {
    if (!terms.some((t) => it.title.includes(t))) continue;
    const key = it.title.replace(/\s+/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      code,
      date: it.publishedAt ? kstDate(it.publishedAt) : today,
      published_at: it.publishedAt,
      title: it.title,
      url: it.url,
    });
    if (rows.length >= limit) break;
  }
  return rows;
}
