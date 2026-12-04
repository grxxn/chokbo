/**
 * 화면 표시용 순수 함수: 라벨, 숫자 포맷, 차트 이동평균.
 */
import { isHeld } from "@/lib/decisions/questions";
import { sma, type DailyBar } from "@/lib/indicators/compute";

export type SignalKey = "add" | "hold" | "reduce" | "held" | "none";

export const SIGNAL_LABEL: Record<SignalKey, string> = {
  add: "추가매수 고려",
  hold: "관망",
  reduce: "비중축소 고려",
  held: "판단 보류",
  none: "판단 없음",
};

export const OPINION_LABEL: Record<string, string> = {
  add: "추가매수 고려",
  hold: "관망",
  reduce: "비중축소 고려",
};

export const TREND_LABEL: Record<string, string> = {
  up: "상승",
  down: "하락",
  sideways: "횡보",
};

/** 변동성 위험 점수 레벨 "1".."5" */
export const VOLATILITY_LABEL: Record<string, string> = {
  "1": "매우 낮음",
  "2": "낮음",
  "3": "보통",
  "4": "높음",
  "5": "매우 높음",
};

/** 참고 의견(opinion) 판단으로 종합 신호를 정한다. 확신도가 기준 미만이면 판단 보류 */
export function signalOf(opinion: { answer: string | null; confidence: number | null } | null | undefined): SignalKey {
  if (!opinion) return "none";
  if (isHeld(opinion.confidence)) return "held";
  const a = opinion.answer;
  return a === "add" || a === "hold" || a === "reduce" ? a : "none";
}

export const formatPrice = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 0.0703 → "+7.0%" */
export function formatChange(x: number | null): string {
  if (x === null) return "-";
  const s = (x * 100).toFixed(1);
  return `${x > 0 ? "+" : ""}${s === "-0.0" ? "0.0" : s}%`;
}

/** 확률 0.734 → "73%" */
export const formatProb = (p: number | null | undefined) => (p === null || p === undefined ? "-" : `${Math.round(p * 100)}%`);

/** 전일 대비 등락률. 종가는 최신순 */
export function changeOf(closesDesc: readonly number[]): number | null {
  return closesDesc.length >= 2 && closesDesc[1] > 0 ? closesDesc[0] / closesDesc[1] - 1 : null;
}

/** 날짜 오름차순 일봉에 대한 이동평균 시계열. 데이터가 모자란 날은 빠진다 */
export function movingAverageSeries(bars: readonly DailyBar[], period: number): { time: string; value: number }[] {
  const closes = bars.map((b) => b.close);
  const out: { time: string; value: number }[] = [];
  for (let i = period - 1; i < bars.length; i++) {
    const v = sma(closes, period, i);
    if (v !== null) out.push({ time: bars[i].date, value: Math.round(v) });
  }
  return out;
}

/** 키 → 확률 맵에서 가장 큰 항목 */
export function argmax(p: Record<string, number>): string | null {
  let best: string | null = null;
  for (const [k, v] of Object.entries(p)) if (best === null || v > p[best]) best = k;
  return best;
}

/* ---------- 쉬운 말 해석 ---------- */

export type Tone = "good" | "bad" | "neutral" | "warn";

export interface Reading {
  /** 한두 단어 결론 (예: "하락", "긍정적") */
  label: string;
  tone: Tone;
  /** 한 문장 풀이 */
  note: string;
}

/** 판단 보류여도 모델이 어느 쪽으로 기울었는지 */
export function leanOf(opinion: { answer: string | null; probabilities: Record<string, number> } | null | undefined) {
  if (!opinion?.answer) return null;
  const label = OPINION_LABEL[opinion.answer];
  if (!label) return null;
  return { answer: opinion.answer, label, prob: opinion.probabilities[opinion.answer] ?? null };
}

