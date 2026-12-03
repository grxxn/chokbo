import { describe, expect, it } from "vitest";
import {
  MARKET_SYSTEM,
  REPORT_SCHEMA,
  STOCK_SYSTEM,
  marketUserMessage,
  stockUserMessage,
  toReportRow,
  type StockReportInput,
} from "./prompt";

const input: StockReportInput = {
  code: "005930",
  name: "삼성전자",
  date: "2026-11-30",
  close: 191700,
  change: 0.07035,
  indicators: ["종가가 20일 이동평균선 아래에 있다"],
  decisions: {
    opinion: { answer: "reduce", probabilities: { add: 0.0123, hold: 0.3211, reduce: 0.6666 }, confidence: 0.4999 },
    filing_negative: { answer: null, probabilities: { yes: 0.0812, no: 0.9188 }, confidence: 0.84 },
  },
  held: true,
  filings: [{ title: "분기보고서 (2026.09)", date: "2026-11-16", negativeProb: 0.1234 }],
  headlines: [{ title: "삼성전자 신고가", positiveProb: null }],
};

const payloadOf = (msg: string) => JSON.parse(msg.slice(msg.indexOf("{")));

describe("stockUserMessage", () => {
  it("formats price and rounds probabilities before sending", () => {
    const p = payloadOf(stockUserMessage(input));
    expect(p.price).toEqual({ close: "191,700원", change: "+7.0%" });
    expect(p.jev.opinion).toEqual({
      answer: "reduce",
      probabilities: { add: 0.012, hold: 0.321, reduce: 0.667 },
      confidence: 0.5,
      held: true,
    });
    expect(p.jev.filing_negative).toBe(0.081);
    expect(p.jev).not.toHaveProperty("trend");
    expect(p.filings[0]).toEqual({ date: "2026-11-16", title: "분기보고서 (2026.09)", negative_prob: 0.12 });
    expect(p.headlines[0]).toEqual({ title: "삼성전자 신고가", positive_prob: null });
  });

  it("shows a missing previous close as null", () => {
    expect(payloadOf(stockUserMessage({ ...input, change: null })).price.change).toBeNull();
  });
});

describe("marketUserMessage", () => {
  it("replaces held opinions with 판단 보류", () => {
    const p = payloadOf(
      marketUserMessage({
        date: "2026-11-30",
        stocks: [
          { name: "A", change: -0.012, trend: "down", opinion: "reduce", held: true, summary: "요약" },
          { name: "B", change: 0.02, trend: "up", opinion: "add", held: false, summary: null },
        ],
      }),
    );
    expect(p.stocks.map((s: { opinion: string }) => s.opinion)).toEqual(["판단 보류", "add"]);
    expect(p.stocks[0].change).toBe("-1.2%");
  });
});

describe("system prompts", () => {
  it("forbid investment advice and invented facts", () => {
    for (const s of [STOCK_SYSTEM, MARKET_SYSTEM]) {
      expect(s).toContain("투자 권유가 아니라");
      expect(s).toContain("지어내지 않는다");
    }
    expect(STOCK_SYSTEM).toContain("held");
  });
});

describe("toReportRow", () => {
  it("joins reasons and risks one per line and cleans keywords", () => {
    const out = REPORT_SCHEMA.parse({
      summary: " 요약 ",
      reasons: ["근거 1", "  ", "근거\n2"],
      risks: ["위험"],
      keywords: ["반도체", " 반도체 ", "a", "b", "c", "d"],
    });
    expect(toReportRow("005930", "2026-11-30", out, "claude-opus-5-5")).toEqual({
      scope: "005930",
      date: "2026-11-30",
      summary: "요약",
      reasons: "근거 1\n근거 2",
      risks: "위험",
      keywords: ["반도체", "a", "b", "c", "d"],
      model: "claude-opus-5-5",
    });
  });
});

describe("ETF reports", () => {
  it("marks ETFs and their underlying index in the payload", () => {
    const p = payloadOf(stockUserMessage({ ...input, name: "TIGER 미국S&P500", code: "360750", etf: { underlying: "S&P 500" } }));
    expect(p.stock).toEqual({ name: "TIGER 미국S&P500", code: "360750", type: "ETF", underlying: "S&P 500" });
    expect(STOCK_SYSTEM).toContain("ETF");
  });
});
