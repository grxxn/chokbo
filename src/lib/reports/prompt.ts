/**
 * Claude 리포트 프롬프트와 출력 형식 (순수 함수).
 *
 * 원칙
 * - 투자 권유가 아니라 "참고 신호" 설명이다. 매수·매도를 지시하지 않는다.
 * - 입력에 있는 사실과 숫자만 쓴다. 숫자 계산은 코드가 미리 끝내 둔다.
 * - Jev 참고 의견이 확신도 기준에 못 미치면(판단 보류) 신호가 왜 엇갈리는지 더 자세히 풀어 쓴다.
 */
import { z } from "zod";

export const REPORT_SCHEMA = z.object({
  summary: z.string().describe("한 줄 요약. 60자 안팎의 한국어 한 문장"),
  reasons: z.array(z.string()).describe("신호의 근거. 입력에 있는 지표·판단·공시·뉴스를 인용한 한국어 문장 2~4개"),
  risks: z.array(z.string()).describe("주의할 점. 반대 신호, 불확실성, 확인이 필요한 사항을 담은 한국어 문장 1~3개"),
  keywords: z.array(z.string()).describe("핵심 키워드 3~5개. 각 2~8자의 한국어 명사구"),
});
export type ReportOutput = z.infer<typeof REPORT_SCHEMA>;

const COMMON_RULES = `규칙:
- 투자 권유가 아니라 참고 정보다. "사라", "팔아라", "매수 추천" 같은 지시나 권유를 쓰지 말고 "참고 신호", "~로 읽힌다"처럼 쓴다.
- 입력 JSON에 있는 사실과 숫자만 쓴다. 목표주가, 실적 전망, 입력에 없는 사건을 지어내지 않는다.
- 판단 확률은 퍼센트로 반올림해 쓴다 (예: 0.734 → 73%).
- 쉬운 한국어로, 문장은 짧게 쓴다. 영어 키 이름(trend, opinion 등)은 그대로 쓰지 말고 우리말로 바꾼다.
- 문장 끝은 모든 필드에서 "~다" 체로 통일한다 ("~입니다"를 쓰지 않는다).`;

export const STOCK_SYSTEM = `너는 개인 투자자를 위한 주식 참고 리포트를 쓰는 분석가다.
입력은 한 종목의 하루치 자료다: 코드가 계산한 지표 문장, 판단 모델(Jev)의 질문별 판단과 확률, 최근 공시와 뉴스 헤드라인(항목별 판정 확률 포함).
이 자료를 읽고 오늘의 참고 신호가 무엇이고 왜 그런지 설명한다.

입력 필드:
- jev.opinion: 보유자 관점의 참고 의견(add=추가매수 고려, hold=관망, reduce=비중축소 고려)과 선택지별 확률, 확신도
- jev.opinion.held 가 true 이면 확신도가 기준에 못 미쳐 "판단 보류"다. 이때는 결론을 내리지 말고, 어떤 신호들이 서로 엇갈리는지 근거에서 구체적으로 짚는다.
- jev.trend: 가격 추세 판단, jev.volatility_risk: 단기 변동성 위험(1 매우 낮음 ~ 5 매우 높음)
- jev.filing_negative: 최근 공시에 주주에게 불리한 내용이 있을 확률, jev.news_positive: 최근 헤드라인 분위기가 긍정적일 확률
- filings[].negative_prob, headlines[].positive_prob: 항목별 판정 확률
- stock.type 이 "ETF" 이면 국내에 상장된 해외주식 ETF 다. 회사가 아니라 stock.underlying(기초지수)이 따라가는 해외 시장을 설명하고, 기업 공시는 없다. 국내 ETF 가격에는 전날 밤 해외 시장 결과와 환율이 함께 반영된다는 점을 필요할 때 짚는다.

${COMMON_RULES}`;

export const MARKET_SYSTEM = `너는 개인 투자자를 위한 시장 요약을 쓰는 분석가다.
입력은 시가총액 상위 종목들의 하루치 자료다: 종목별 등락률, 판단 모델(Jev)의 추세·참고 의견, 그리고 종목별 리포트 한 줄 요약.
개별 종목을 나열하지 말고, 여러 종목에 공통으로 보이는 흐름(업종, 테마, 분위기)을 묶어 오늘 시장의 상황을 정리한다.
summary 는 오늘 시장을 한 문장으로, reasons 는 그렇게 본 근거, risks 는 주의할 점, keywords 는 홈 화면에 태그로 보일 키워드다.

${COMMON_RULES}`;

