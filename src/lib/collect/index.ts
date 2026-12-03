import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchListed, fetchPrices, findLatestBasDt, kstBasDt, LISTED_PATH, PRICE_PATH } from "@/lib/datagokr/client";
import {
  parseListedItem,
  parsePriceItem,
  pickTopByMarketCap,
  toBasDt,
  toPriceRow,
  type StockRow,
} from "@/lib/datagokr/parse";
import { buildIndicatorRow, type DailyBar } from "@/lib/indicators";
import { fetchGoogleNews } from "@/lib/news/client";
import { kstDate, toNewsRows } from "@/lib/news/parse";
import { fetchCorpCodes, fetchFilings } from "@/lib/opendart/client";
import { isNoiseFiling, toFilingRow } from "@/lib/opendart/parse";

type Log = (msg: string) => void;
const noop: Log = () => {};

/** 처음 수집할 때 받을 기간(달력 일수). 252거래일 이상 + RSI 워밍업 여유 */
export const BACKFILL_CALENDAR_DAYS = 420;
/** 지표 계산에 읽어 올 최근 일봉 수 */
const INDICATOR_HISTORY = 400;
const UPSERT_CHUNK = 500;

async function upsertChunks(db: SupabaseClient, table: string, rows: object[], onConflict: string) {
  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + UPSERT_CHUNK), { onConflict });
    if (error) throw new Error(`upsert ${table}: ${error.message}`);
  }
}

/** KRX 상장종목 전체 → stocks (검색용). tracked, dart_corp_code 는 건드리지 않는다 */
export async function syncListedStocks(db: SupabaseClient, log: Log = noop) {
  const basDt = await findLatestBasDt(LISTED_PATH);
  const items = await fetchListed({ basDt });
  const byCode = new Map<string, StockRow>();
  for (const item of items) {
    const row = parseListedItem(item);
    if (row) byCode.set(row.code, row);
  }
  const rows = [...byCode.values()];
  await upsertChunks(db, "stocks", rows, "code");
  log(`stocks: ${rows.length}개 종목 저장 (기준일 ${basDt})`);
  return { basDt, count: rows.length };
}

/** 최근 기준일 시가총액 상위 n개(코스피·코스닥 보통주)를 tracked 로 지정 */
export async function selectTopByMarketCap(db: SupabaseClient, n = 30, log: Log = noop) {
  const basDt = await findLatestBasDt(PRICE_PATH);
  const prices = (await fetchPrices({ basDt })).map(parsePriceItem);
  const top = pickTopByMarketCap(prices, n);
  if (top.length === 0) throw new Error(`selectTopByMarketCap: no prices on ${basDt}`);

  // stocks 에 아직 없는 종목도 있을 수 있으니 시세 응답으로 최소 정보 저장
  const stockRows: StockRow[] = top.map((p) => ({ code: p.code, name: p.name, market: p.market!, isin: p.isin }));
  await upsertChunks(db, "stocks", stockRows, "code");

  const codes = top.map((p) => p.code);
  const reset = await db.from("stocks").update({ tracked: false }).eq("tracked", true).not("code", "in", `(${codes.join(",")})`);
  if (reset.error) throw new Error(`reset tracked: ${reset.error.message}`);
  const set = await db.from("stocks").update({ tracked: true }).in("code", codes);
  if (set.error) throw new Error(`set tracked: ${set.error.message}`);

  log(`tracked: 시가총액 상위 ${top.length}개 (기준일 ${basDt})`);
  top.forEach((p, i) => log(`  ${String(i + 1).padStart(2)}. ${p.code} ${p.name} (${p.market})`));
  return { basDt, codes };
}

interface TrackedStock {
  code: string;
  name: string;
  isin: string | null;
  dart_corp_code: string | null;
}

