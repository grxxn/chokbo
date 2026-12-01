import { computeIndicators, type DailyBar, type Indicators } from "./compute";
import { toJevSentences, type Locale } from "./sentences";

export * from "./compute";
export * from "./sentences";

/** public.indicators 테이블 한 행 */
export interface IndicatorRow {
  code: string;
  date: string;
  ma20: number | null;
  ma60: number | null;
  rsi14: number | null;
  vol_ratio: number | null;
  from_52w_high: number | null;
  jev_input_text: string[];
}

export function toIndicatorRow(code: string, ind: Indicators, locale: Locale = "ko"): IndicatorRow {
  return {
    code,
    date: ind.date,
    ma20: ind.ma20,
    ma60: ind.ma60,
    rsi14: ind.rsi14,
    vol_ratio: ind.volRatio,
    from_52w_high: ind.from52wHigh,
    jev_input_text: toJevSentences(ind, locale),
  };
}

/** 일봉 → indicators 행 (기준일 = 마지막 일봉) */
export function buildIndicatorRow(code: string, bars: readonly DailyBar[], locale: Locale = "ko"): IndicatorRow {
  return toIndicatorRow(code, computeIndicators(bars), locale);
}
