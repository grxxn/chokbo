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

async function trackedStocks(db: SupabaseClient, codes?: string[]) {
  let q = db.from("stocks").select("code, name, isin").order("code");
  q = codes?.length ? q.in("code", codes) : q.eq("tracked", true);
  const { data, error } = await q;
  if (error) throw new Error(`load tracked stocks: ${error.message}`);
  return data as { code: string; name: string; isin: string | null }[];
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
