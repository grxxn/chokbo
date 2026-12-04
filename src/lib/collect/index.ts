import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ETF_PRICE_PATH,
  fetchEtfPrices,
  fetchListed,
  fetchPrices,
  findLatestBasDt,
  kstBasDt,
  LISTED_PATH,
  PRICE_PATH,
} from "@/lib/datagokr/client";
import { etfNewsTerms, parseEtfItem, pickTopEtfs } from "@/lib/datagokr/etf";
import {
  parseListedItem,
  parsePriceItem,
  pickTopByMarketCap,
  toBasDt,
  toPriceRow,
  type StockRow,
} from "@/lib/datagokr/parse";
import { isHeld } from "@/lib/decisions/questions";
import type { DecisionEngine, DecisionInput } from "@/lib/decisions/types";
import { buildIndicatorRow, type DailyBar } from "@/lib/indicators";
import { fetchGoogleNews } from "@/lib/news/client";
import { kstDate, toNewsRows } from "@/lib/news/parse";
import { fetchCorpCodes, fetchFilings, fetchIndustryCode } from "@/lib/opendart/client";
import { isNoiseFiling, toFilingRow } from "@/lib/opendart/parse";
import type { ReportUsage, ReportWriter } from "@/lib/reports/claude";
import {
  MARKET_SYSTEM,
  STOCK_SYSTEM,
  marketUserMessage,
  stockUserMessage,
  toReportRow,
  type DecisionSummary,
  type MarketReportInput,
  type StockReportInput,
} from "@/lib/reports/prompt";

type Log = (msg: string) => void;
const noop: Log = () => {};

/** 배치 라우트의 실행 시간 제한. 이 시각(ms)이 지나면 다음 종목을 시작하지 않고 멈춘다 */
type Deadline = { deadline?: number };
const pastDeadline = (opts: Deadline) => opts.deadline !== undefined && Date.now() >= opts.deadline;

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
  const reset = await db
    .from("stocks")
    .update({ tracked: false })
    .eq("tracked", true)
    .eq("kind", "stock")
    .not("code", "in", `(${codes.join(",")})`);
  if (reset.error) throw new Error(`reset tracked: ${reset.error.message}`);
  const set = await db.from("stocks").update({ tracked: true }).in("code", codes);
  if (set.error) throw new Error(`set tracked: ${set.error.message}`);

  log(`tracked: 시가총액 상위 ${top.length}개 (기준일 ${basDt})`);
  top.forEach((p, i) => log(`  ${String(i + 1).padStart(2)}. ${p.code} ${p.name} (${p.market})`));
  return { basDt, codes };
}

/** 최근 기준일 해외주식 ETF 중 순자산총액 상위 n개를 tracked 로 지정 (주식 tracked 는 건드리지 않는다) */
export async function selectTopEtfs(db: SupabaseClient, n = 10, log: Log = noop) {
  const basDt = await findLatestBasDt(ETF_PRICE_PATH);
  const etfs = (await fetchEtfPrices({ basDt })).map(parseEtfItem);
  const top = pickTopEtfs(etfs, n);
  if (top.length === 0) throw new Error(`selectTopEtfs: no overseas stock ETFs on ${basDt}`);
  if (top.every((e) => e.netAssets === null)) log("  (응답에 순자산총액이 없어 시가총액으로 골랐습니다)");

  const rows = top.map((e) => ({
    code: e.code,
    name: e.name,
    market: "KOSPI",
    isin: e.isin,
    kind: "etf",
    underlying_index: e.underlying,
  }));
  await upsertChunks(db, "stocks", rows, "code");

  const codes = top.map((e) => e.code);
  const reset = await db
    .from("stocks")
    .update({ tracked: false })
    .eq("tracked", true)
    .eq("kind", "etf")
    .not("code", "in", `(${codes.join(",")})`);
  if (reset.error) throw new Error(`reset tracked etfs: ${reset.error.message}`);
  const set = await db.from("stocks").update({ tracked: true }).in("code", codes);
  if (set.error) throw new Error(`set tracked etfs: ${set.error.message}`);

  const eok = (x: number) => `${Math.round(x / 1e8).toLocaleString()}억`;
  log(`tracked ETF: 해외주식 ETF 상위 ${top.length}개 (기준일 ${basDt})`);
  top.forEach((e, i) =>
    log(`  ${String(i + 1).padStart(2)}. ${e.code} ${e.name} · 순자산 ${e.netAssets === null ? "-" : eok(e.netAssets)} · ${e.underlying ?? "기초지수 미상"}`),
  );
  return { basDt, codes };
}

