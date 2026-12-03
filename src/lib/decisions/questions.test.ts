import { describe, expect, it } from "vitest";
import { buildRequest, isHeld, noulConfidence, parseResponse, type SystemOneResponse } from "./questions";
import type { DecisionInput } from "./types";

const input: DecisionInput = {
  code: "005930",
  name: "삼성전자",
  date: "2026-11-30",
  indicators: ["종가가 20일 이동평균선 위에 있다", "RSI(14)는 55로 중립 구간이다"],
  filings: [{ id: "20261127000123", title: "주요사항보고서(유상증자결정)" }],
  headlines: [{ id: "42", title: "삼성전자 신고가" }],
};

describe("buildRequest", () => {
  it("names state fields and adds per-item questions", () => {
    const req = buildRequest(input);
    expect(req.state).toEqual({
      stock: "삼성전자",
      indicators: input.indicators,
      filings: { "20261127000123": "주요사항보고서(유상증자결정)" },
      headlines: { "42": "삼성전자 신고가" },
    });
    expect(Object.keys(req.questions).sort()).toEqual(
      [
        "filing_20261127000123",
        "filing_negative",
        "headline_42",
        "news_positive",
        "opinion",
        "trend",
        "volatility_risk",
      ].sort(),
    );
    expect(req.questions.volatility_risk).toMatchObject({ type: "score" });
    expect((req.questions.volatility_risk as { criteria: string[] }).criteria).toHaveLength(5);
  });

  it("describes an ETF by the index it tracks and judges news for that market", () => {
    const req = buildRequest({ ...input, name: "TIGER 미국S&P500", filings: [], etf: { underlying: "S&P 500" } });
    expect(req.state.stock).toBe("TIGER 미국S&P500 (ETF, tracks S&P 500)");
    expect(req.questions.news_positive).toMatchObject({ instructions: expect.stringContaining("the market this ETF tracks") });
    expect(req.questions.headline_42).toMatchObject({ instructions: expect.stringContaining("the market this ETF tracks") });
    expect(buildRequest({ ...input, etf: { underlying: null } }).state.stock).toBe("삼성전자 (ETF)");
  });

  it("skips filing and news questions when there is nothing to judge", () => {
    const req = buildRequest({ ...input, filings: [], headlines: [] });
    expect(Object.keys(req.questions).sort()).toEqual(["opinion", "trend", "volatility_risk"]);
    expect(req.state).not.toHaveProperty("filings");
    expect(req.state).not.toHaveProperty("headlines");
  });

  it("keeps questions as short positive statements without negation", () => {
    for (const q of Object.values(buildRequest(input).questions)) {
      expect(q.instructions).not.toMatch(/\b(not|no|never|without)\b/i);
    }
  });
});

describe("parseResponse", () => {
  const response: SystemOneResponse = {
    model: "jev-1.14.0",
    usage: { input_tokens: 300, output_tokens: 20 },
    answers: {
      trend: { type: "choice", choice: "up", confidence: 0.85, probabilities: { up: 0.9, sideways: 0.08, down: 0.02 } },
      opinion: { type: "choice", choice: "hold", confidence: 0.4, probabilities: { add: 0.3, hold: 0.6, reduce: 0.1 } },
      filing_negative: { type: "noul", noul: 0.9 },
      news_positive: { type: "noul", noul: 0.25 },
      volatility_risk: {
        type: "score",
        score: 2.1,
        confidence: 0.6,
        legend: { "0": "a", "1": "b", "2": "c", "3": "d", "4": "e" },
        probabilities: { "0": 0.05, "1": 0.15, "2": 0.5, "3": 0.2, "4": 0.1 },
      },
      filing_20261127000123: { type: "noul", noul: 0.93 },
      headline_42: { type: "noul", noul: 0.8 },
    },
  };

  it("turns answers into decision rows", () => {
    const req = buildRequest(input);
    const { rows, filingNegative, headlinePositive } = parseResponse(input, req, response, 210);
    const byKey = Object.fromEntries(rows.map((r) => [r.question_key, r]));

    expect(rows).toHaveLength(5);
    expect(byKey.trend).toMatchObject({ question_type: "choice", answer: "up", confidence: 0.85, engine: "jev-1.14.0", latency_ms: 210 });
    expect(byKey.filing_negative.probabilities).toEqual({ yes: 0.9, no: 1 - 0.9 });
    expect(byKey.filing_negative.confidence).toBeCloseTo(0.8);
    expect(byKey.filing_negative.answer).toBeNull();
    // Score 레벨은 1~5 로, answer 는 가장 확률이 높은 레벨
    expect(byKey.volatility_risk).toMatchObject({ answer: "3", confidence: 0.6 });
    expect(byKey.volatility_risk.probabilities).toEqual({ "1": 0.05, "2": 0.15, "3": 0.5, "4": 0.2, "5": 0.1 });
    expect(byKey.trend.raw_response).toMatchObject({ model: "jev-1.14.0", answer: response.answers.trend });

    expect(filingNegative.get("20261127000123")).toBe(0.93);
    expect(headlinePositive.get("42")).toBe(0.8);
  });

  it("fails loudly when an asked question has no answer", () => {
    const req = buildRequest(input);
    const broken = { ...response, answers: { ...response.answers, opinion: undefined } } as unknown as SystemOneResponse;
    expect(() => parseResponse(input, req, broken, 1)).toThrow(/opinion/);
  });
});

describe("confidence helpers", () => {
  it("measures noul confidence as distance from 0.5", () => {
    expect(noulConfidence(0.5)).toBe(0);
    expect(noulConfidence(0.95)).toBeCloseTo(0.9);
    expect(noulConfidence(0.05)).toBeCloseTo(0.9);
  });
  it("holds the opinion below the threshold", () => {
    expect(isHeld(0.79)).toBe(true);
    expect(isHeld(0.8)).toBe(false);
    expect(isHeld(null)).toBe(true);
  });
});