export function readTrend(answer: string | null | undefined, prob: number | null | undefined): Reading | null {
  if (!answer || !TREND_LABEL[answer]) return null;
  const tone: Tone = answer === "up" ? "good" : answer === "down" ? "bad" : "neutral";
  const note =
    answer === "up" ? "이동평균선 위에서 오르는 흐름이다" : answer === "down" ? "이동평균선 아래에서 내리는 흐름이다" : "뚜렷한 방향 없이 오가는 흐름이다";
  return { label: TREND_LABEL[answer], tone, note: `${note} (확률 ${formatProb(prob)})` };
}

export function readVolatility(level: string | null | undefined): Reading | null {
  if (!level || !VOLATILITY_LABEL[level]) return null;
  const n = Number(level);
  return {
    label: VOLATILITY_LABEL[level],
    tone: n >= 4 ? "warn" : n <= 2 ? "good" : "neutral",
    note: n >= 4 ? "단기간에 크게 오르내릴 수 있다" : n <= 2 ? "가격 움직임이 비교적 차분하다" : "보통 수준의 가격 변동이다",
  };
}

/** 뉴스 헤드라인 전체가 긍정적일 확률 */
export function readNews(positiveProb: number | null | undefined): Reading | null {
  if (positiveProb === null || positiveProb === undefined) return null;
  if (positiveProb >= 0.6) return { label: "긍정적", tone: "good", note: `좋은 소식이 많다 (긍정 ${formatProb(positiveProb)})` };
  if (positiveProb <= 0.4) return { label: "부정적", tone: "bad", note: `걱정스러운 소식이 많다 (긍정 ${formatProb(positiveProb)})` };
  return { label: "엇갈림", tone: "neutral", note: `좋은 소식과 나쁜 소식이 섞여 있다 (긍정 ${formatProb(positiveProb)})` };
}

/** 최근 공시에 주주에게 불리한 내용이 있을 확률 */
export function readFilings(negativeProb: number | null | undefined): Reading | null {
  if (negativeProb === null || negativeProb === undefined) return null;
  if (negativeProb >= 0.5) return { label: "주의 필요", tone: "warn", note: `불리한 공시가 있을 수 있다 (${formatProb(negativeProb)})` };
  return { label: "특이사항 없음", tone: "good", note: `눈에 띄는 악재 공시는 없다 (불리 ${formatProb(negativeProb)})` };
}

export function readRsi(rsi: number | null): Reading | null {
  if (rsi === null) return null;
  const v = Math.round(rsi);
  if (rsi >= 70) return { label: "과열", tone: "warn", note: `RSI ${v}. 단기간에 많이 올랐다` };
  if (rsi <= 30) return { label: "침체", tone: "warn", note: `RSI ${v}. 단기간에 많이 내렸다` };
  return { label: "보통", tone: "neutral", note: `RSI ${v}. 과열도 침체도 아니다` };
}

export function readVolume(ratio: number | null): Reading | null {
  if (ratio === null) return null;
  const x = `${ratio.toFixed(1)}배`;
  if (ratio >= 1.5) return { label: "평소보다 많음", tone: "warn", note: `20일 평균의 ${x}. 관심이 몰렸다` };
  if (ratio <= 0.7) return { label: "평소보다 적음", tone: "neutral", note: `20일 평균의 ${x}. 거래가 한산하다` };
  return { label: "평소 수준", tone: "neutral", note: `20일 평균의 ${x}` };
}

/** 종가가 이동평균선보다 몇 % 위·아래인지 */
export function vsAverage(close: number, ma: number | null): number | null {
  return ma && ma > 0 ? close / ma - 1 : null;
}

/** "2026-11-30" → "2026년 11월 30일" */
export function formatDateKo(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

/** 앞말 받침에 맞는 조사. josa("금리", "이", "가") → "금리가", josa("환율", "은", "는") → "환율은" */
export function josa(word: string, withFinal: string, withoutFinal: string): string {
  const last = word.charCodeAt(word.length - 1);
  const hangul = last >= 0xac00 && last <= 0xd7a3;
  const hasFinal = hangul && (last - 0xac00) % 28 !== 0;
  return word + (hasFinal ? withFinal : withoutFinal);
}
