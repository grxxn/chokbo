/**
 * 판단 엔진 추상화. 지금은 Jev(TypeSafe System One)만 있지만,
 * 다른 판단 모델이나 Claude Haiku 로 바꿀 때 이 인터페이스만 맞추면 된다.
 */

export type QuestionType = "choice" | "noul" | "score";

/** 종목 하나에 대한 판단 입력. 숫자 계산은 코드가 끝내고 문장만 넘긴다 */
export interface DecisionInput {
  code: string;
  name: string;
  date: string; // 지표 기준일 YYYY-MM-DD
  indicators: string[]; // 지표 문장 (indicators.jev_input_text)
  filings: { id: string; title: string }[]; // 최근 공시 (id = rcept_no)
  headlines: { id: string; title: string }[]; // 최근 뉴스 (id = news.id)
  /** ETF 이면 기초지수명 (없으면 null). 주식이면 생략 */
  etf?: { underlying: string | null };
}

/** public.jev_decisions 한 행 */
export interface DecisionRow {
  code: string;
  date: string;
  question_key: string;
  question_type: QuestionType;
  engine: string;
  answer: string | null;
  probabilities: Record<string, number>;
  confidence: number | null;
  raw_response: unknown;
  latency_ms: number;
}

export interface DecisionResult {
  rows: DecisionRow[];
  /** 공시별 악재 확률 (rcept_no → p) */
  filingNegative: Map<string, number>;
  /** 뉴스별 긍정 확률 (news.id → p) */
  headlinePositive: Map<string, number>;
}

export interface DecisionEngine {
  readonly name: string;
  decide(input: DecisionInput): Promise<DecisionResult>;
}
