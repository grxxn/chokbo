import { describe, expect, it } from "vitest";
import type { DailyBar } from "@/lib/indicators/compute";
import { hitRate, runBacktest, type BacktestSignal } from "./index";

/** 2026-01-01 부터 하루씩, 종가 목록으로 일봉을 만든다 */
function barsOf(closes: number[]): DailyBar[] {
  return closes.map((close, i) => {
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return { date: d, open: close, high: close, low: close, close, volume: 1 };
  });
}
const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const sig = (i: number, answer: string, confidence: number): BacktestSignal => ({
  date: day(i),
  answer,
  confidence,
  probabilities: { [answer]: confidence },
});

/** 매일 1%씩 오르는 30일 */
const rising = barsOf(Array.from({ length: 30 }, (_, i) => 100 * 1.01 ** i));

describe("runBacktest", () => {
  it("scores add as a hit and reduce as a miss when the price rose over the horizon", () => {
    const r = runBacktest([sig(0, "add", 0.9), sig(1, "reduce", 0.85)], rising, 20);
    expect(r.rows.map((x) => x.outcome)).toEqual(["miss", "hit"]); // 최신순
    expect(r.rows[1].exitDate).toBe(day(20));
    expect(r.rows[1].ret).toBeCloseTo(1.01 ** 20 - 1);
    expect(r.confident).toEqual({ hits: 1, scored: 2 });
    expect(hitRate(r.confident)).toBe(0.5);
  });

  it("scores held signals by the direction they leaned, separately from confident ones", () => {
    const r = runBacktest([sig(0, "add", 0.5), sig(2, "reduce", 0.4)], rising, 20);
    expect(r.rows.map((x) => [x.signal, x.outcome])).toEqual([
      ["held", "miss"],
      ["held", "hit"],
    ]);
    expect(r.lean).toEqual({ hits: 1, scored: 2 });
    expect(r.confident).toEqual({ hits: 0, scored: 0 });
    expect(hitRate(r.confident)).toBeNull();
  });

  it("does not score hold, which has no direction", () => {
    const r = runBacktest([sig(0, "hold", 0.9), sig(1, "hold", 0.3)], rising, 20);
    expect(r.rows.map((x) => x.outcome)).toEqual(["flat", "flat"]);
    expect(r.rows[0].ret).not.toBeNull();
    expect(r.confident.scored + r.lean.scored).toBe(0);
  });

  it("waits until the horizon has passed and reports the days left", () => {
    const r = runBacktest([sig(25, "add", 0.9)], rising, 20);
    expect(r.rows[0]).toMatchObject({ outcome: "pending", daysLeft: 16, exitDate: null });
    expect(r.rows[0].ret).toBeCloseTo(1.01 ** 4 - 1); // 지금까지 수익률
    expect(r.pending).toBe(1);
    expect(r.confident.scored).toBe(0);
  });

  it("excludes signals whose window crosses a price break such as a stock split", () => {
    const closes = Array.from({ length: 30 }, (_, i) => (i < 10 ? 50000 : 10000)); // 5:1 분할
    const r = runBacktest([sig(0, "reduce", 0.9), sig(9, "reduce", 0.9), sig(10, "reduce", 0.9)], barsOf(closes), 5);
    expect(r.rows.map((x) => [x.date, x.outcome])).toEqual([
      [day(10), "miss"], // 분할 뒤라 가격 그대로 → 0% 는 적중 아님
      [day(9), "excluded"],
      [day(0), "miss"],
    ]);
  });

  it("excludes signals with no price on the signal date", () => {
    const r = runBacktest([{ date: "2025-12-31", answer: "add", confidence: 0.9, probabilities: {} }], rising, 20);
    expect(r.rows[0].outcome).toBe("excluded");
  });
});
