/**
 * 지표 계산 (순수 함수).
 * 입력은 날짜 오름차순 일봉 배열이고, 마지막 원소가 기준일이다.
 * 데이터가 모자라면 해당 지표는 null 이다.
 */

export interface DailyBar {
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type MaCross = "golden" | "dead";

export interface Indicators {
  date: string;
  close: number;
  ma20: number | null;
  ma60: number | null;
  rsi14: number | null;
  /** 기준일 거래량 ÷ 직전 20거래일 평균 거래량 (기준일 제외) */
  volRatio: number | null;
  /** 기준일 종가 ÷ 최근 52주(252거래일, 기준일 포함) 최고가 − 1. 예: -0.08 = -8% */
  from52wHigh: number | null;
  /** 최근 CROSS_LOOKBACK 거래일 안에 20일선이 60일선을 돌파한 경우 */
  maCross: { type: MaCross; daysAgo: number } | null;
}

export const MA_SHORT = 20;
export const MA_LONG = 60;
export const RSI_PERIOD = 14;
export const VOL_PERIOD = 20;
export const WEEKS_52_TRADING_DAYS = 252;
/** 이 거래일 수 안에 일어난 교차만 "돌파"로 본다 (0 = 기준일 당일) */
export const CROSS_LOOKBACK = 5;

/** 배열 끝(endIndex 포함)에서 period 개의 단순 평균 */
export function sma(values: readonly number[], period: number, endIndex = values.length - 1): number | null {
  if (period <= 0 || endIndex < period - 1 || endIndex >= values.length) return null;
  let sum = 0;
  for (let i = endIndex - period + 1; i <= endIndex; i++) sum += values[i];
  return sum / period;
}

/**
 * Wilder 방식 RSI. 첫 평균은 단순 평균, 이후 (prev × (n−1) + 현재) / n 으로 평활.
 * 정확한 값을 위해 가능한 한 긴 이력을 넘기는 것이 좋다 (최소 period + 1 개).
 */
export function rsi(closes: readonly number[], period = RSI_PERIOD): number | null {
  if (closes.length < period + 1) return null;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(diff, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-diff, 0)) / period;
  }

  if (avgGain === 0 && avgLoss === 0) return 50; // 가격 변화 없음 → 중립
  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

export function volumeRatio(volumes: readonly number[], period = VOL_PERIOD): number | null {
  if (volumes.length < period + 1) return null;
  const avg = sma(volumes, period, volumes.length - 2);
  if (avg === null || avg === 0) return null;
  return volumes[volumes.length - 1] / avg;
}

export function fromHigh(bars: readonly DailyBar[], window = WEEKS_52_TRADING_DAYS): number | null {
  // 상장 1년 미만 종목은 52주 고점을 말할 수 없으므로 null
  if (bars.length < window) return null;
  let high = -Infinity;
  for (let i = bars.length - window; i < bars.length; i++) high = Math.max(high, bars[i].high);
  if (high <= 0) return null;
  return bars[bars.length - 1].close / high - 1;
}

/** 최근 lookback 거래일 안의 가장 최근 20/60일선 교차 */
export function detectMaCross(
  closes: readonly number[],
  lookback = CROSS_LOOKBACK,
): Indicators["maCross"] {
  const last = closes.length - 1;
  for (let daysAgo = 0; daysAgo < lookback; daysAgo++) {
    const i = last - daysAgo;
    const s = sma(closes, MA_SHORT, i);
    const l = sma(closes, MA_LONG, i);
    const ps = sma(closes, MA_SHORT, i - 1);
    const pl = sma(closes, MA_LONG, i - 1);
    if (s === null || l === null || ps === null || pl === null) return null;
    if (ps <= pl && s > l) return { type: "golden", daysAgo };
    if (ps >= pl && s < l) return { type: "dead", daysAgo };
  }
  return null;
}

/** KRX 일일 가격제한폭(±30%). 이를 넘는 전일 대비 변동은 정상 거래가 아니라 분할·병합·분할재상장 등이다 */
export const PRICE_LIMIT = 0.3;

/**
 * 공공데이터 시세는 수정주가가 아니다. 액면분할 등으로 가격 기준이 바뀐 날(가격제한폭 초과 변동)이 있으면
 * 그 이전 일봉은 섞어 계산하면 틀리므로, 마지막 단절 이후 일봉만 남긴다.
 */
export function sinceLastPriceBreak(bars: readonly DailyBar[], limit = PRICE_LIMIT): readonly DailyBar[] {
  // 반올림 여유 0.5%p
  const lo = 1 - limit - 0.005;
  const hi = 1 + limit + 0.005;
  for (let i = bars.length - 1; i >= 1; i--) {
    const prev = bars[i - 1].close;
    if (prev <= 0) continue;
    const r = bars[i].close / prev;
    if (r < lo || r > hi) return bars.slice(i);
  }
  return bars;
}

export function computeIndicators(input: readonly DailyBar[]): Indicators {
  if (input.length === 0) throw new Error("computeIndicators: bars is empty");
  for (let i = 1; i < input.length; i++) {
    if (input[i].date <= input[i - 1].date) {
      throw new Error(`computeIndicators: bars must be sorted ascending by date (at ${input[i].date})`);
    }
  }

  const bars = sinceLastPriceBreak(input);
  const closes = bars.map((b) => b.close);
  const volumes = bars.map((b) => b.volume);
  const latest = bars[bars.length - 1];

  return {
    date: latest.date,
    close: latest.close,
    ma20: sma(closes, MA_SHORT),
    ma60: sma(closes, MA_LONG),
    rsi14: rsi(closes),
    volRatio: volumeRatio(volumes),
    from52wHigh: fromHigh(bars),
    maCross: detectMaCross(closes),
  };
}