async function trackedStocks(db: SupabaseClient, codes?: string[]) {
  let q = db.from("stocks").select("code, name, isin, dart_corp_code").order("code");
  q = codes?.length ? q.in("code", codes) : q.eq("tracked", true);
  const { data, error } = await q;
  if (error) throw new Error(`load tracked stocks: ${error.message}`);
  return data as TrackedStock[];
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** tracked 종목의 일봉을 마지막 저장일 다음 날부터 받아 저장. 처음이면 BACKFILL_CALENDAR_DAYS 만큼 */
export async function collectPrices(db: SupabaseClient, opts: { codes?: string[] } = {}, log: Log = noop) {
  const stocks = await trackedStocks(db, opts.codes);
  if (stocks.length === 0) throw new Error("collectPrices: no tracked stocks. Run `top` first.");
  const today = kstBasDt();
  let total = 0;

  for (const s of stocks) {
    const last = await db.from("daily_prices").select("date").eq("code", s.code).order("date", { ascending: false }).limit(1);
    if (last.error) throw new Error(`last date ${s.code}: ${last.error.message}`);
    const lastDate: string | undefined = last.data[0]?.date;
    const beginBasDt = lastDate ? toBasDt(addDays(lastDate, 1)) : kstBasDt(-BACKFILL_CALENDAR_DAYS);
    if (beginBasDt > today) {
      log(`  ${s.code} ${s.name}: 최신 상태`);
      continue;
    }

    const params = s.isin ? { isinCd: s.isin, beginBasDt } : { likeSrtnCd: s.code, beginBasDt };
    const rows = (await fetchPrices(params))
      .map(parsePriceItem)
      .filter((p) => p.code === s.code)
      .map(toPriceRow);
    await upsertChunks(db, "daily_prices", rows, "code,date");
    total += rows.length;
    log(`  ${s.code} ${s.name}: ${rows.length}일 저장 (${beginBasDt}~)`);
  }
  log(`prices: ${stocks.length}개 종목, ${total}행 저장`);
  return { stocks: stocks.length, rows: total };
}

/** tracked 종목의 최신 일자 지표를 계산해 저장 */
export async function computeIndicators(db: SupabaseClient, opts: { codes?: string[] } = {}, log: Log = noop) {
  const stocks = await trackedStocks(db, opts.codes);
  let saved = 0;
  for (const s of stocks) {
    const { data, error } = await db
      .from("daily_prices")
      .select("date, open, high, low, close, volume")
      .eq("code", s.code)
      .order("date", { ascending: false })
      .limit(INDICATOR_HISTORY);
    if (error) throw new Error(`load prices ${s.code}: ${error.message}`);
    if (!data.length) {
      log(`  ${s.code} ${s.name}: 시세 없음, 건너뜀`);
      continue;
    }
    const bars = (data as DailyBar[]).reverse();
    const row = buildIndicatorRow(s.code, bars);
    const up = await db.from("indicators").upsert(row, { onConflict: "code,date" });
    if (up.error) throw new Error(`upsert indicators ${s.code}: ${up.error.message}`);
    saved++;
    log(`  ${s.code} ${s.name} ${row.date}: ${row.jev_input_text.join(" / ")}`);
  }
  log(`indicators: ${saved}개 종목 저장`);
  return { saved };
}

/** 공시를 처음 받을 때 거슬러 올라갈 달력 일수 */
export const FILINGS_BACKFILL_DAYS = 90;
/** 뉴스 검색 기간과 종목당 저장 건수 */
export const NEWS_DAYS = 7;
export const NEWS_PER_STOCK = 100; // 검색 결과 전체. 판단에는 기준일까지의 기사만 쓰므로 넉넉히 남긴다
/** Google 뉴스에 연달아 요청하지 않도록 쉬는 시간 */
const NEWS_DELAY_MS = 500;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Supabase 는 한 번에 최대 1000행만 돌려주므로 나눠 읽는다 */
async function loadAllStocks(db: SupabaseClient) {
  const out: { code: string; name: string; market: string; dart_corp_code: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("stocks")
      .select("code, name, market, dart_corp_code")
      .order("code")
      .range(from, from + 999);
    if (error) throw new Error(`load stocks: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

/** OpenDART 회사 고유번호를 stocks.dart_corp_code 에 채운다 */
export async function syncDartCorpCodes(db: SupabaseClient, log: Log = noop) {
  const corps = await fetchCorpCodes();
  const byStock = new Map(corps.map((c) => [c.stockCode, c.corpCode]));
  const stocks = await loadAllStocks(db);

  const used = new Set<string>();
  const rows = [];
  for (const s of stocks) {
    const corpCode = byStock.get(s.code);
    if (!corpCode || used.has(corpCode) || corpCode === s.dart_corp_code) {
      if (corpCode) used.add(corpCode);
      continue;
    }
    used.add(corpCode);
    rows.push({ code: s.code, name: s.name, market: s.market, dart_corp_code: corpCode });
  }
  await upsertChunks(db, "stocks", rows, "code");
  const mapped = stocks.filter((s) => byStock.has(s.code)).length;
  log(`dart: 상장사 ${corps.length}곳 중 stocks ${mapped}/${stocks.length}개 매핑 (${rows.length}개 갱신)`);
  return { mapped, updated: rows.length };
}

/** tracked 종목의 공시 목록. 마지막 저장일부터 다시 받는다 (같은 접수번호는 덮어씀) */
export async function collectFilings(db: SupabaseClient, opts: { codes?: string[] } = {}, log: Log = noop) {
  const stocks = await trackedStocks(db, opts.codes);
  const today = kstBasDt();
  let total = 0;

  for (const s of stocks) {
    if (!s.dart_corp_code) {
      log(`  ${s.code} ${s.name}: dart_corp_code 없음, 건너뜀 (\`pnpm collect dart\` 먼저)`);
      continue;
    }
    const last = await db.from("filings").select("date").eq("code", s.code).order("date", { ascending: false }).limit(1);
    if (last.error) throw new Error(`last filing ${s.code}: ${last.error.message}`);
    const lastDate: string | undefined = last.data[0]?.date;
    const bgnDe = lastDate ? toBasDt(lastDate) : kstBasDt(-FILINGS_BACKFILL_DAYS);

    const raw = await fetchFilings(s.dart_corp_code, bgnDe, today);
    const rows = raw.filter((f) => !isNoiseFiling(f.report_nm)).map((f) => toFilingRow(s.code, f));
    await upsertChunks(db, "filings", rows, "rcept_no");
    total += rows.length;
    log(`  ${s.code} ${s.name}: ${rows.length}건 저장 (전체 ${raw.length}건, ${bgnDe}~)`);
  }
  log(`filings: ${stocks.length}개 종목, ${total}건 저장`);
  return { stocks: stocks.length, rows: total };
}

/** tracked 종목의 최근 뉴스 헤드라인 (Google 뉴스 RSS). 이미 있는 기사는 그대로 둔다 */
export async function collectNews(db: SupabaseClient, opts: { codes?: string[] } = {}, log: Log = noop) {
  const stocks = await trackedStocks(db, opts.codes);
  const today = kstDate(new Date().toISOString());
  let total = 0;

  for (const [i, s] of stocks.entries()) {
    if (i > 0) await sleep(NEWS_DELAY_MS);
    const items = await fetchGoogleNews(s.name, NEWS_DAYS);
    const rows = toNewsRows(s.code, s.name, items, NEWS_PER_STOCK, today);
    const { error } = await db.from("news").upsert(rows, { onConflict: "code,url", ignoreDuplicates: true });
    if (error) throw new Error(`upsert news ${s.code}: ${error.message}`);
    total += rows.length;
    log(`  ${s.code} ${s.name}: ${rows.length}건 (검색 ${items.length}건)`);
  }
  log(`news: ${stocks.length}개 종목, ${total}건 처리`);
  return { stocks: stocks.length, rows: total };
}

