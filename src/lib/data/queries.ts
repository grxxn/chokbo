import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  DECISION_FILING_DAYS,
  DECISION_MAX_FILINGS,
  DECISION_MAX_HEADLINES,
  DECISION_NEWS_DAYS,
} from "@/lib/collect";
import { runBacktest, type BacktestResult, type BacktestSignal, type HitRate } from "@/lib/backtest";
import { sinceLastPriceBreak, type DailyBar } from "@/lib/indicators/compute";
import { createReadClient } from "@/lib/supabase/server";
import { changeOf, signalOf, type SignalKey } from "@/lib/view/format";
import { sectorMoods, sectorOf, type SectorMood } from "@/lib/view/sector";

/**
 * 화면용 조회. 데이터는 하루 한 번 배치로 바뀌므로 'use cache' 로 캐시하고,
 * 배치가 끝나면 revalidateTag(DATA_TAG) 로 갱신한다.
 */
export const DATA_TAG = "daily-data";

/** 차트에 보여 줄 최대 거래일 수 (약 1년) */
const CHART_BARS = 260;

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what}: ${error?.message ?? "unknown error"}`);
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface Report {
  date: string;
  summary: string;
  reasons: string[];
  risks: string[];
  keywords: string[];
  model: string;
}

const splitLines = (s: string | null) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

function toReport(r: {
  date: string;
  summary: string;
  reasons: string | null;
  risks: string | null;
  keywords: string[];
  model: string;
}): Report {
  return { date: r.date, summary: r.summary, reasons: splitLines(r.reasons), risks: splitLines(r.risks), keywords: r.keywords, model: r.model };
}

/* ---------- 홈 ---------- */

export interface StockOverview {
  code: string;
  name: string;
  market: string;
  kind: "stock" | "etf";
  /** ETF 기초지수명 */
  underlying: string | null;
  date: string | null;
  close: number | null;
  change: number | null;
  signal: SignalKey;
  confidence: number | null;
  /** 판단 보류여도 모델이 기운 쪽 (add/hold/reduce)과 그 확률 */
  lean: { answer: string; prob: number | null } | null;
  /** 가격 추세 판단 (up/down/sideways) */
  trend: string | null;
  summary: string | null;
}

export interface HomeData {
  /** 국내 주식 기준일 */
  date: string | null;
  /** 해외주식 ETF 기준일 */
  etfDate: string | null;
  market: Report | null;
  stocks: StockOverview[];
  /** 업종별 뉴스 분위기 (긍정적인 업종부터) */
  sectors: SectorMood[];
}

/** 최신 지표 기준일 (모든 tracked 종목 중 가장 최근) */
async function latestDate(db: ReturnType<typeof createReadClient>): Promise<string | null> {
  const { data, error } = await db.from("indicators").select("date").order("date", { ascending: false }).limit(1);
  if (error) fail("load latest date", error);
  return (data[0]?.date as string | undefined) ?? null;
}

const maxDate = (xs: (string | null | undefined)[]) => xs.filter((x): x is string => !!x).sort().at(-1) ?? null;

/**
 * 홈 데이터. 종목마다 자기 최신 지표 기준일의 판단·리포트를 쓴다
 * (국내 주식과 ETF 는 시세 API 가 달라 기준일이 하루 이틀 어긋날 수 있다).
 */
export async function getHomeData(): Promise<HomeData> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATA_TAG);

  const db = createReadClient();
  const [stocksRes, latest] = await Promise.all([
    db.from("stocks").select("code, name, market, kind, underlying_index, induty_code").eq("tracked", true),
    latestDate(db),
  ]);
  if (stocksRes.error) fail("load tracked stocks", stocksRes.error);
  const stocks = stocksRes.data as {
    code: string;
    name: string;
    market: string;
    kind: "stock" | "etf";
    underlying_index: string | null;
    induty_code: string | null;
  }[];
  if (!latest || stocks.length === 0) return { date: latest, etfDate: null, market: null, stocks: [], sectors: [] };

  const codes = stocks.map((s) => s.code);
  const since = addDays(latest, -14);
  const ind = await db.from("indicators").select("code, date").in("code", codes).gte("date", since).order("date", { ascending: false });
  if (ind.error) fail("load home indicator dates", ind.error);
  const dateBy = new Map<string, string>();
  for (const r of ind.data) if (!dateBy.has(r.code)) dateBy.set(r.code, r.date);
  const oldest = [...dateBy.values()].sort()[0] ?? latest;

  const [prices, decisions, reports, market] = await Promise.all([
    db
      .from("daily_prices")
      .select("code, date, close")
      .in("code", codes)
      .gte("date", addDays(oldest, -14))
      .lte("date", latest)
      .order("date", { ascending: false }),
    db
      .from("jev_decisions")
      .select("code, date, question_key, answer, probabilities, confidence")
      .in("code", codes)
      .in("question_key", ["opinion", "trend", "news_positive"])
      .gte("date", oldest),
    db.from("reports").select("scope, date, summary").in("scope", codes).gte("date", oldest),
    db
      .from("reports")
      .select("date, summary, reasons, risks, keywords, model")
      .eq("scope", "market")
      .lte("date", latest)
      .order("date", { ascending: false })
      .limit(1),
  ]);
  for (const [what, r] of [
    ["prices", prices],
    ["decisions", decisions],
    ["reports", reports],
    ["market report", market],
  ] as const) {
    if (r.error) fail(`load home ${what}`, r.error);
  }

  const onOwnDate = (code: string, date: string) => dateBy.get(code) === date;
  const closes = new Map<string, { date: string; close: number }[]>();
  for (const p of prices.data ?? []) {
    const own = dateBy.get(p.code);
    if (own && p.date > own) continue;
    const list = closes.get(p.code) ?? [];
    list.push({ date: p.date, close: Number(p.close) });
    closes.set(p.code, list);
  }
  type Row = { code: string; date: string; question_key: string; answer: string | null; probabilities: Record<string, number>; confidence: number | null };
  const rows = ((decisions.data ?? []) as Row[]).filter((d) => onOwnDate(d.code, d.date));
  const rowsOf = (key: string) => new Map(rows.filter((o) => o.question_key === key).map((o) => [o.code, o]));
  const opinionBy = rowsOf("opinion");
  const trendBy = rowsOf("trend");
  const newsBy = rowsOf("news_positive");
  const summaryBy = new Map(
    (reports.data ?? []).filter((r) => onOwnDate(r.scope, r.date)).map((r) => [r.scope as string, r.summary as string]),
  );

  const overview: StockOverview[] = stocks.map((s) => {
    const c = closes.get(s.code) ?? [];
    const o = opinionBy.get(s.code);
    const confidence = o?.confidence === null || o?.confidence === undefined ? null : Number(o.confidence);
    return {
      code: s.code,
      name: s.name,
      market: s.market,
      kind: s.kind,
      underlying: s.underlying_index,
      date: dateBy.get(s.code) ?? c[0]?.date ?? null,
      close: c[0]?.close ?? null,
      change: changeOf(c.map((x) => x.close)),
      signal: o ? signalOf({ answer: o.answer, confidence }) : "none",
      confidence,
      lean: o?.answer ? { answer: o.answer, prob: o.probabilities?.[o.answer] ?? null } : null,
      trend: trendBy.get(s.code)?.answer ?? null,
      summary: summaryBy.get(s.code) ?? null,
    };
  });

  return {
    date: maxDate(overview.filter((s) => s.kind === "stock").map((s) => s.date)) ?? latest,
    etfDate: maxDate(overview.filter((s) => s.kind === "etf").map((s) => s.date)),
    market: market.data?.[0] ? toReport(market.data[0]) : null,
    stocks: overview,
    sectors: sectorMoods(
      stocks.map((s) => {
        const yes = newsBy.get(s.code)?.probabilities?.yes;
        return { code: s.code, name: s.name, sector: sectorOf(s), newsPositive: typeof yes === "number" ? yes : null };
      }),
    ),
  };
}

/* ---------- 백테스트 ---------- */

type HistoryRow = { code?: string; date: string; answer: string | null; confidence: unknown; probabilities: unknown };

function toSignal(h: HistoryRow): BacktestSignal {
  return {
    date: h.date,
    answer: h.answer,
    confidence: num(h.confidence),
    probabilities: (h.probabilities as Record<string, number> | null) ?? {},
  };
}

/** 백테스트용 종가 (가장 이른 신호일부터). 신호가 없으면 부르지 않는다 */
async function backtestBars(db: ReturnType<typeof createReadClient>, code: string, since: string | undefined): Promise<DailyBar[]> {
  if (!since) return [];
  const { data, error } = await db.from("daily_prices").select("date, close").eq("code", code).gte("date", since).order("date", { ascending: true });
  if (error) fail(`load backtest prices ${code}`, error);
  return data.map((p) => {
    const close = Number(p.close);
    return { date: p.date as string, open: close, high: close, low: close, close, volume: 0 };
  });
}

export interface BacktestStock {
  code: string;
  name: string;
  kind: "stock" | "etf";
  result: BacktestResult;
}

export interface BacktestOverview {
  stocks: BacktestStock[];
  confident: HitRate;
  lean: HitRate;
  pending: number;
  signals: number;
}

const addRate = (a: HitRate, b: HitRate): HitRate => ({ hits: a.hits + b.hits, scored: a.scored + b.scored });

/** 전체 tracked 종목의 백테스트 */
export async function getBacktestOverview(): Promise<BacktestOverview> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATA_TAG);

  const db = createReadClient();
  const [stocksRes, historyRes] = await Promise.all([
    db.from("stocks").select("code, name, kind").eq("tracked", true).order("code"),
    db
      .from("jev_decisions")
      .select("code, date, answer, confidence, probabilities")
      .eq("question_key", "opinion")
      .order("date", { ascending: true }),
  ]);
  if (stocksRes.error) fail("load tracked stocks", stocksRes.error);
  if (historyRes.error) fail("load opinion history", historyRes.error);

  const byCode = new Map<string, BacktestSignal[]>();
  for (const h of historyRes.data as (HistoryRow & { code: string })[]) {
    const list = byCode.get(h.code) ?? [];
    list.push(toSignal(h));
    byCode.set(h.code, list);
  }

  const stocks = await Promise.all(
    (stocksRes.data as { code: string; name: string; kind: "stock" | "etf" }[]).map(async (s) => {
      const history = byCode.get(s.code) ?? [];
      return { ...s, result: runBacktest(history, await backtestBars(db, s.code, history[0]?.date)) };
    }),
  );

  let confident: HitRate = { hits: 0, scored: 0 };
  let lean: HitRate = { hits: 0, scored: 0 };
  let pending = 0;
  let signals = 0;
  for (const s of stocks) {
    confident = addRate(confident, s.result.confident);
    lean = addRate(lean, s.result.lean);
    pending += s.result.pending;
    signals += s.result.rows.length;
  }
  return { stocks, confident, lean, pending, signals };
}

/* ---------- 종목 리포트 ---------- */

export interface Decision {
  key: string;
  type: "choice" | "noul" | "score";
  answer: string | null;
  probabilities: Record<string, number>;
  confidence: number | null;
  latencyMs: number | null;
  engine: string;
  question: unknown;
}

export interface StockPageData {
  stock: { code: string; name: string; market: string; kind: "stock" | "etf"; underlying: string | null };
  date: string;
  close: number;
  change: number | null;
  bars: DailyBar[];
  /** 가격 단절(액면분할 등)로 차트 앞부분을 잘랐는지 */
  barsTrimmed: boolean;
  indicators: string[];
  metrics: { ma20: number | null; ma60: number | null; rsi14: number | null; volRatio: number | null; from52wHigh: number | null };
  decisions: Decision[];
  /** Jev 에 넘긴 원본 요청 (모든 질문이 같은 state 를 공유) */
  request: { model: string | null; state: unknown; questions: Record<string, unknown> } | null;
  report: Report | null;
  filings: { rceptNo: string; date: string; title: string; url: string; negativeProb: number | null }[];
  news: { id: number; date: string; title: string; url: string; positiveProb: number | null }[];
  /** 과거 참고 의견이 20거래일 뒤 맞았는지 */
  backtest: BacktestResult;
}

export async function getTrackedCodes(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATA_TAG);

  const { data, error } = await createReadClient().from("stocks").select("code").eq("tracked", true).order("code");
  if (error) fail("load tracked codes", error);
  return data.map((r) => r.code as string);
}

const num = (x: unknown) => (x === null || x === undefined ? null : Number(x));

/** tracked 종목의 최신 기준일 리포트 화면 데이터. 종목이 없거나 지표가 아직 없으면 null */
export async function getStockPageData(code: string): Promise<StockPageData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATA_TAG);

  if (!/^[0-9A-Z]{6}$/.test(code)) return null;
  const db = createReadClient();
  const [stockRes, indRes, historyRes] = await Promise.all([
    db.from("stocks").select("code, name, market, tracked, kind, underlying_index").eq("code", code).maybeSingle(),
    db.from("indicators").select("date, jev_input_text, ma20, ma60, rsi14, vol_ratio, from_52w_high").eq("code", code).order("date", { ascending: false }).limit(1),
    db
      .from("jev_decisions")
      .select("date, answer, confidence, probabilities")
      .eq("code", code)
      .eq("question_key", "opinion")
      .order("date", { ascending: true }),
  ]);
  if (stockRes.error) fail(`load stock ${code}`, stockRes.error);
  if (indRes.error) fail(`load indicators ${code}`, indRes.error);
  if (historyRes.error) fail(`load opinion history ${code}`, historyRes.error);
  const stock = stockRes.data as
    | { code: string; name: string; market: string; tracked: boolean; kind: "stock" | "etf"; underlying_index: string | null }
    | null;
  const ind = indRes.data[0] as
    | { date: string; jev_input_text: string[]; ma20: unknown; ma60: unknown; rsi14: unknown; vol_ratio: unknown; from_52w_high: unknown }
    | undefined;
  if (!stock || !ind) return null;
  const date = ind.date;
  const history = (historyRes.data as HistoryRow[]).map(toSignal);

  const [prices, decisions, report, filings, news, btBars] = await Promise.all([
    db
      .from("daily_prices")
      .select("date, open, high, low, close, volume")
      .eq("code", code)
      .lte("date", date)
      .order("date", { ascending: false })
      .limit(CHART_BARS),
    db
      .from("jev_decisions")
      .select("question_key, question_type, answer, probabilities, confidence, latency_ms, engine, raw_response")
      .eq("code", code)
      .eq("date", date),
    db
      .from("reports")
      .select("date, summary, reasons, risks, keywords, model")
      .eq("scope", code)
      .eq("date", date)
      .maybeSingle(),
    db
      .from("filings")
      .select("rcept_no, date, title, url, jev_is_negative_prob")
      .eq("code", code)
      .gte("date", addDays(date, -DECISION_FILING_DAYS))
      .lte("date", date)
      .order("date", { ascending: false })
      .limit(DECISION_MAX_FILINGS),
    db
      .from("news")
      .select("id, date, title, url, jev_positive_prob")
      .eq("code", code)
      .gte("date", addDays(date, -DECISION_NEWS_DAYS))
      .lte("date", date)
      .order("published_at", { ascending: false })
      .limit(DECISION_MAX_HEADLINES),
    backtestBars(db, code, history[0]?.date),
  ]);
  for (const [what, r] of [
    ["prices", prices],
    ["decisions", decisions],
    ["report", report],
    ["filings", filings],
    ["news", news],
  ] as const) {
    if (r.error) fail(`load ${what} ${code}`, r.error);
  }

  const allBars: DailyBar[] = (prices.data ?? [])
    .map((p) => ({
      date: p.date as string,
      open: Number(p.open),
      high: Number(p.high),
      low: Number(p.low),
      close: Number(p.close),
      volume: Number(p.volume),
    }))
    .reverse();
  const bars = [...sinceLastPriceBreak(allBars)];
  const closesDesc = allBars.map((b) => b.close).reverse();

  const ORDER = ["opinion", "trend", "volatility_risk", "filing_negative", "news_positive"];
  type Raw = { model?: string; state?: unknown; question?: unknown } | null;
  const rows = [...(decisions.data ?? [])].sort(
    (a, b) => ORDER.indexOf(a.question_key) - ORDER.indexOf(b.question_key),
  );
  const decisionList: Decision[] = rows.map((d) => ({
    key: d.question_key,
    type: d.question_type,
    answer: d.answer,
    probabilities: d.probabilities ?? {},
    confidence: num(d.confidence),
    latencyMs: num(d.latency_ms),
    engine: d.engine,
    question: (d.raw_response as Raw)?.question ?? null,
  }));
  const firstRaw = (rows[0]?.raw_response as Raw) ?? null;
  const request = firstRaw
    ? {
        model: firstRaw.model ?? null,
        state: firstRaw.state ?? null,
        questions: Object.fromEntries(rows.map((d) => [d.question_key, (d.raw_response as Raw)?.question ?? null])),
      }
    : null;

  return {
    stock: { code: stock.code, name: stock.name, market: stock.market, kind: stock.kind, underlying: stock.underlying_index },
    date,
    close: closesDesc[0] ?? 0,
    change: changeOf(closesDesc),
    bars,
    barsTrimmed: bars.length < allBars.length,
    indicators: ind.jev_input_text,
    metrics: {
      ma20: num(ind.ma20),
      ma60: num(ind.ma60),
      rsi14: num(ind.rsi14),
      volRatio: num(ind.vol_ratio),
      from52wHigh: num(ind.from_52w_high),
    },
    decisions: decisionList,
    request,
    report: report.data ? toReport(report.data) : null,
    filings: (filings.data ?? []).map((f) => ({
      rceptNo: f.rcept_no,
      date: f.date,
      title: f.title,
      url: f.url,
      negativeProb: num(f.jev_is_negative_prob),
    })),
    news: (news.data ?? []).map((n) => ({
      id: Number(n.id),
      date: n.date,
      title: n.title,
      url: n.url,
      positiveProb: num(n.jev_positive_prob),
    })),
    backtest: runBacktest(history, btBars),
  };
}
