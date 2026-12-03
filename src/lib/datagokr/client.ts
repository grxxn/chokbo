import "server-only";
import {
  DataGoKrError,
  normalizeServiceKey,
  parseEnvelope,
  type RawListedItem,
  type RawPriceItem,
} from "./parse";
import type { RawEtfItem } from "./etf";

// V2 서비스 (구 /service/GetXxxService/getXxx 주소는 "등록되지 않은 서비스키" 오류를 낸다)
const BASE = "https://apis.data.go.kr/1160100";
export const PRICE_PATH = "GetStockSecuritiesInfoService_V2/getStockPriceInfo_V2";
export const LISTED_PATH = "GetKrxListedInfoService_V2/getItemInfo_V2";
/** 증권상품시세정보 ETF 시세. 공공데이터포털에서 별도로 활용신청해야 한다 */
export const ETF_PRICE_PATH = "GetSecuritiesProductInfoService_V2/getETFPriceInfo_V2";

const MAX_PAGE_SIZE = 1000;
const MAX_PAGES = 50; // 안전장치

type Params = Record<string, string | number | undefined>;

function serviceKey(): string {
  const key = process.env.DATA_GO_KR_SERVICE_KEY;
  if (!key) throw new Error("Missing environment variable: DATA_GO_KR_SERVICE_KEY");
  return normalizeServiceKey(key);
}

async function fetchPage<T>(path: string, params: Params, pageNo: number, numOfRows: number) {
  const qs = new URLSearchParams({ serviceKey: serviceKey(), resultType: "json" });
  for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
  qs.set("pageNo", String(pageNo));
  qs.set("numOfRows", String(numOfRows));

  const res = await fetch(`${BASE}/${path}?${qs}`, { cache: "no-store" });
  const text = await res.text();
  try {
    return parseEnvelope<T>(text);
  } catch (e) {
    if (e instanceof DataGoKrError) {
      e.message = `${path} (HTTP ${res.status}): ${e.message}`;
    }
    throw e;
  }
}

/** 조건에 맞는 항목을 페이지를 넘겨 가며 모두 가져온다 */
export async function fetchAll<T>(path: string, params: Params, pageSize = MAX_PAGE_SIZE): Promise<T[]> {
  const out: T[] = [];
  for (let pageNo = 1; pageNo <= MAX_PAGES; pageNo++) {
    const page = await fetchPage<T>(path, params, pageNo, pageSize);
    out.push(...page.items);
    if (page.items.length === 0 || out.length >= page.totalCount) return out;
  }
  throw new Error(`${path}: more than ${MAX_PAGES} pages; narrow the query`);
}

/** 해당 기준일 데이터가 있는지 (1건만 조회) */
async function hasData(path: string, basDt: string): Promise<boolean> {
  const page = await fetchPage(path, { basDt }, 1, 1);
  return page.totalCount > 0;
}

/** 오늘(KST)부터 거슬러 올라가며 데이터가 있는 가장 최근 기준일 (YYYYMMDD) */
export async function findLatestBasDt(path: string, maxLookbackDays = 14): Promise<string> {
  for (let i = 0; i <= maxLookbackDays; i++) {
    const basDt = kstBasDt(-i);
    if (await hasData(path, basDt)) return basDt;
  }
  throw new Error(`${path}: no data in the last ${maxLookbackDays} days`);
}

/** KST 기준 오늘 + offsetDays 를 YYYYMMDD 로 */
export function kstBasDt(offsetDays = 0, now = new Date()): string {
  const d = new Date(now.getTime() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(d)
    .replace(/-/g, "");
}

export const fetchPrices = (params: Params) => fetchAll<RawPriceItem>(PRICE_PATH, params);
export const fetchListed = (params: Params) => fetchAll<RawListedItem>(LISTED_PATH, params);
export const fetchEtfPrices = (params: Params) => fetchAll<RawEtfItem>(ETF_PRICE_PATH, params);
