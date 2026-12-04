import type { Metadata } from "next";
import { Suspense } from "react";
import { getBacktestOverview } from "@/lib/data/queries";
import { BACKTEST_HORIZON } from "@/lib/backtest";
import { BacktestNote, RateCards, StockRateTable } from "../_components/Backtest";
import { Choki } from "../_components/Choki";
import { SectionTitle } from "../_components/ui";

export const metadata: Metadata = { title: "촉이의 성적표" };

export default function BacktestPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted">
          <Choki mood="calm" size={72} effects={false} />
          촉이가 지난 신호를 채점하는 중이에요…
        </div>
      }
    >
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const o = await getBacktestOverview();
  const scored = o.confident.scored + o.lean.scored;
  return (
    <div className="space-y-10">
      <div className="flex flex-col items-center gap-5 text-center md:flex-row md:items-end md:text-left">
        <Choki mood={scored === 0 ? "unsure" : "calm"} size={110} />
        <div>
          <h1 className="font-display text-[36px] leading-tight md:text-[40px]">촉이의 성적표</h1>
          <p className="mt-2 text-sm text-muted">
            지난 참고 의견이 {BACKTEST_HORIZON}거래일 뒤 실제로 맞았는지 전체 종목을 모아 채점했어요. 신호 기록 {o.signals}개 중 채점 대기{" "}
            {o.pending}개예요.
          </p>
        </div>
      </div>

      <section>
        <SectionTitle title="전체 적중률" desc="동전 던지기(50%)보다 잘 맞히는지 보세요. 확신 신호가 보류 신호보다 잘 맞아야 확신 기준이 제 역할을 하는 거예요." />
        <RateCards confident={o.confident} lean={o.lean} />
      </section>

      <section>
        <SectionTitle title="종목별 성적" desc="종목 이름을 누르면 신호 하나하나의 채점 결과를 볼 수 있어요." />
        <StockRateTable overview={o} />
      </section>

      <BacktestNote />
    </div>
  );
}
