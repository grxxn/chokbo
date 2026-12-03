/**
 * 공공데이터포털(금융위원회) 응답 파싱. 네트워크 없이 테스트할 수 있는 순수 함수만 둔다.
 * 응답 필드는 모두 문자열이다.
 */

export type Market = "KOSPI" | "KOSDAQ" | "KONEX";

/** 금융위원회_주식시세정보 getStockPriceInfo 항목 */
export interface RawPriceItem {
  basDt: string; // 기준일자 YYYYMMDD
  srtnCd: string; // 단축코드
  isinCd: string;
  itmsNm: string; // 종목명
  mrktCtg: string; // 시장구분
  clpr: string; // 종가
  mkp: string; // 시가
  hipr: string; // 고가
  lopr: string; // 저가
  trqu: string; // 거래량
  mrktTotAmt: string; // 시가총액
}

/** 금융위원회_KRX상장종목정보 getItemInfo 항목 */
export interface RawListedItem {
  basDt: string;
  srtnCd: string;
  isinCd: string;
  mrktCtg: string;
  itmsNm: string;
  crno?: string; // 법인등록번호
  corpNm?: string; // 법인명
}

export interface ParsedPrice {
  code: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  marketCap: number;
  name: string;
  market: Market | null;
  isin: string;
}

export interface StockRow {
  code: string;
  name: string;
  market: Market;
  isin: string | null;
  corp_name?: string | null;
}

export interface PriceRow {
  code: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** "A005930" 처럼 앞에 A 가 붙어 오는 경우도 6자리 코드로 맞춘다 */
export function normalizeCode(srtnCd: string): string {
  const c = srtnCd.trim().toUpperCase();
  return c.length === 7 && c.startsWith("A") ? c.slice(1) : c;
}

export function parseNum(value: string | number, field = "value"): number {
  const n = typeof value === "number" ? value : Number(String(value).replace(/,/g, "").trim());
  if (!Number.isFinite(n)) throw new Error(`Invalid number for ${field}: ${JSON.stringify(value)}`);
  return n;
}

export function toIsoDate(basDt: string): string {
  if (!/^\d{8}$/.test(basDt)) throw new Error(`Invalid basDt: ${basDt}`);
  return `${basDt.slice(0, 4)}-${basDt.slice(4, 6)}-${basDt.slice(6, 8)}`;
}

export function toBasDt(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) throw new Error(`Invalid date: ${isoDate}`);
  return isoDate.replace(/-/g, "");
}

export function parseMarket(mrktCtg: string): Market | null {
  const m = mrktCtg.trim().toUpperCase();
  if (m === "KOSPI" || m === "유가증권") return "KOSPI";
  if (m === "KOSDAQ" || m === "코스닥") return "KOSDAQ";
  if (m === "KONEX" || m === "코넥스") return "KONEX";
  return null;
}

/** 보통주 여부. 우선주 등은 단축코드 끝자리가 0 이 아니다 (005935 = 삼성전자우) */
export function isCommonStock(code: string): boolean {
  return code.endsWith("0");
}

export function parsePriceItem(item: RawPriceItem): ParsedPrice {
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
    market: parseMarket(item.mrktCtg),
    isin: item.isinCd.trim(),
  };
}

export function toPriceRow(p: Pick<ParsedPrice, "code" | "date" | "open" | "high" | "low" | "close" | "volume">): PriceRow {
  const { code, date, open, high, low, close, volume } = p;
  return { code, date, open, high, low, close, volume };
}

/** 지원하지 않는 시장 구분이면 null */
export function parseListedItem(item: RawListedItem): StockRow | null {
  const market = parseMarket(item.mrktCtg);
  if (!market) return null;
  return {
    code: normalizeCode(item.srtnCd),
    name: item.itmsNm.trim(),
    market,
    isin: item.isinCd?.trim() || null,
    corp_name: item.corpNm?.trim() || null,
  };
}

/** 코스피·코스닥 보통주 중 시가총액 상위 n개 */
export function pickTopByMarketCap(prices: readonly ParsedPrice[], n: number): ParsedPrice[] {
  return prices
    .filter((p) => (p.market === "KOSPI" || p.market === "KOSDAQ") && isCommonStock(p.code))
    .sort((a, b) => b.marketCap - a.marketCap)
    .slice(0, n);
}

// ---------------------------------------------------------------
// 응답 봉투(envelope)
// ---------------------------------------------------------------

export class DataGoKrError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = "DataGoKrError";
  }
}

export interface Page<T> {
  items: T[];
  totalCount: number;
  pageNo: number;
  numOfRows: number;
}

/**
 * 정상: { response: { header: { resultCode: "00" }, body: { items: { item: [...] } | "" , totalCount } } }
 * 인증 오류 등: { OpenAPI_ServiceResponse: { cmmMsgHeader: { errMsg, returnAuthMsg } } } (JSON 또는 XML)
 */
export function parseEnvelope<T>(text: string): Page<T> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    const errMsg = /<errMsg>([^<]*)<\/errMsg>/.exec(text)?.[1];
    const auth = /<returnAuthMsg>([^<]*)<\/returnAuthMsg>/.exec(text)?.[1];
    throw new DataGoKrError(
      errMsg ? `${errMsg}${auth ? ` (${auth})` : ""}` : `Unexpected non-JSON response: ${text.slice(0, 200)}`,
      auth,
    );
  }

  const root = json as Record<string, unknown>;
  const svc = root.OpenAPI_ServiceResponse as { cmmMsgHeader?: Record<string, string> } | undefined;
  if (svc) {
    const h = svc.cmmMsgHeader ?? {};
    throw new DataGoKrError(`${h.errMsg ?? "OpenAPI error"} (${h.returnAuthMsg ?? ""})`, h.returnAuthMsg);
  }

  const response = root.response as
    | {
        header?: { resultCode?: string; resultMsg?: string };
        body?: { items?: { item?: T | T[] } | ""; totalCount?: number | string; pageNo?: number | string; numOfRows?: number | string };
      }
    | undefined;
  if (!response?.header) throw new DataGoKrError(`Unexpected response shape: ${text.slice(0, 200)}`);
  if (response.header.resultCode !== "00") {
    throw new DataGoKrError(response.header.resultMsg ?? "API error", response.header.resultCode);
  }

  const body = response.body ?? {};
  const raw = body.items && typeof body.items === "object" ? body.items.item : undefined;
  const items = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
  return {
    items,
    totalCount: Number(body.totalCount ?? items.length),
    pageNo: Number(body.pageNo ?? 1),
    numOfRows: Number(body.numOfRows ?? items.length),
  };
}

/** Encoding 키(%xx 포함)를 넣었어도 Decoding 키로 맞춘다. URLSearchParams 가 한 번만 인코딩하도록 */
export function normalizeServiceKey(key: string): string {
  const k = key.trim();
  if (!k.includes("%")) return k;
  try {
    return decodeURIComponent(k);
  } catch {
    return k;
  }
}
