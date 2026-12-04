import { describe, expect, it } from "vitest";
import {
  argmax,
  changeOf,
  formatChange,
  formatPrice,
  formatProb,
  josa,
  leanOf,
  movingAverageSeries,
  readFilings,
  readNews,
  readRsi,
  readTrend,
  readVolatility,
  readVolume,
  signalOf,
  vsAverage,
} from "./format";

const bar = (date: string, close: number) => ({ date, open: close, high: close, low: close, close, volume: 1 });

describe("signalOf", () => {
  it("holds judgement below the confidence threshold", () => {
    expect(signalOf({ answer: "reduce", confidence: 0.5 })).toBe("held");
    expect(signalOf({ answer: "add", confidence: null })).toBe("held");
  });
  it("uses the opinion when confident enough", () => {
    expect(signalOf({ answer: "add", confidence: 0.8 })).toBe("add");
    expect(signalOf({ answer: "reduce", confidence: 0.95 })).toBe("reduce");
  });
  it("reports missing or unknown opinions as none", () => {
    expect(signalOf(undefined)).toBe("none");
    expect(signalOf({ answer: "other", confidence: 0.99 })).toBe("none");
  });
});

describe("formatting", () => {
  it("formats prices, changes and probabilities", () => {
    expect(formatPrice(191700)).toBe("191,700원");
    expect(formatChange(0.07035)).toBe("+7.0%");
    expect(formatChange(-0.0123)).toBe("-1.2%");
    expect(formatChange(-0.0001)).toBe("0.0%");
    expect(formatChange(null)).toBe("-");
    expect(formatProb(0.734)).toBe("73%");
    expect(formatProb(null)).toBe("-");
  });
  it("computes the day change from closes newest first", () => {
    expect(changeOf([110, 100])).toBeCloseTo(0.1);
    expect(changeOf([110])).toBeNull();
    expect(changeOf([110, 0])).toBeNull();
  });
  it("picks the most likely answer", () => {
    expect(argmax({ add: 0.1, hold: 0.3, reduce: 0.6 })).toBe("reduce");
    expect(argmax({})).toBeNull();
  });
});

describe("movingAverageSeries", () => {
  it("starts once there are enough bars", () => {
    const bars = [bar("2026-01-01", 10), bar("2026-01-02", 20), bar("2026-01-05", 30), bar("2026-01-06", 41)];
    expect(movingAverageSeries(bars, 3)).toEqual([
      { time: "2026-01-05", value: 20 },
      { time: "2026-01-06", value: 30 },
    ]);
    expect(movingAverageSeries(bars, 5)).toEqual([]);
  });
});

describe("plain readings", () => {
  it("reads news and filings probabilities in plain words", () => {
    expect(readNews(0.47)?.label).toBe("엇갈림");
    expect(readNews(0.8)?.tone).toBe("good");
    expect(readNews(0.2)?.label).toBe("부정적");
    expect(readFilings(0.08)?.label).toBe("특이사항 없음");
    expect(readFilings(0.7)?.tone).toBe("warn");
    expect(readNews(null)).toBeNull();
  });
  it("reads trend, volatility, RSI and volume", () => {
    expect(readTrend("down", 1)?.label).toBe("하락");
    expect(readTrend("other", 1)).toBeNull();
    expect(readVolatility("4")?.tone).toBe("warn");
    expect(readRsi(75)?.label).toBe("과열");
    expect(readRsi(46)?.label).toBe("보통");
    expect(readVolume(1.4)?.label).toBe("평소 수준");
    expect(readVolume(2)?.label).toBe("평소보다 많음");
  });
  it("shows which way the model leaned even when held", () => {
    expect(leanOf({ answer: "reduce", probabilities: { reduce: 0.67 } })).toEqual({ answer: "reduce", label: "비중축소 고려", prob: 0.67 });
    expect(leanOf(null)).toBeNull();
  });
  it("measures distance from a moving average", () => {
    expect(vsAverage(110, 100)).toBeCloseTo(0.1);
    expect(vsAverage(110, null)).toBeNull();
  });
});

describe("josa", () => {
  it("picks the particle by the final consonant", () => {
    expect(josa("금리", "이", "가")).toBe("금리가");
    expect(josa("환율", "이", "가")).toBe("환율이");
    expect(josa("금리", "은", "는")).toBe("금리는");
    expect(josa("환율", "은", "는")).toBe("환율은");
    expect(josa("GDP", "은", "는")).toBe("GDP는");
  });
});
