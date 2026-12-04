import Link from "next/link";
import {
  BACKTEST_HORIZON,
  BACKTEST_MIN_SAMPLE,
  hitRate,
  type BacktestResult,
  type BacktestRow,
  type HitRate,
  type Outcome,
} from "@/lib/backtest";
import type { BacktestOverview } from "@/lib/data/queries";
import { CONFIDENCE_THRESHOLD } from "@/lib/decisions/questions";
import { formatDateKo, formatProb } from "@/lib/view/format";
import { Card, Change, SignalChip } from "./ui";

/** 종목 페이지 표에 보여 줄 최근 신호 수 */
const VISIBLE = 10;

const OUTCOME: Record<Outcome, { label: string; className: string }> = {
  hit: { label: "적중", className: "bg-emerald-50 text-emerald-700" },
  miss: { label: "빗나감", className: "bg-rose-50 text-rose-700" },
  pending: { label: "채점 대기", className: "bg-[#eeeeea] text-muted" },
  flat: { label: "채점 안 함", className: "bg-[#eeeeea] text-muted" },
  excluded: { label: "제외", className: "bg-[#eeeeea] text-muted" },
};

const TABLE_BOX = "overflow-x-auto rounded-[18px] border-2 border-ink bg-white shadow-pop";
const TH = "px-2 py-3 font-medium";

/** 확신 신호·보류 신호 적중률 카드 두 장 */
export function RateCards({ confident, lean }: { confident: HitRate; lean: HitRate }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <RateCard title={`확신 ${formatProb(CONFIDENCE_THRESHOLD)} 이상 신호`} desc="화면 결론으로 보여 준 추가매수·비중축소 의견" rate={confident} />
      <RateCard title="판단 보류였던 신호" desc="확신이 모자랐지만 모델이 기운 방향으로 채점" rate={lean} />
    </div>
  );
}

function RateCard({ title, desc, rate }: { title: string; desc: string; rate: HitRate }) {
  const r = hitRate(rate);
  const few = rate.scored < BACKTEST_MIN_SAMPLE;
  return (
    <Card>
      <p className="text-xs font-medium text-muted">{title}</p>
      {r === null ? (
        <p className="mt-1 font-display text-[26px] leading-tight text-muted">채점 전</p>
      ) : (
        <p className="mt-1 font-display text-[30px] leading-tight tabular-nums">
          적중률 {formatProb(r)}
          <span className="ml-2 font-sans text-sm font-normal text-muted">
            {rate.hits}/{rate.scored}번
          </span>
        </p>
      )}
      {r !== null && (
        <div className="relative mt-3 h-3 rounded-full border-2 border-ink bg-[#eeeeea]">
          <div className={`h-full rounded-full ${r >= 0.5 ? "bg-emerald-500" : "bg-rose-400"}`} style={{ width: `${Math.round(r * 100)}%` }} />
          <div className="absolute -top-1.5 left-1/2 h-[18px] w-[3px] bg-ink" title="무작위 50%" />
        </div>
      )}
      <p className="mt-2 text-xs leading-relaxed text-ink/70">
        {desc}.{" "}
        {r === null
          ? `${BACKTEST_HORIZON}거래일이 지난 신호가 아직 없어요.`
          : `동전 던지기(50%)보다 ${r > 0.5 ? "잘" : r < 0.5 ? "못" : "똑같이"} 맞혔어요.${few ? " 아직 표본이 적어 믿기 어려워요." : ""}`}
      </p>
    </Card>
  );
}

export function BacktestNote({ extra }: { extra?: string }) {
  return (
    <p className="text-xs leading-relaxed text-muted">
      신호 날짜 종가에서 {BACKTEST_HORIZON}거래일 뒤 종가까지 수익률로 채점해요. 추가매수는 올랐으면, 비중축소는 내렸으면 적중이에요.
      관망은 방향이 없어 채점하지 않고, 기간 중 액면분할 등으로 가격 기준이 바뀌면 제외해요. 과거 적중률이 앞으로의 결과를 보장하지 않아요.
      {extra && ` ${extra}`}
    </p>
  );
}

/* ---------- 종목 페이지 ---------- */

