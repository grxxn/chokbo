/**
 * Jev 질문 세트와 응답 해석 (순수 함수).
 *
 * 질문은 TypeSafe 문서의 "model jaggedness" 권고를 따른다.
 * - 짧은 긍정문, 영어 (state 의 지표·공시·뉴스는 한국어 그대로)
 * - 숫자 비교·날짜 계산은 코드가 끝내고, 질문은 state 의 어느 필드를 볼지 이름으로 짚는다
 * - 한 번의 요청에 종합 질문 5개 + 공시·뉴스 항목별 Noul 을 함께 보낸다 (fan-out)
 */
import type { DecisionInput, DecisionResult, DecisionRow, QuestionType } from "./types";

/** "판단 보류" 기준. 초기값이며 10단계 백테스트에서 검증셋으로 조정한다 */
export const CONFIDENCE_THRESHOLD = 0.8;

export const QUESTION_KEYS = ["trend", "opinion", "filing_negative", "news_positive", "volatility_risk"] as const;
export type QuestionKey = (typeof QUESTION_KEYS)[number];

export const TREND_OPTIONS = ["up", "sideways", "down"] as const;
export const OPINION_OPTIONS = ["add", "hold", "reduce"] as const;
/** Score 레벨 (낮음 → 높음). 저장할 때는 1~5 로 바꾼다 */
export const VOLATILITY_LEVELS = [
  "Very low short-term volatility risk",
  "Low short-term volatility risk",
  "Moderate short-term volatility risk",
  "High short-term volatility risk",
  "Very high short-term volatility risk",
] as const;

const BAD_FOR_SHAREHOLDERS =
  "bad news for shareholders, such as a rights offering, convertible bonds, a lawsuit, a non-standard audit opinion, a trading halt, or a large loss";

type Question =
  | { type: "noul"; instructions: string; criteria?: { true: string; false: string } }
  | { type: "choice"; instructions: string; criteria: Record<string, string> }
  | { type: "score"; instructions: string; criteria: string[] };

export interface SystemOneRequest {
  state: {
    stock: string;
    indicators: string[];
    filings?: Record<string, string>;
    headlines?: Record<string, string>;
  };
  questions: Record<string, Question>;
}

const filingKey = (id: string) => `filing_${id}`;
const headlineKey = (id: string) => `headline_${id}`;

export function buildRequest(input: DecisionInput): SystemOneRequest {
  // ETF 는 개별 회사가 아니라 따라가는 지수·시장이 뉴스의 주인공이다
  const stock = input.etf
    ? `${input.name} (ETF${input.etf.underlying ? `, tracks ${input.etf.underlying}` : ""})`
    : input.name;
  const subject = input.etf ? "the market this ETF tracks" : "the company";
  const state: SystemOneRequest["state"] = { stock, indicators: input.indicators };
  const questions: Record<string, Question> = {
    trend: {
      type: "choice",
      instructions: "Based on `indicators`, what is the current price trend of the stock?",
      criteria: {
        up: "The price is in an uptrend",
        sideways: "The price is moving sideways without a clear direction",
        down: "The price is in a downtrend",
      },
    },
    opinion: {
      type: "choice",
      instructions:
        "Based on `indicators`, `filings`, and `headlines`, which action do the signals support for someone who already holds the stock?",
      criteria: {
        add: "The signals are mostly favorable, so consider buying more",
        hold: "The signals are mixed or neutral, so wait and watch",
        reduce: "The signals are mostly unfavorable, so consider reducing the position",
      },
    },
    volatility_risk: {
      type: "score",
      instructions: "Based on `indicators`, how high is the short-term volatility risk of the stock?",
      criteria: [...VOLATILITY_LEVELS],
    },
  };

  if (input.filings.length > 0) {
    state.filings = Object.fromEntries(input.filings.map((f) => [f.id, f.title]));
    questions.filing_negative = {
      type: "noul",
      instructions: `\`filings\` includes ${BAD_FOR_SHAREHOLDERS}.`,
    };
    for (const f of input.filings) {
      questions[filingKey(f.id)] = {
        type: "noul",
        instructions: `The filing \`filings["${f.id}"]\` is ${BAD_FOR_SHAREHOLDERS}.`,
      };
    }
  }

  if (input.headlines.length > 0) {
    state.headlines = Object.fromEntries(input.headlines.map((h) => [h.id, h.title]));
    questions.news_positive = {
      type: "noul",
      instructions: `The overall tone of \`headlines\` is positive for ${subject}.`,
    };
    for (const h of input.headlines) {
      questions[headlineKey(h.id)] = {
        type: "noul",
        instructions: `The headline \`headlines["${h.id}"]\` is positive for ${subject}.`,
      };
    }
  }

  return { state, questions };
}

