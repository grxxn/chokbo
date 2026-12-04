import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findLatestBasDt, PRICE_PATH } from "@/lib/datagokr/client";
import type { DecisionEngine } from "@/lib/decisions/types";
import type { ReportWriter } from "@/lib/reports/claude";
import {
  collectFilings,
  collectNews,
  collectPrices,
  computeIndicators,
  runDecisions,
  runReports,
  selectTopByMarketCap,
  selectTopEtfs,
  syncDartCorpCodes,
  syncIndustryCodes,
  syncListedStocks,
} from "./index";

type Log = (msg: string) => void;

export const TOP_STOCKS = 30;
export const TOP_ETFS = 10;

export interface DailyOptions {
  /** 이 시각(ms)이 지나면 다음 종목을 시작하지 않는다 */
  deadline?: number;
  /** Jev·Claude 를 만들 때만 키가 필요하므로 지연 생성한다 */
  engine: () => DecisionEngine;
  writer: () => ReportWriter;
}

export interface DailyResult {
  /** 판단과 리포트까지 모두 끝났는지. false 면 다음 실행이 이어서 한다 */
  complete: boolean;
  decided: number;
  written: number;
}

/** tracked 종목 중 OpenDART 고유번호가 없는 국내 주식이 있는지 (새로 편입된 종목) */
async function needsDartSync(db: SupabaseClient) {
  const { count, error } = await db
    .from("stocks")
    .select("code", { count: "exact", head: true })
    .eq("tracked", true)
    .eq("kind", "stock")
    .is("dart_corp_code", null);
  if (error) throw new Error(`check dart codes: ${error.message}`);
  return (count ?? 0) > 0;
}

/**
 * 공공데이터의 최신 기준일 지표가 tracked 국내 주식 모두에 이미 있으면 그날 수집은 끝난 것이다.
 * 시간 제한 때문에 같은 날 다시 불렸을 때 1분 넘는 수집을 반복하지 않으려고 쓴다.
 */
async function collectedToday(db: SupabaseClient) {
  const basDt = await findLatestBasDt(PRICE_PATH);
  const date = `${basDt.slice(0, 4)}-${basDt.slice(4, 6)}-${basDt.slice(6, 8)}`;
  const tracked = await db.from("stocks").select("code").eq("tracked", true).eq("kind", "stock");
  if (tracked.error) throw new Error(`load tracked: ${tracked.error.message}`);
  const codes = tracked.data.map((r) => r.code as string);
  if (codes.length === 0) return { done: false, date };
  const done = await db.from("indicators").select("code", { count: "exact", head: true }).eq("date", date).in("code", codes);
  if (done.error) throw new Error(`check indicators: ${done.error.message}`);
  return { done: done.count === codes.length, date };
}

/**
 * 하루 배치 전체: 수집 → 지표 → Jev 판단 → Claude 리포트.
 * 모든 단계가 멱등이라 같은 날 여러 번 불러도 된다.
 * 판단·리포트는 이미 끝난 종목을 건너뛰므로, 시간 제한에 걸려 멈추면 다음 실행이 남은 종목부터 이어 간다.
 */
export async function runDaily(db: SupabaseClient, opts: DailyOptions, log: Log): Promise<DailyResult> {
  const today = await collectedToday(db);
  if (today.done) {
    log(`수집: ${today.date} 자료는 이미 모았어요. 판단·리포트만 이어서 합니다`);
  } else {
    await collect(db, log);
  }

  const d = await runDecisions(db, opts.engine(), { deadline: opts.deadline }, log);
  if (!d.complete) return { complete: false, decided: d.decided, written: 0 };

  const r = await runReports(db, opts.writer(), { deadline: opts.deadline }, log);
  return { complete: r.complete, decided: d.decided, written: r.written };
}

/** 상장종목 → 추적 대상 선정 → 시세 → 지표 → 공시 → 뉴스 */
async function collect(db: SupabaseClient, log: Log) {
  await syncListedStocks(db, log);
  await selectTopByMarketCap(db, TOP_STOCKS, log);
  await selectTopEtfs(db, TOP_ETFS, log);
  await collectPrices(db, {}, log);
  await computeIndicators(db, {}, log);
  // 회사 고유번호 파일은 크고 거의 바뀌지 않으니, 비어 있는 종목이 있을 때만 받는다
  if (await needsDartSync(db)) await syncDartCorpCodes(db, log);
  // 새로 상위권에 든 종목만 업종 코드가 비어 있다. 비어 있는 종목만 부르니 평소엔 조회 한 번으로 끝난다
  await syncIndustryCodes(db, log);
  await collectFilings(db, {}, log);
  await collectNews(db, {}, log);
}
