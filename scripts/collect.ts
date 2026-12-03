/**
 * 로컬에서 수집 작업 실행:
 *   pnpm collect stocks       KRX 상장종목 전체 → stocks
 *   pnpm collect top [n]      시가총액 상위 n개(기본 30) → tracked
 *   pnpm collect prices       tracked 종목 일봉 수집 (처음이면 약 1년치)
 *   pnpm collect indicators   tracked 종목 최신 지표 계산
 *   pnpm collect dart         OpenDART 회사 고유번호 → stocks.dart_corp_code
 *   pnpm collect filings      tracked 종목 공시 (처음이면 90일치)
 *   pnpm collect news         tracked 종목 최근 7일 뉴스 헤드라인 (Google 뉴스 RSS)
 *   pnpm collect all          위 순서대로 전부
 * 배치 엔드포인트(8단계)가 생기면 같은 함수를 재사용한다.
 */
import {
  collectFilings,
  collectNews,
  collectPrices,
  computeIndicators,
  selectTopByMarketCap,
  syncDartCorpCodes,
  syncListedStocks,
} from "@/lib/collect";
import { createAdminClient } from "@/lib/supabase/server";

const log = (msg: string) => console.log(msg);

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  const db = createAdminClient();

  switch (cmd) {
    case "stocks":
      await syncListedStocks(db, log);
      break;
    case "top":
      await selectTopByMarketCap(db, arg ? Number(arg) : 30, log);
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
    case "all":
      await syncListedStocks(db, log);
      await selectTopByMarketCap(db, 30, log);
      await collectPrices(db, {}, log);
      await computeIndicators(db, {}, log);
      await syncDartCorpCodes(db, log);
      await collectFilings(db, {}, log);
      await collectNews(db, {}, log);
      break;
    default:
      console.error("usage: pnpm collect <stocks|top [n]|prices|indicators|dart|filings|news|all>");
      process.exit(1);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
