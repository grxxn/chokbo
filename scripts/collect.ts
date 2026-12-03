/**
 * 로컬에서 수집 작업 실행:
 *   pnpm collect stocks       KRX 상장종목 전체 → stocks
 *   pnpm collect top [n]      시가총액 상위 n개(기본 30) → tracked
 *   pnpm collect etfs [n]     해외주식 ETF 지수별 1개씩 순자산총액 상위 n개(기본 10) → tracked
 *   pnpm collect prices       tracked 종목 일봉 수집 (처음이면 약 1년치)
 *   pnpm collect indicators   tracked 종목 최신 지표 계산
 *   pnpm collect dart         OpenDART 회사 고유번호 → stocks.dart_corp_code
 *   pnpm collect filings      tracked 종목 공시 (처음이면 90일치)
 *   pnpm collect news         tracked 종목 최근 7일 뉴스 헤드라인 (Google 뉴스 RSS)
 *   pnpm collect decisions [--force] [코드...]
 *                             tracked(또는 지정한) 종목을 Jev 로 판단. 같은 기준일은 --force 일 때만 다시 호출
 *   pnpm collect reports [--force] [--no-market] [코드...]
 *                             종목별 Claude 리포트 + 시장 리포트. 같은 기준일은 --force 일 때만 다시 작성
 *   pnpm collect all          위 순서대로 전부
 * 배치 엔드포인트(8단계)가 생기면 같은 함수를 재사용한다.
 */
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
  syncListedStocks,
} from "@/lib/collect";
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
    case "all":
      await syncListedStocks(db, log);
      await selectTopByMarketCap(db, 30, log);
      await selectTopEtfs(db, 10, log);
      await collectPrices(db, {}, log);
      await computeIndicators(db, {}, log);
      await syncDartCorpCodes(db, log);
      await collectFilings(db, {}, log);
      await collectNews(db, {}, log);
      await runDecisions(db, createJevEngine(), {}, log);
      await runReports(db, createClaudeWriter(), {}, log);
      break;
    default:
      console.error("usage: pnpm collect <stocks|top [n]|etfs [n]|prices|indicators|dart|filings|news|decisions|reports|all>");
      process.exit(1);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