interface TrackedStock {
  code: string;
  name: string;
  isin: string | null;
  dart_corp_code: string | null;
  kind: "stock" | "etf";
  underlying_index: string | null;
}

async function trackedStocks(db: SupabaseClient, codes?: string[]) {
  let q = db.from("stocks").select("code, name, isin, dart_corp_code, kind, underlying_index").order("code");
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
    const parsed = s.kind === "etf" ? (await fetchEtfPrices(params)).map(parseEtfItem) : (await fetchPrices(params)).map(parsePriceItem);
    const rows = parsed.filter((p) => p.code === s.code).map(toPriceRow);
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

/** tracked 주식 중 업종 코드가 비어 있는 종목만 OpenDART 기업개황에서 채운다 (업종은 거의 안 바뀐다) */
export async function syncIndustryCodes(db: SupabaseClient, log: Log = noop) {
  const { data, error } = await db
    .from("stocks")
    .select("code, name, dart_corp_code")
    .eq("tracked", true)
    .eq("kind", "stock")
    .is("induty_code", null)
    .not("dart_corp_code", "is", null)
    .order("code");
  if (error) throw new Error(`load stocks without industry: ${error.message}`);
  let filled = 0;
  for (const s of data as { code: string; name: string; dart_corp_code: string }[]) {
    const code = await fetchIndustryCode(s.dart_corp_code);
    if (!code) {
      log(`  ${s.code} ${s.name}: 업종 코드 없음`);
      continue;
    }
    const up = await db.from("stocks").update({ induty_code: code }).eq("code", s.code);
    if (up.error) throw new Error(`update industry ${s.code}: ${up.error.message}`);
    filled++;
  }
  log(`industry: ${data.length}개 중 ${filled}개 업종 코드 저장`);
  return { filled };
}

/** tracked 종목의 공시 목록. 마지막 저장일부터 다시 받는다 (같은 접수번호는 덮어씀) */
export async function collectFilings(db: SupabaseClient, opts: { codes?: string[] } = {}, log: Log = noop) {
  const stocks = await trackedStocks(db, opts.codes);
  const today = kstBasDt();
  let total = 0;

  for (const s of stocks) {
    if (s.kind === "etf") continue; // ETF 는 기업 공시가 없다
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
    // ETF 는 상품명 대신 따라가는 지수·시장 이름으로 찾는다
    const terms = s.kind === "etf" ? etfNewsTerms(s.name, s.underlying_index) : undefined;
    const items = await fetchGoogleNews(s.name, NEWS_DAYS, terms);
    const rows = toNewsRows(s.code, s.name, items, NEWS_PER_STOCK, today, terms);
    const { error } = await db.from("news").upsert(rows, { onConflict: "code,url", ignoreDuplicates: true });
    if (error) throw new Error(`upsert news ${s.code}: ${error.message}`);
    total += rows.length;
    log(`  ${s.code} ${s.name}: ${rows.length}건 (검색 ${items.length}건)`);
  }
  log(`news: ${stocks.length}개 종목, ${total}건 처리`);
  return { stocks: stocks.length, rows: total };
}

/** 판단에 넣을 최근 공시 기간(달력 일수)과 최대 건수 */
export const DECISION_FILING_DAYS = 30;
export const DECISION_MAX_FILINGS = 20;
/** 판단에 넣을 최근 뉴스 기간(달력 일수)과 최대 건수 */
export const DECISION_NEWS_DAYS = 7;
export const DECISION_MAX_HEADLINES = 20;

/**
 * 판단 입력. 기준일(지표 날짜)까지의 공시·뉴스만 쓴다.
 * 기준일 이후 정보가 섞이면 백테스트(신호일 이후 수익률)가 미래 정보를 본 셈이 된다.
 */
async function loadDecisionInput(db: SupabaseClient, s: TrackedStock): Promise<DecisionInput | null> {
  const ind = await db
    .from("indicators")
    .select("date, jev_input_text")
    .eq("code", s.code)
    .order("date", { ascending: false })
    .limit(1);
  if (ind.error) throw new Error(`load indicators ${s.code}: ${ind.error.message}`);
  const latest = ind.data[0] as { date: string; jev_input_text: string[] } | undefined;
  if (!latest) return null;

  const filings = await db
    .from("filings")
    .select("rcept_no, title")
    .eq("code", s.code)
    .gte("date", addDays(latest.date, -DECISION_FILING_DAYS))
    .lte("date", latest.date)
    .order("date", { ascending: false })
    .limit(DECISION_MAX_FILINGS);
  if (filings.error) throw new Error(`load filings ${s.code}: ${filings.error.message}`);

  const news = await db
    .from("news")
    .select("id, title")
    .eq("code", s.code)
    .gte("date", addDays(latest.date, -DECISION_NEWS_DAYS))
    .lte("date", latest.date)
    .order("published_at", { ascending: false })
    .limit(DECISION_MAX_HEADLINES);
  if (news.error) throw new Error(`load news ${s.code}: ${news.error.message}`);

  return {
    code: s.code,
    name: s.name,
    date: latest.date,
    indicators: latest.jev_input_text,
    filings: filings.data.map((f) => ({ id: f.rcept_no as string, title: f.title as string })),
    headlines: news.data.map((n) => ({ id: String(n.id), title: n.title as string })),
    ...(s.kind === "etf" ? { etf: { underlying: s.underlying_index } } : {}),
  };
}

/**
 * tracked 종목마다 판단 엔진을 한 번 호출해 jev_decisions 에 저장하고,
 * 항목별 판정(공시 악재 확률, 뉴스 긍정 확률)을 filings·news 에 적는다.
 * 같은 기준일에 이미 판단이 있으면 건너뛴다 (force 로 다시 호출).
 */
export async function runDecisions(
  db: SupabaseClient,
  engine: DecisionEngine,
  opts: { codes?: string[]; force?: boolean } & Deadline = {},
  log: Log = noop,
) {
  const stocks = await trackedStocks(db, opts.codes);
  let decided = 0;
  let complete = true;

  for (const s of stocks) {
    if (pastDeadline(opts)) {
      complete = false;
      log(`  시간 제한: ${s.code} 부터는 다음 실행에서 이어서 판단`);
      break;
    }
    const input = await loadDecisionInput(db, s);
    if (!input) {
      log(`  ${s.code} ${s.name}: 지표 없음, 건너뜀`);
      continue;
    }
    if (!opts.force) {
      const done = await db
        .from("jev_decisions")
        .select("question_key", { count: "exact", head: true })
        .eq("code", s.code)
        .eq("date", input.date);
      if (done.error) throw new Error(`check decisions ${s.code}: ${done.error.message}`);
      if ((done.count ?? 0) > 0) {
        log(`  ${s.code} ${s.name} ${input.date}: 이미 판단함`);
        continue;
      }
    }

    const result = await engine.decide(input);
    await upsertChunks(db, "jev_decisions", result.rows, "code,date,question_key");

    const updates = [
      ...[...result.filingNegative].map(([id, p]) =>
        db.from("filings").update({ jev_is_negative_prob: p }).eq("rcept_no", id),
      ),
      ...[...result.headlinePositive].map(([id, p]) => db.from("news").update({ jev_positive_prob: p }).eq("id", Number(id))),
    ];
    for (const r of await Promise.all(updates)) {
      if (r.error) throw new Error(`update item probabilities ${s.code}: ${r.error.message}`);
    }

    decided++;
    const summary = result.rows
      .map((r) => `${r.question_key}=${r.answer ?? r.probabilities.yes?.toFixed(2)}(${r.confidence?.toFixed(2)})`)
      .join(" ");
    log(`  ${s.code} ${s.name} ${input.date} [${result.rows[0]?.latency_ms}ms]: ${summary}`);
  }
  log(`decisions: ${decided}개 종목 판단 (${engine.name})${complete ? "" : ", 남은 종목 있음"}`);
  return { decided, complete };
}

/** 종목 리포트를 동시에 몇 건까지 쓸지 */
export const REPORT_CONCURRENCY = 5;

/** 리포트 모델 요금 (100만 토큰당 달러, claude-opus-5-5). 로그용 추정치 */
const REPORT_PRICE_PER_MTOK = { input: 4, output: 20 };

type DecisionKey = keyof StockReportInput["decisions"];

async function loadStockReportInput(db: SupabaseClient, s: TrackedStock): Promise<StockReportInput | null> {
  const ind = await db
    .from("indicators")
    .select("date, jev_input_text")
    .eq("code", s.code)
    .order("date", { ascending: false })
    .limit(1);
  if (ind.error) throw new Error(`load indicators ${s.code}: ${ind.error.message}`);
  const latest = ind.data[0] as { date: string; jev_input_text: string[] } | undefined;
  if (!latest) return null;
  const date = latest.date;

  const [prices, decisions, filings, news] = await Promise.all([
    db.from("daily_prices").select("close").eq("code", s.code).lte("date", date).order("date", { ascending: false }).limit(2),
    db.from("jev_decisions").select("question_key, answer, probabilities, confidence").eq("code", s.code).eq("date", date),
    db
      .from("filings")
      .select("date, title, jev_is_negative_prob")
      .eq("code", s.code)
      .gte("date", addDays(date, -DECISION_FILING_DAYS))
      .lte("date", date)
      .order("date", { ascending: false })
      .limit(DECISION_MAX_FILINGS),
    db
      .from("news")
      .select("title, jev_positive_prob")
      .eq("code", s.code)
      .gte("date", addDays(date, -DECISION_NEWS_DAYS))
      .lte("date", date)
      .order("published_at", { ascending: false })
      .limit(DECISION_MAX_HEADLINES),
  ]);
  for (const r of [prices, decisions, filings, news]) {
    if (r.error) throw new Error(`load report input ${s.code}: ${r.error.message}`);
  }
  if (!decisions.data?.length) return null; // 판단이 없으면 리포트도 쓰지 않는다

  const closes = (prices.data ?? []).map((p) => Number(p.close));
  const byKey: StockReportInput["decisions"] = {};
  for (const d of decisions.data) {
    byKey[d.question_key as DecisionKey] = {
      answer: d.answer,
      probabilities: d.probabilities,
      confidence: d.confidence === null ? null : Number(d.confidence),
    } satisfies DecisionSummary;
  }
  const num = (x: unknown) => (x === null || x === undefined ? null : Number(x));

  return {
    code: s.code,
    name: s.name,
    date,
    close: closes[0],
    change: closes.length === 2 && closes[1] > 0 ? closes[0] / closes[1] - 1 : null,
    indicators: latest.jev_input_text,
    decisions: byKey,
    held: isHeld(byKey.opinion?.confidence ?? null),
    filings: (filings.data ?? []).map((f) => ({ title: f.title, date: f.date, negativeProb: num(f.jev_is_negative_prob) })),
    headlines: (news.data ?? []).map((n) => ({ title: n.title, positiveProb: num(n.jev_positive_prob) })),
    ...(s.kind === "etf" ? { etf: { underlying: s.underlying_index } } : {}),
  };
}

async function reportExists(db: SupabaseClient, scope: string, date: string) {
  const { count, error } = await db
    .from("reports")
    .select("scope", { count: "exact", head: true })
    .eq("scope", scope)
    .eq("date", date);
  if (error) throw new Error(`check report ${scope}: ${error.message}`);
  return (count ?? 0) > 0;
}

/**
 * tracked 종목마다 Claude 리포트를 쓰고, 그 요약을 모아 시장 리포트(scope = 'market')를 쓴다.
 * 같은 기준일에 이미 리포트가 있으면 건너뛴다 (force 로 다시 작성).
 */
export async function runReports(
  db: SupabaseClient,
  writer: ReportWriter,
  opts: { codes?: string[]; force?: boolean; market?: boolean } & Deadline = {},
  log: Log = noop,
) {
  const stocks = await trackedStocks(db, opts.codes);
  let complete = true;
  const usage: ReportUsage = { inputTokens: 0, outputTokens: 0 };
  const addUsage = (u: ReportUsage) => {
    usage.inputTokens += u.inputTokens;
    usage.outputTokens += u.outputTokens;
  };
  let written = 0;

  // 리포트 한 건이 수십 초 걸려서, 몇 건씩 동시에 쓴다. 시장 리포트용 입력은 종목 순서대로 모은다
  const slots: (StockReportInput | null)[] = stocks.map(() => null);
  let next = 0;
  const worker = async () => {
    while (next < stocks.length) {
      if (pastDeadline(opts)) {
        if (complete) log(`  시간 제한: 남은 종목은 다음 실행에서 이어서 작성`);
        complete = false;
        return;
      }
      const i = next++;
      const s = stocks[i];
      const input = await loadStockReportInput(db, s);
      if (!input) {
        log(`  ${s.code} ${s.name}: 판단 없음, 건너뜀`);
        continue;
      }
      slots[i] = input;
      if (!opts.force && (await reportExists(db, s.code, input.date))) {
        log(`  ${s.code} ${s.name} ${input.date}: 이미 작성함`);
        continue;
      }
      const started = Date.now();
      const res = await writer.write(STOCK_SYSTEM, stockUserMessage(input));
      addUsage(res.usage);
      const row = toReportRow(s.code, input.date, res.output, res.model);
      const { error } = await db.from("reports").upsert(row, { onConflict: "scope,date" });
      if (error) throw new Error(`upsert report ${s.code}: ${error.message}`);
      written++;
      log(`  ${s.code} ${s.name} ${input.date} [${Date.now() - started}ms]: ${row.summary}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(REPORT_CONCURRENCY, stocks.length) }, worker));
  const inputs = slots.filter((x): x is StockReportInput => x !== null);

  // 종목 리포트를 다 쓰기 전에 멈췄다면 시장 리포트는 다음 실행으로 미룬다
  const stockInputs = inputs.filter((i) => !i.etf);
  if (complete && pastDeadline(opts)) {
    complete = false;
    log("  시간 제한: 시장 리포트는 다음 실행에서 작성");
  }
  if (complete && opts.market !== false && stockInputs.length > 0) {
    const counts = new Map<string, number>();
    for (const i of stockInputs) counts.set(i.date, (counts.get(i.date) ?? 0) + 1);
    const date = [...counts].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0][0];

    if (!opts.force && (await reportExists(db, "market", date))) {
      log(`  market ${date}: 이미 작성함`);
    } else {
      const sameDay = stockInputs.filter((i) => i.date === date);
      const { data, error } = await db
        .from("reports")
        .select("scope, summary")
        .eq("date", date)
        .in(
          "scope",
          sameDay.map((i) => i.code),
        );
      if (error) throw new Error(`load stock reports: ${error.message}`);
      const summaries = new Map((data ?? []).map((r) => [r.scope as string, r.summary as string]));
      const market: MarketReportInput = {
        date,
        stocks: sameDay.map((i) => ({
          name: i.name,
          change: i.change,
          trend: i.decisions.trend?.answer ?? null,
          opinion: i.decisions.opinion?.answer ?? null,
          held: i.held,
          summary: summaries.get(i.code) ?? null,
        })),
      };
      const res = await writer.write(MARKET_SYSTEM, marketUserMessage(market));
      addUsage(res.usage);
      const row = toReportRow("market", date, res.output, res.model);
      const up = await db.from("reports").upsert(row, { onConflict: "scope,date" });
      if (up.error) throw new Error(`upsert market report: ${up.error.message}`);
      written++;
      log(`  market ${date}: ${row.summary} [${row.keywords.join(", ")}]`);
    }
  }

  const cost =
    (usage.inputTokens * REPORT_PRICE_PER_MTOK.input + usage.outputTokens * REPORT_PRICE_PER_MTOK.output) / 1_000_000;
  log(
    `reports: ${written}건 작성, 입력 ${usage.inputTokens.toLocaleString()} / 출력 ${usage.outputTokens.toLocaleString()} 토큰 (약 $${cost.toFixed(3)})`,
  );
  return { written, usage, cost, complete };
}