export function StockBacktest({ result }: { result: BacktestResult }) {
  const rows = result.rows.slice(0, VISIBLE);
  return (
    <div className="space-y-5">
      <RateCards confident={result.confident} lean={result.lean} />
      <div className={TABLE_BOX}>
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-muted md:p-6">아직 이 종목의 참고 의견 기록이 없어요.</p>
        ) : (
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b-2 border-ink text-left text-xs text-muted">
                <th className={`${TH} pl-4 md:pl-5`}>신호 날짜</th>
                <th className={TH}>신호</th>
                <th className={`${TH} text-right`}>확신도</th>
                <th className={`${TH} text-right`}>{BACKTEST_HORIZON}일 뒤 수익률</th>
                <th className={`${TH} pr-4 text-right md:pr-5`}>결과</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <SignalRow key={r.date} r={r} />
              ))}
            </tbody>
          </table>
        )}
      </div>
      <BacktestNote
        extra={result.rows.length > VISIBLE ? `최근 ${VISIBLE}개만 보여 주고, 적중률은 전체 ${result.rows.length}개 기록으로 계산했어요.` : undefined}
      />
    </div>
  );
}

function SignalRow({ r }: { r: BacktestRow }) {
  const o = OUTCOME[r.outcome];
  const note =
    r.outcome === "pending"
      ? `${r.daysLeft}거래일 남음`
      : r.outcome === "flat"
        ? "관망은 방향 없음"
        : r.outcome === "excluded"
          ? "가격 기준 변경"
          : null;
  return (
    <tr className="border-b border-dashed border-line last:border-0">
      <td className="whitespace-nowrap py-3 pl-4 pr-2 tabular-nums md:pl-5">{formatDateKo(r.date)}</td>
      <td className="px-2 py-3">
        <SignalChip signal={r.signal} lean={r.answer ? { answer: r.answer, prob: r.prob } : null} />
      </td>
      <td className="px-2 py-3 text-right tabular-nums">{formatProb(r.confidence)}</td>
      <td className="px-2 py-3 text-right">
        {r.ret === null ? (
          <span className="text-muted">-</span>
        ) : (
          <>
            <Change value={r.ret} />
            {r.outcome === "pending" && <span className="block text-[11px] text-muted">지금까지</span>}
          </>
        )}
      </td>
      <td className="py-3 pl-2 pr-4 text-right md:pr-5">
        <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${o.className}`}>{o.label}</span>
        {note && <span className="mt-0.5 block text-[11px] text-muted">{note}</span>}
      </td>
    </tr>
  );
}

/* ---------- 전체 종목 ---------- */

function RateCell({ rate }: { rate: HitRate }) {
  const r = hitRate(rate);
  if (r === null) return <span className="text-muted">-</span>;
  return (
    <span className={`tabular-nums ${r > 0.5 ? "text-emerald-700" : r < 0.5 ? "text-rose-700" : ""}`}>
      {formatProb(r)} <span className="text-[11px] text-muted">({rate.hits}/{rate.scored})</span>
    </span>
  );
}

export function StockRateTable({ overview }: { overview: BacktestOverview }) {
  // 채점된 게 많은 종목부터, 같으면 기록이 많은 순
  const scored = (s: BacktestOverview["stocks"][number]) => s.result.confident.scored + s.result.lean.scored;
  const stocks = [...overview.stocks].sort((a, b) => scored(b) - scored(a) || b.result.rows.length - a.result.rows.length);
  return (
    <div className={TABLE_BOX}>
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b-2 border-ink text-left text-xs text-muted">
            <th className={`${TH} pl-4 md:pl-5`}>종목</th>
            <th className={`${TH} text-right`}>신호 기록</th>
            <th className={`${TH} text-right`}>확신 신호 적중률</th>
            <th className={`${TH} text-right`}>보류 신호 적중률</th>
            <th className={`${TH} pr-4 text-right md:pr-5`}>채점 대기</th>
          </tr>
        </thead>
        <tbody>
          {stocks.map((s) => (
            <tr key={s.code} className="border-b border-dashed border-line last:border-0">
              <td className="py-3 pl-4 pr-2 md:pl-5">
                <Link href={`/stocks/${s.code}`} className="font-medium hover:text-news">
                  {s.name}
                </Link>
                <span className="ml-1.5 text-[11px] text-muted tabular-nums">{s.kind === "etf" ? "ETF" : s.code}</span>
              </td>
              <td className="px-2 py-3 text-right tabular-nums">{s.result.rows.length}개</td>
              <td className="px-2 py-3 text-right">
                <RateCell rate={s.result.confident} />
              </td>
              <td className="px-2 py-3 text-right">
                <RateCell rate={s.result.lean} />
              </td>
              <td className="py-3 pl-2 pr-4 text-right tabular-nums md:pr-5">{s.result.pending}개</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
