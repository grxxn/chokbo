/**
 * 백테스트 (순수 함수): 과거 참고 의견(opinion)이 20거래일 뒤 실제 가격과 맞았는지 채점한다.
 *
 * - 신호일 종가에서 20거래일 뒤 종가까지의 수익률로 본다.
 * - "추가매수 고려(add)"는 올랐으면, "비중축소 고려(reduce)"는 내렸으면 적중.
 * - "관망(hold)"은 방향이 없어 채점하지 않는다 (무작위 50% 와 비교할 수 없다).
 * - 확신이 기준에 못 미친 "판단 보류"도 모델이 기운 방향으로 따로 채점한다.
 *   기준을 넘은 신호가 보류보다 잘 맞는지 비교하면 확신 기준값이 적절한지 볼 수 있다.
 * - 공공데이터 시세는 수정주가가 아니라서, 기간 중 액면분할 등으로 가격 기준이 바뀌면 제외한다.
 */
import { PRICE_LIMIT, type DailyBar } from "@/lib/indicators/compute";
import { signalOf, type SignalKey } from "@/lib/view/format";

/** 채점까지 기다리는 거래일 수 */
export const BACKTEST_HORIZON = 20;
/** 이보다 적게 채점됐으면 적중률을 믿기 어렵다고 알린다 */
export const BACKTEST_MIN_SAMPLE = 10;

export interface BacktestSignal {
  date: string;
  answer: string | null;
  confidence: number | null;
  probabilities: Record<string, number>;
}

export type Outcome = "hit" | "miss" | "pending" | "flat" | "excluded";

export interface BacktestRow {
  date: string;
  signal: SignalKey;
  /** 모델이 고른 답 (보류여도 기운 쪽) */
  answer: string | null;
  /** 고른 답의 확률 */
  prob: number | null;
  confidence: number | null;
  /** 신호일부터 지금(또는 채점일)까지 수익률 */
  ret: number | null;
  /** 채점에 쓴 날짜 (20거래일 뒤). 채점 전이면 null */
  exitDate: string | null;
  /** 채점까지 남은 거래일. 채점 끝났으면 0 */
  daysLeft: number;
  outcome: Outcome;
}

export interface HitRate {
  hits: number;
  scored: number;
}

export interface BacktestResult {
  /** 최신순 */
  rows: BacktestRow[];
  /** 확신이 기준을 넘은 신호 (화면의 결론과 같은 것) */
  confident: HitRate;
  /** 판단 보류였지만 기운 방향으로 채점한 것 */
  lean: HitRate;
  pending: number;
}

const DIRECTION: Record<string, 1 | -1> = { add: 1, reduce: -1 };

/** 하루 등락이 가격제한폭을 넘으면 가격 기준이 바뀐 것으로 본다 (sinceLastPriceBreak 와 같은 기준) */
function hasPriceBreak(bars: readonly DailyBar[], from: number, to: number, limit = PRICE_LIMIT): boolean {
  const lo = 1 - limit - 0.005;
  const hi = 1 + limit + 0.005;
  for (let i = from + 1; i <= to; i++) {
    const prev = bars[i - 1].close;
    if (prev <= 0) return true;
    const r = bars[i].close / prev;
    if (r < lo || r > hi) return true;
  }
  return false;
}

/**
 * @param signals 참고 의견 기록 (순서 무관)
 * @param bars 날짜 오름차순 일봉. 가장 이른 신호일부터 최신까지 있어야 한다
 */
export function runBacktest(
  signals: readonly BacktestSignal[],
  bars: readonly DailyBar[],
  horizon = BACKTEST_HORIZON,
): BacktestResult {
  const indexOf = new Map(bars.map((b, i) => [b.date, i]));
  const last = bars.length - 1;
  const confident: HitRate = { hits: 0, scored: 0 };
  const lean: HitRate = { hits: 0, scored: 0 };
  let pending = 0;

  const rows = [...signals]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .map((s): BacktestRow => {
      const signal = signalOf(s);
      const base = {
        date: s.date,
        signal,
        answer: s.answer,
        prob: s.answer ? (s.probabilities[s.answer] ?? null) : null,
        confidence: s.confidence,
      };
      const i = indexOf.get(s.date);
      if (i === undefined || bars[i].close <= 0) {
        return { ...base, ret: null, exitDate: null, daysLeft: 0, outcome: "excluded" };
      }

      const exitIdx = i + horizon;
      const done = exitIdx <= last;
      const end = done ? exitIdx : last;
      const ret = end > i ? bars[end].close / bars[i].close - 1 : null;
      if (hasPriceBreak(bars, i, end)) {
        return { ...base, ret: null, exitDate: null, daysLeft: 0, outcome: "excluded" };
      }
      if (!done) {
        pending++;
        return { ...base, ret, exitDate: null, daysLeft: exitIdx - last, outcome: "pending" };
      }

      const dir = s.answer ? DIRECTION[s.answer] : undefined;
      const exit = { ret, exitDate: bars[exitIdx].date, daysLeft: 0 };
      if (dir === undefined || signal === "none") return { ...base, ...exit, outcome: "flat" };

      const hit = ret !== null && ret * dir > 0;
      const bucket = signal === "held" ? lean : confident;
      bucket.scored++;
      if (hit) bucket.hits++;
      return { ...base, ...exit, outcome: hit ? "hit" : "miss" };
    });

  return { rows, confident, lean, pending };
}

/** 적중률. 채점한 게 없으면 null */
export const hitRate = (h: HitRate) => (h.scored === 0 ? null : h.hits / h.scored);
