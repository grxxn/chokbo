import { describe, expect, it } from "vitest";
import type { Indicators } from "./compute";
import { euroRo, rsiZone, toJevSentences } from "./sentences";
import { toIndicatorRow } from "./index";

const base: Indicators = {
  date: "2026-11-30",
  close: 100,
  ma20: null,
  ma60: null,
  rsi14: null,
  volRatio: null,
  from52wHigh: null,
  maCross: null,
};

// PLAN.md §3 의 예시 문장
const planExample: Indicators = {
  ...base,
  close: 105,
  ma20: 100,
  ma60: 98,
  rsi14: 71.2,
  volRatio: 3.24,
  from52wHigh: -0.081,
  maCross: { type: "golden", daysAgo: 0 },
};

describe("toJevSentences (ko)", () => {
  it("produces the PLAN.md example sentences", () => {
    expect(toJevSentences(planExample)).toEqual([
      "20일 이동평균선이 60일선을 위로 돌파했다",
      "종가가 20일 이동평균선 위에 있다",
      "RSI(14)는 71로 과매수 구간이다",
      "거래량이 20일 평균의 3.2배다",
      "주가는 52주 고점 대비 -8% 위치다",
    ]);
  });

  it("describes older crosses and dead crosses", () => {
    expect(toJevSentences({ ...base, maCross: { type: "dead", daysAgo: 3 } })).toEqual([
      "3거래일 전 20일 이동평균선이 60일선을 아래로 돌파했다",
    ]);
  });

  it("falls back to relative MA position without a cross", () => {
    expect(toJevSentences({ ...base, close: 90, ma20: 95, ma60: 100 })).toEqual([
      "20일 이동평균선이 60일선 아래에 있다",
      "종가가 20일 이동평균선 아래에 있다",
    ]);
  });

  it("handles RSI zones and particles", () => {
    expect(toJevSentences({ ...base, rsi14: 29.6 })).toEqual(["RSI(14)는 30으로 과매도 구간이다"]);
    expect(toJevSentences({ ...base, rsi14: 45 })).toEqual(["RSI(14)는 45로 중립 구간이다"]);
  });

  it("handles 52-week high edge cases", () => {
    expect(toJevSentences({ ...base, from52wHigh: 0 })).toEqual(["주가가 52주 최고가다"]);
    expect(toJevSentences({ ...base, from52wHigh: -0.004 })).toEqual(["주가가 52주 고점 근처다"]);
  });

  it("returns no sentences when nothing is known", () => {
    expect(toJevSentences(base)).toEqual([]);
  });

  it("never uses negation", () => {
    const all = [
      ...toJevSentences(planExample),
      ...toJevSentences({ ...base, close: 90, ma20: 95, ma60: 100, rsi14: 50, from52wHigh: 0 }),
    ];
    for (const s of all) expect(s).not.toMatch(/아니|않|없/);
  });
});

describe("toJevSentences (en)", () => {
  it("produces short positive English sentences", () => {
    const out = toJevSentences(planExample, "en");
    expect(out).toEqual([
      "The 20-day moving average crossed above the 60-day moving average today.",
      "The closing price is above the 20-day moving average.",
      "RSI(14) is 71, in the overbought zone.",
      "Volume is 3.2 times its 20-day average.",
      "The price is 8% below its 52-week high.",
    ]);
    for (const s of out) expect(s).not.toMatch(/\bnot\b|n't/);
  });
  it("pluralizes trading days", () => {
    expect(toJevSentences({ ...base, maCross: { type: "dead", daysAgo: 1 } }, "en")).toEqual([
      "The 20-day moving average crossed below the 60-day moving average 1 trading day ago.",
    ]);
  });
});

describe("helpers", () => {
  it("rsiZone uses 70/30 inclusive boundaries", () => {
    expect(rsiZone(70)).toBe("overbought");
    expect(rsiZone(69.9)).toBe("neutral");
    expect(rsiZone(30)).toBe("oversold");
  });
  it("euroRo picks the Korean particle by the last digit's reading", () => {
    expect([71, 30, 33, 36, 45, 100, 0, 8].map(euroRo)).toEqual(["로", "으로", "으로", "으로", "로", "으로", "으로", "로"]);
  });
  it("toIndicatorRow maps to DB column names", () => {
    expect(toIndicatorRow("005930", planExample)).toMatchObject({
      code: "005930",
      date: "2026-11-30",
      vol_ratio: 3.24,
      from_52w_high: -0.081,
      jev_input_text: expect.arrayContaining(["거래량이 20일 평균의 3.2배다"]),
    });
  });
});
