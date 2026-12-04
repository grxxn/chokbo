/**
 * 로컬에서 수집 작업 실행:
 *   pnpm collect stocks       KRX 상장종목 전체 → stocks
 *   pnpm collect top [n]      시가총액 상위 n개(기본 30) → tracked
 *   pnpm collect etfs [n]     해외주식 ETF 지수별 1개씩 순자산총액 상위 n개(기본 10) → tracked
 *   pnpm collect prices       tracked 종목 일봉 수집 (처음이면 약 1년치)
 *   pnpm collect indicators   tracked 종목 최신 지표 계산
 *   pnpm collect dart         OpenDART 회사 고유번호 → stocks.dart_corp_code
 *   pnpm collect industry     OpenDART 기업개황 업종 코드 → stocks.induty_code (비어 있는 tracked 주식만)
 *   pnpm collect filings      tracked 종목 공시 (처음이면 90일치)
 *   pnpm collect news         tracked 종목 최근 7일 뉴스 헤드라인 (Google 뉴스 RSS)
 *   pnpm collect decisions [--force] [코드...]
 *                             tracked(또는 지정한) 종목을 Jev 로 판단. 같은 기준일은 --force 일 때만 다시 호출
 *   pnpm collect reports [--force] [--no-market] [코드...]
 *                             종목별 Claude 리포트 + 시장 리포트. 같은 기준일은 --force 일 때만 다시 작성
 *   pnpm collect all          위 순서대로 전부
 * `all` 은 배치 라우트(/api/cron/daily)와 같은 runDaily 를 쓴다.
 */
import { randomUUID } from "node:crypto";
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
} from "@/lib/collect";
import { runDaily } from "@/lib/collect/daily";
import { releaseBatchLock, withBatchLock } from "@/lib/cron/lock";
import { createJevEngine } from "@/lib/decisions/jev";
import { createClaudeWriter } from "@/lib/reports/claude";
import { createAdminClient } from "@/lib/supabase/server";

const log = (msg: string) => console.log(msg);

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const arg = rest[0];
  const db = createAdminClient();

  switch (cmd) {
    case "stocks":
      await syncListedStocks(db, log);
      break;
    case "top":
      await selectTopByMarketCap(db, arg ? Number(arg) : 30, log);
      break;
    case "etfs":
      await selectTopEtfs(db, arg ? Number(arg) : 10, log);
      break;
    case "prices":
      await collectPrices(db, {}, log);
      break;
    case "indicators":
      await computeIndicators(db, {}, log);
      break;
    case "dart":
      await syncDartCorpCodes(db, log);
      break;
    case "industry":
      await syncIndustryCodes(db, log);
      break;
    case "filings":
      await collectFilings(db, {}, log);
      break;
    case "news":
      await collectNews(db, {}, log);
      break;
    case "decisions": {
      const codes = rest.filter((a) => !a.startsWith("--"));
      await runDecisions(db, createJevEngine(), { codes, force: rest.includes("--force") }, log);
      break;
    }
    case "reports": {
      const codes = rest.filter((a) => !a.startsWith("--"));
      await runReports(
        db,
        createClaudeWriter(),
        { codes, force: rest.includes("--force"), market: !rest.includes("--no-market") },
        log,
      );
      break;
    }
    case "all": {
      // 크론 실행과 겹치면 같은 리포트를 두 번 쓰게 되니 같은 잠금을 쓴다.
      // 시간 제한 없이 끝까지 도니 잠금을 길게 잡고, Ctrl+C 로 멈추면 바로 푼다
      const holder = randomUUID();
      const stop = () => void releaseBatchLock(db, "daily", holder).finally(() => process.exit(130));
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
      const run = await withBatchLock(
        db,
        "daily",
        60 * 60,
        () => runDaily(db, { engine: createJevEngine, writer: createClaudeWriter }, log),
        holder,
      );
      if (run.locked) console.error("다른 배치가 실행 중이에요. 끝난 뒤 다시 실행해 주세요.");
      break;
    }
    default:
      console.error("usage: pnpm collect <stocks|top [n]|etfs [n]|prices|indicators|dart|filings|news|decisions|reports|all>");
      process.exit(1);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