/* ---------- 응답 ---------- */

export type Answer =
  | { type: "noul"; noul: number }
  | { type: "choice"; choice: string; confidence: number; probabilities: Record<string, number> }
  | { type: "score"; score: number; confidence: number; legend: Record<string, string>; probabilities: Record<string, number> };

export interface SystemOneResponse {
  model: string;
  answers: Record<string, Answer>;
  usage: { input_tokens: number; output_tokens: number };
}

/** Noul 은 확신도를 주지 않으므로 문서가 제시한 |2p − 1| 을 쓴다 */
export function noulConfidence(p: number): number {
  return Math.abs(2 * p - 1);
}

function toRow(
  key: QuestionKey,
  a: Answer,
  base: Pick<DecisionRow, "code" | "date" | "engine" | "latency_ms">,
  raw: unknown,
): DecisionRow {
  const common = { ...base, question_key: key, raw_response: raw };
  switch (a.type) {
    case "choice":
      return {
        ...common,
        question_type: "choice",
        answer: a.choice,
        probabilities: a.probabilities,
        confidence: a.confidence,
      };
    case "noul":
      return {
        ...common,
        question_type: "noul",
        answer: null,
        probabilities: { yes: a.noul, no: 1 - a.noul },
        confidence: noulConfidence(a.noul),
      };
    case "score": {
      // 레벨 "0".."4" → "1".."5". answer 는 가장 확률이 높은 레벨
      const probabilities = Object.fromEntries(Object.entries(a.probabilities).map(([k, p]) => [String(Number(k) + 1), p]));
      const top = Object.entries(probabilities).sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
      return { ...common, question_type: "score", answer: top, probabilities, confidence: a.confidence };
    }
  }
}

const EXPECTED_TYPE: Record<QuestionKey, QuestionType> = {
  trend: "choice",
  opinion: "choice",
  filing_negative: "noul",
  news_positive: "noul",
  volatility_risk: "score",
};

export function parseResponse(
  input: DecisionInput,
  request: SystemOneRequest,
  response: SystemOneResponse,
  latencyMs: number,
): DecisionResult {
  const base = { code: input.code, date: input.date, engine: response.model, latency_ms: latencyMs };
  const rows: DecisionRow[] = [];
  for (const key of QUESTION_KEYS) {
    if (!(key in request.questions)) continue;
    const a = response.answers[key];
    if (!a || a.type !== EXPECTED_TYPE[key]) throw new Error(`Jev answer missing or mistyped: ${key}`);
    rows.push(
      toRow(key, a, base, {
        model: response.model,
        question: request.questions[key],
        answer: a,
        state: request.state,
      }),
    );
  }

  const noul = (k: string) => {
    const a = response.answers[k];
    return a?.type === "noul" ? a.noul : undefined;
  };
  const filingNegative = new Map<string, number>();
  for (const f of input.filings) {
    const p = noul(filingKey(f.id));
    if (p !== undefined) filingNegative.set(f.id, p);
  }
  const headlinePositive = new Map<string, number>();
  for (const h of input.headlines) {
    const p = noul(headlineKey(h.id));
    if (p !== undefined) headlinePositive.set(h.id, p);
  }
  return { rows, filingNegative, headlinePositive };
}

/** 참고 의견이 기준 확신도에 못 미치면 "판단 보류" */
export function isHeld(confidence: number | null, threshold = CONFIDENCE_THRESHOLD): boolean {
  return confidence === null || confidence < threshold;
}
