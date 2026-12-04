import "server-only";
import { strFromU8, unzipSync } from "fflate";
import { OpenDartError, parseCorpCodeXml, parseFilingPage, parseIndustryCode, type CorpCode, type RawFiling } from "./parse";

const BASE = "https://opendart.fss.or.kr/api";
const PAGE_COUNT = 100; // list.json 최대
const MAX_PAGES = 20; // 안전장치

function apiKey(): string {
  const key = process.env.OPENDART_API_KEY;
  if (!key) throw new Error("Missing environment variable: OPENDART_API_KEY");
  return key.trim();
}

/** 전체 회사 고유번호(corpCode.xml, zip) → 상장사 목록 */
export async function fetchCorpCodes(): Promise<CorpCode[]> {
  const res = await fetch(`${BASE}/corpCode.xml?crtfc_key=${apiKey()}`, { cache: "no-store" });
  const buf = new Uint8Array(await res.arrayBuffer());
  // 키 오류 등은 zip 이 아니라 XML/JSON 오류 본문으로 온다 (zip 은 "PK" 로 시작)
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
    const text = new TextDecoder().decode(buf);
    const status = text.match(/<status>(\d+)<\/status>/)?.[1] ?? `HTTP ${res.status}`;
    const message = text.match(/<message>([^<]*)<\/message>/)?.[1] ?? text.slice(0, 200);
    throw new OpenDartError(status, message);
  }
  const files = unzipSync(buf);
  const xml = Object.values(files)[0];
  if (!xml) throw new Error("corpCode.xml: empty zip");
  return parseCorpCodeXml(strFromU8(xml));
}

/** 회사 하나의 기간 내 공시 목록 (최종 보고서만, 모든 페이지) */
export async function fetchFilings(corpCode: string, bgnDe: string, endDe: string): Promise<RawFiling[]> {
  const out: RawFiling[] = [];
  for (let pageNo = 1; pageNo <= MAX_PAGES; pageNo++) {
    const qs = new URLSearchParams({
      crtfc_key: apiKey(),
      corp_code: corpCode,
      bgn_de: bgnDe,
      end_de: endDe,
      last_reprt_at: "Y",
      page_no: String(pageNo),
      page_count: String(PAGE_COUNT),
    });
    const res = await fetch(`${BASE}/list.json?${qs}`, { cache: "no-store" });
    const page = parseFilingPage(await res.json());
    out.push(...page.items);
    if (pageNo >= page.totalPage) return out;
  }
  throw new Error(`list.json ${corpCode}: more than ${MAX_PAGES} pages; narrow the period`);
}

/** 회사 하나의 업종 코드 (기업개황 induty_code, KSIC) */
export async function fetchIndustryCode(corpCode: string): Promise<string | null> {
  const qs = new URLSearchParams({ crtfc_key: apiKey(), corp_code: corpCode });
  const res = await fetch(`${BASE}/company.json?${qs}`, { cache: "no-store" });
  return parseIndustryCode(await res.json());
}