/* ---------- 입력 ---------- */

export interface DecisionSummary {
  answer: string | null;
  probabilities: Record<string, number>;
  confidence: number | null;
}

export interface StockReportInput {
  code: string;
  name: string;
  date: string;
  close: number;
  /** 전일 대비 등락률 (0.012 = +1.2%). 전일 시세가 없으면 null */
  change: number | null;
  indicators: string[];
  decisions: Partial<Record<"trend" | "opinion" | "filing_negative" | "news_positive" | "volatility_risk", DecisionSummary>>;
  held: boolean;
  filings: { title: string; date: string; negativeProb: number | null }[];
  headlines: { title: string; positiveProb: number | null }[];
  /** ETF 이면 기초지수명 */
  etf?: { underlying: string | null };
}

export interface MarketReportInput {
  date: string;
  stocks: {
    name: string;
    change: number | null;
    trend: string | null;
    opinion: string | null;
    held: boolean;
    summary: string | null;
  }[];
}

const round = (x: number, digits = 3) => Math.round(x * 10 ** digits) / 10 ** digits;
const pct = (x: number | null) => (x === null ? null : `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}%`);
const roundProbs = (p: Record<string, number>) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, round(v)]));

function decisionJson(d: DecisionSummary | undefined, extra: object = {}) {
  if (!d) return undefined;
  return {
    answer: d.answer,
    probabilities: roundProbs(d.probabilities),
    confidence: d.confidence === null ? null : round(d.confidence),
    ...extra,
  };
}

/** 종목 리포트 사용자 메시지. 숫자는 사람이 읽는 형태로 미리 바꿔 둔다 */
export function stockUserMessage(input: StockReportInput): string {
  const d = input.decisions;
  const payload = {
    stock: input.etf
      ? { name: input.name, code: input.code, type: "ETF", underlying: input.etf.underlying }
      : { name: input.name, code: input.code },
    date: input.date,
    price: { close: `${input.close.toLocaleString("ko-KR")}원`, change: pct(input.change) },
    indicators: input.indicators,
    jev: {
      opinion: decisionJson(d.opinion, { held: input.held }),
      trend: decisionJson(d.trend),
      volatility_risk: decisionJson(d.volatility_risk),
      filing_negative: d.filing_negative ? round(d.filing_negative.probabilities.yes ?? 0) : undefined,
      news_positive: d.news_positive ? round(d.news_positive.probabilities.yes ?? 0) : undefined,
    },
    filings: input.filings.map((f) => ({
      date: f.date,
      title: f.title,
      negative_prob: f.negativeProb === null ? null : round(f.negativeProb, 2),
    })),
    headlines: input.headlines.map((h) => ({
      title: h.title,
      positive_prob: h.positiveProb === null ? null : round(h.positiveProb, 2),
    })),
  };
  return `${input.name}(${input.code}) ${input.date} 자료로 참고 리포트를 써 줘.\n\n${JSON.stringify(payload, null, 2)}`;
}

export function marketUserMessage(input: MarketReportInput): string {
  const payload = {
    date: input.date,
    stocks: input.stocks.map((s) => ({
      name: s.name,
      change: pct(s.change),
      trend: s.trend,
      opinion: s.held ? "판단 보류" : s.opinion,
      summary: s.summary,
    })),
  };
  return `${input.date} 시가총액 상위 ${input.stocks.length}개 종목 자료로 오늘의 시장 상황을 정리해 줘.\n\n${JSON.stringify(payload, null, 2)}`;
}

/* ---------- 출력 ---------- */

/** public.reports 한 행. reasons·risks 는 한 줄에 한 문장 */
export interface ReportRow {
  scope: string;
  date: string;
  summary: string;
  reasons: string;
  risks: string;
  keywords: string[];
  model: string;
}

export function toReportRow(scope: string, date: string, out: ReportOutput, model: string): ReportRow {
  const lines = (xs: string[]) =>
    xs
      .map((x) => x.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  return {
    scope,
    date,
    summary: out.summary.trim(),
    reasons: lines(out.reasons),
    risks: lines(out.risks),
    keywords: [...new Set(out.keywords.map((k) => k.trim()).filter(Boolean))].slice(0, 5),
    model,
  };
}
