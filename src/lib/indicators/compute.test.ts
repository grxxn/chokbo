import { describe, expect, it } from "vitest";
import {
  computeIndicators,
  detectMaCross,
  fromHigh,
  rsi,
  sma,
  volumeRatio,
  type DailyBar,
} from "./compute";

function makeBars(closes: number[], opts: { volume?: (i: number) => number; high?: (i: number) => number } = {}): DailyBar[] {
  const start = Date.UTC(2025, 0, 1);
  return closes.map((close, i) => ({
    date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
    open: close,
    high: opts.high ? opts.high(i) : close,
    low: close,
    close,
    volume: opts.volume ? opts.volume(i) : 1000,
  }));
}

const repeat = (value: number, n: number) => Array.from({ length: n }, () => value);

describe("sma", () => {
  it("averages the last period values", () => {
    expect(sma([1, 2, 3, 4, 5], 3)).toBe(4);
  });
  it("supports an explicit end index", () => {
    expect(sma([1, 2, 3, 4, 5], 3, 2)).toBe(2);
  });
  it("returns null when data is short", () => {
    expect(sma([1, 2], 3)).toBeNull();
    expect(sma([1, 2, 3], 3, 1)).toBeNull();
  });
});

describe("rsi (Wilder)", () => {
  // StockCharts RSI 예시 데이터. 기대값은 손으로 계산한 값이다
  // (StockCharts 표는 중간값을 반올림해서 70.53 / 66.32 로 조금 다르다).
  const closes = [
    44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28,
  ];
  // 상승폭 합 3.34, 하락폭 합 1.40
  const g0 = 3.34 / 14;
  const l0 = 1.4 / 14;
  const toRsi = (g: number, l: number) => 100 - 100 / (1 + g / l);

  it("uses simple averages for the first value", () => {
    expect(rsi(closes)).toBeCloseTo(toRsi(g0, l0), 6); // ≈ 70.46
  });
  it("applies Wilder smoothing afterwards", () => {
    // 다음 종가 46.00 → 하락 0.28
    const g1 = (g0 * 13) / 14;
    const l1 = (l0 * 13 + 0.28) / 14;
    expect(rsi([...closes, 46.0])).toBeCloseTo(toRsi(g1, l1), 6); // ≈ 66.25
    // 다음 종가 46.03 → 상승 0.03
    const g2 = (g1 * 13 + 0.03) / 14;
    const l2 = (l1 * 13) / 14;
    expect(rsi([...closes, 46.0, 46.03])).toBeCloseTo(toRsi(g2, l2), 6);
  });
  it("returns 100 when prices only rise", () => {
    expect(rsi(Array.from({ length: 20 }, (_, i) => 100 + i))).toBe(100);
  });
  it("returns 0 when prices only fall", () => {
    expect(rsi(Array.from({ length: 20 }, (_, i) => 100 - i))).toBe(0);
  });
  it("returns 50 when prices never change", () => {
    expect(rsi(repeat(100, 20))).toBe(50);
  });
  it("returns null with fewer than period + 1 closes", () => {
    expect(rsi(repeat(100, 14))).toBeNull();
  });
});

describe("volumeRatio", () => {
  it("divides today's volume by the previous 20-day average", () => {
    expect(volumeRatio([...repeat(100, 20), 320])).toBeCloseTo(3.2);
  });
  it("excludes today from the average", () => {
    expect(volumeRatio([...repeat(999, 5), ...repeat(100, 20), 200])).toBeCloseTo(2);
  });
  it("returns null when data is short or average is zero", () => {
    expect(volumeRatio(repeat(100, 20))).toBeNull();
    expect(volumeRatio([...repeat(0, 20), 100])).toBeNull();
  });
});

describe("fromHigh", () => {
  it("measures the close against the 252-day high", () => {
    const bars = makeBars(repeat(92, 252), { high: (i) => (i === 100 ? 100 : 92) });
    expect(fromHigh(bars)).toBeCloseTo(-0.08);
  });
  it("ignores highs older than the window", () => {
    const bars = makeBars(repeat(92, 260), { high: (i) => (i === 0 ? 500 : i === 200 ? 100 : 92) });
    expect(fromHigh(bars)).toBeCloseTo(-0.08);
  });
  it("returns null for less than a year of data", () => {
    expect(fromHigh(makeBars(repeat(100, 251)))).toBeNull();
  });
});

describe("detectMaCross", () => {
  const flat = repeat(100, 80);

  it("finds a golden cross on the latest day", () => {
    expect(detectMaCross([...flat, 200])).toEqual({ type: "golden", daysAgo: 0 });
  });
  it("finds a dead cross on the latest day", () => {
    expect(detectMaCross([...flat, 50])).toEqual({ type: "dead", daysAgo: 0 });
  });
  it("reports how many trading days ago the cross happened", () => {
    expect(detectMaCross([...flat, 200, 200, 200])).toEqual({ type: "golden", daysAgo: 2 });
  });
  it("ignores crosses older than the lookback", () => {
    expect(detectMaCross([...flat, ...repeat(200, 6)])).toBeNull();
  });
  it("returns null without a cross or without enough data", () => {
    expect(detectMaCross(flat)).toBeNull();
    expect(detectMaCross(repeat(100, 60))).toBeNull();
  });
});

describe("computeIndicators", () => {
  it("fills every indicator with a year of data", () => {
    const closes = Array.from({ length: 260 }, (_, i) => 100 + Math.sin(i / 5) * 10);
    const ind = computeIndicators(makeBars(closes));
    expect(ind.date).toBe("2025-09-17");
    expect(ind.ma20).not.toBeNull();
    expect(ind.ma60).not.toBeNull();
    expect(ind.rsi14).not.toBeNull();
    expect(ind.volRatio).toBeCloseTo(1);
    expect(ind.from52wHigh).not.toBeNull();
  });
  it("leaves long-window indicators null for short histories", () => {
    const ind = computeIndicators(makeBars(repeat(100, 30)));
    expect(ind.ma20).toBe(100);
    expect(ind.ma60).toBeNull();
    expect(ind.from52wHigh).toBeNull();
    expect(ind.maCross).toBeNull();
  });
  it("ignores history before a price break such as a stock split", () => {
    // 1년치 1,000원 → 5:1 분할 → 200원
    const closes = [...repeat(1000, 250), ...repeat(200, 30)];
    const ind = computeIndicators(makeBars(closes));
    expect(ind.ma20).toBe(200);
    expect(ind.ma60).toBeNull(); // 분할 후 30일뿐
    expect(ind.from52wHigh).toBeNull(); // 분할 전 고점과 비교하지 않음
  });
  it("keeps history when moves stay within the ±30% limit", () => {
    const closes = [...repeat(1000, 250), 700, ...repeat(700, 9)];
    expect(computeIndicators(makeBars(closes)).from52wHigh).toBeCloseTo(-0.3);
  });
  it("rejects empty or unsorted input", () => {
    expect(() => computeIndicators([])).toThrow();
    const bars = makeBars([1, 2, 3]);
    expect(() => computeIndicators([bars[1], bars[0], bars[2]])).toThrow(/sorted/);
    expect(() => computeIndicators([bars[0], bars[0]])).toThrow(/sorted/);
  });
});
