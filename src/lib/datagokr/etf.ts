/**
 * 금융위원회_증권상품시세정보 ETF 시세 파싱과 해외주식 ETF 고르기 (순수 함수).
 *
 * 응답 필드 중 주식 시세와 같은 이름(clpr, mkp, trqu, mrktTotAmt 등)은 그대로 쓰고,
 * ETF 전용 필드(nav, nPptTotAmt 순자산총액, bssIdxIdxNm 기초지수명)는 없을 수도 있다고 보고 선택값으로 다룬다.
 */
import { normalizeCode, parseNum, toIsoDate, type ParsedPrice } from "./parse";

export interface RawEtfItem {
  basDt: string;
  srtnCd: string;
  isinCd: string;
  itmsNm: string;
  clpr: string;
  mkp: string;
  hipr: string;
  lopr: string;
  trqu: string;
  mrktTotAmt: string;
  nav?: string;
  nPptTotAmt?: string; // 순자산총액
  bssIdxIdxNm?: string; // 기초지수명
}

export interface ParsedEtf extends Omit<ParsedPrice, "market"> {
  /** 순자산총액. 응답에 없으면 null */
  netAssets: number | null;
  nav: number | null;
  underlying: string | null;
}

const optNum = (v: string | undefined, field: string) => (v === undefined || v.trim() === "" ? null : parseNum(v, field));

export function parseEtfItem(item: RawEtfItem): ParsedEtf {
  return {
    code: normalizeCode(item.srtnCd),
    date: toIsoDate(item.basDt),
    open: parseNum(item.mkp, "mkp"),
    high: parseNum(item.hipr, "hipr"),
    low: parseNum(item.lopr, "lopr"),
    close: parseNum(item.clpr, "clpr"),
    volume: parseNum(item.trqu, "trqu"),
    marketCap: parseNum(item.mrktTotAmt, "mrktTotAmt"),
    name: item.itmsNm.trim(),
    isin: item.isinCd.trim(),
    netAssets: optNum(item.nPptTotAmt, "nPptTotAmt"),
    nav: optNum(item.nav, "nav"),
    underlying: item.bssIdxIdxNm?.trim() || null,
  };
}

/** 해외 주식시장을 따라가는 ETF로 볼 단서 */
const OVERSEAS = [
  "미국", "S&P", "나스닥", "NASDAQ", "다우", "필라델피아", "글로벌", "차이나", "중국", "항셍",
  "일본", "니케이", "닛케이", "인도", "베트남", "유로", "유럽", "선진국", "신흥국", "MSCI",
  "테슬라", "엔비디아", "애플", "빅테크", "월드",
];

/** 주식 ETF가 아니거나(채권·금리·원자재·통화), 하루 수익률을 몇 배로 따라가는 상품은 뺀다 */
const EXCLUDE = [
  "채권", "국채", "회사채", "금리", "머니마켓", "MMF", "CD", "KOFR", "SOFR",
  "레버리지", "인버스", "2X", "선물", "금현물", "골드", "원유", "달러", "엔화", "리츠", "TDF", "혼합",
  // 한국 주식을 따라가는 상품 (예: TIGER MSCI Korea TR)
  "KOREA", "코리아", "한국", "KOSPI", "코스피", "KOSDAQ", "코스닥", "KRX",
];

export function isOverseasEquityEtf(name: string, underlying: string | null = null): boolean {
  const text = `${name} ${underlying ?? ""}`.toUpperCase();
  if (EXCLUDE.some((k) => text.includes(k.toUpperCase()))) return false;
  return OVERSEAS.some((k) => text.includes(k.toUpperCase()));
}

/**
 * 같은 지수를 따라가는 ETF를 묶는 키. 수익 계산 방식 표기(TR·PR 등)와 띄어쓰기 차이는 무시한다.
 * 예: "S&P 500", "S&P500 Index(TR)" → "S&P500"
 */
export function indexKey(e: Pick<ParsedEtf, "name" | "underlying">): string {
  if (!e.underlying) return `name:${e.name}`;
  return e.underlying
    .toUpperCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(NET\s+)?(TOTAL|PRICE)\s+RETURN\b/g, " ")
    .replace(/\b(INDEX|TR|PR)\b|지수/g, " ")
    .replace(/[\s\-_]+/g, "");
}

/** 해외주식 ETF 중 순자산총액(없으면 시가총액) 상위 n개. 같은 지수는 가장 큰 ETF 하나만 남긴다 */
export function pickTopEtfs(items: readonly ParsedEtf[], n: number): ParsedEtf[] {
  const size = (e: ParsedEtf) => e.netAssets ?? e.marketCap;
  const seen = new Set<string>();
  const out: ParsedEtf[] = [];
  for (const e of [...items].filter((x) => isOverseasEquityEtf(x.name, x.underlying)).sort((a, b) => size(b) - size(a))) {
    const key = indexKey(e);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
    if (out.length >= n) break;
  }
  return out;
}

/**
 * ETF 뉴스 검색어. 상품명("TIGER 미국S&P500")으로는 기사가 거의 없으므로 따라가는 지수·시장 이름으로 찾는다.
 * 앞에 있을수록 구체적인 규칙이다.
 */
const ETF_NEWS_RULES: { match: string[]; terms: string[] }[] = [
  { match: ["테슬라"], terms: ["테슬라"] },
  { match: ["엔비디아"], terms: ["엔비디아"] },
  { match: ["애플"], terms: ["애플"] },
  { match: ["HBM"], terms: ["HBM"] },
  // "AI" 만으로 찾으면 "DAILY" 같은 영어 단어에 걸리므로 한글·붙은 표기로만 찾는다
  { match: ["인공지능", "글로벌AI"], terms: ["인공지능", "AI 반도체"] },
  { match: ["필라델피아", "반도체"], terms: ["필라델피아 반도체", "미국 반도체"] },
  { match: ["빅테크", "테크TOP", "FANG"], terms: ["빅테크"] },
  { match: ["나스닥", "NASDAQ"], terms: ["나스닥"] },
  { match: ["S&P"], terms: ["S&P500", "S&P 500"] },
  { match: ["다우"], terms: ["다우지수", "다우존스"] },
  { match: ["항셍", "차이나", "중국"], terms: ["중국 증시", "항셍"] },
  { match: ["니케이", "닛케이", "일본"], terms: ["닛케이", "일본 증시"] },
  { match: ["인도"], terms: ["인도 증시"] },
  { match: ["베트남"], terms: ["베트남 증시"] },
  { match: ["미국"], terms: ["미국 증시", "뉴욕증시"] },
];

export function etfNewsTerms(name: string, underlying: string | null = null): string[] {
  const text = `${name} ${underlying ?? ""}`.toUpperCase();
  for (const r of ETF_NEWS_RULES) {
    if (r.match.some((m) => text.includes(m.toUpperCase()))) return [...r.terms];
  }
  return ["해외 증시"];
}
