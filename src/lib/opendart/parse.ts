/** OpenDART 응답 파싱 (순수 함수) */
import { decodeXmlEntities } from "@/lib/xml";

export interface CorpCode {
  corpCode: string; // 8자리
  corpName: string;
  stockCode: string; // 6자리 단축코드
}

export interface RawFiling {
  corp_code: string;
  corp_name: string;
  stock_code: string;
  corp_cls: string;
  report_nm: string;
  rcept_no: string;
  flr_nm: string;
  rcept_dt: string; // YYYYMMDD
  rm: string;
}

export interface FilingRow {
  rcept_no: string;
  code: string;
  date: string; // YYYY-MM-DD
  title: string;
  url: string;
}

export class OpenDartError extends Error {
  constructor(
    readonly status: string,
    message: string,
  ) {
    super(`OpenDART ${status}: ${message}`);
    this.name = "OpenDartError";
  }
}

/** 조회된 데이터가 없음 */
export const STATUS_NO_DATA = "013";

function tag(block: string, name: string): string {
  const m = block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decodeXmlEntities(m[1]).trim() : "";
}

/** CORPCODE.xml → 상장사(주식코드가 있는 회사)만 */
export function parseCorpCodeXml(xml: string): CorpCode[] {
  const out: CorpCode[] = [];
  for (const m of xml.matchAll(/<list>([\s\S]*?)<\/list>/g)) {
    const stockCode = tag(m[1], "stock_code");
    if (!/^[0-9A-Z]{6}$/.test(stockCode)) continue;
    const corpCode = tag(m[1], "corp_code");
    if (!/^[0-9]{8}$/.test(corpCode)) continue;
    out.push({ corpCode, corpName: tag(m[1], "corp_name"), stockCode });
  }
  return out;
}

export interface FilingPage {
  items: RawFiling[];
  totalPage: number;
}

/** list.json 응답. 데이터 없음(013)은 빈 페이지로 본다 */
export function parseFilingPage(json: unknown): FilingPage {
  const body = json as { status?: string; message?: string; list?: RawFiling[]; total_page?: number };
  if (body.status === STATUS_NO_DATA) return { items: [], totalPage: 0 };
  if (body.status !== "000") throw new OpenDartError(body.status ?? "?", body.message ?? "unknown error");
  return { items: body.list ?? [], totalPage: body.total_page ?? 1 };
}

/**
 * 종목 판단에 쓸모가 적고 양만 많은 공시.
 * 임원·주요주주 개인의 지분 변동 보고, 5% 대량보유 보고 등 (삼성전자는 한 달에 수십 건).
 */
const NOISE_REPORTS = [/소유상황보고서/, /대량보유상황보고서/];

/** 기업개황(company.json)의 업종 코드. 없거나 형식이 다르면 null */
export function parseIndustryCode(json: unknown): string | null {
  const body = json as { status?: string; message?: string; induty_code?: string };
  if (body.status === STATUS_NO_DATA) return null;
  if (body.status !== "000") throw new OpenDartError(body.status ?? "?", body.message ?? "unknown error");
  const code = body.induty_code?.trim() ?? "";
  return /^[0-9]{1,5}$/.test(code) ? code : null;
}

export function isNoiseFiling(reportName: string): boolean {
  return NOISE_REPORTS.some((re) => re.test(reportName));
}

export function filingUrl(rceptNo: string): string {
  return `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${rceptNo}`;
}

export function toFilingRow(code: string, f: RawFiling): FilingRow {
  const d = f.rcept_dt;
  return {
    rcept_no: f.rcept_no,
    code,
    date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
    title: f.report_nm.replace(/\s+/g, " ").trim(),
    url: filingUrl(f.rcept_no),
  };
}
