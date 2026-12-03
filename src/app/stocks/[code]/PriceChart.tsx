"use client";

import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  LineSeries,
  createChart,
  type IChartApi,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import type { DailyBar } from "@/lib/indicators/compute";
import { movingAverageSeries } from "@/lib/view/format";

const RISE = "#d63b3b";
const FALL = "#2f5fd0";
const PERIODS = [
  { label: "1M", bars: 21 },
  { label: "3M", bars: 63 },
  { label: "6M", bars: 126 },
  { label: "1Y", bars: 252 },
] as const;

export function PriceChart({ bars }: { bars: DailyBar[] }) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["label"]>("3M");

  useEffect(() => {
    if (!el.current) return;
    const c = createChart(el.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "#ffffff" }, textColor: "#6b7280", fontFamily: "inherit", panes: { separatorColor: "#e5e7eb" } },
      grid: { vertLines: { color: "#f1f1f1" }, horzLines: { color: "#f1f1f1" } },
      rightPriceScale: { borderColor: "#e5e7eb" },
      timeScale: { borderColor: "#e5e7eb" },
      // 휠은 페이지 스크롤에 양보한다. 기간은 탭으로, 세부 이동은 드래그로
      handleScroll: { mouseWheel: false },
      handleScale: { mouseWheel: false },
      localization: { locale: "ko-KR", priceFormatter: (p: number) => Math.round(p).toLocaleString("ko-KR") },
    });
    const candles = c.addSeries(CandlestickSeries, {
      upColor: RISE,
      downColor: FALL,
      borderUpColor: RISE,
      borderDownColor: FALL,
      wickUpColor: RISE,
      wickDownColor: FALL,
    });
    candles.setData(bars.map((b) => ({ time: b.date, open: b.open, high: b.high, low: b.low, close: b.close })));
    const line = { lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false } as const;
    c.addSeries(LineSeries, { ...line, color: "#f59e0b" }).setData(movingAverageSeries(bars, 20));
    c.addSeries(LineSeries, { ...line, color: "#10b981" }).setData(movingAverageSeries(bars, 60));
    const volume = c.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceLineVisible: false }, 1);
    volume.setData(
      bars.map((b, i) => ({
        time: b.date,
        value: b.volume,
        color: i > 0 && b.close < bars[i - 1].close ? "#2f5fd055" : "#d63b3b55",
      })),
    );
    c.panes()[1]?.setStretchFactor(0.25);
    chart.current = c;
    return () => {
      chart.current = null;
      c.remove();
    };
  }, [bars]);

  useEffect(() => {
    const n = PERIODS.find((p) => p.label === period)!.bars;
    chart.current?.timeScale().setVisibleLogicalRange({ from: Math.max(0, bars.length - n) - 0.5, to: bars.length - 0.5 });
  }, [period, bars]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex gap-3 text-xs text-muted">
          <span>
            <i className="mr-1 inline-block h-0.5 w-3 bg-[#f59e0b] align-middle" />
            20일선
          </span>
          <span>
            <i className="mr-1 inline-block h-0.5 w-3 bg-[#10b981] align-middle" />
            60일선
          </span>
        </div>
        <div className="flex rounded-lg border border-line p-0.5" role="tablist" aria-label="차트 기간">
          {PERIODS.map((p) => (
            <button
              key={p.label}
              role="tab"
              aria-selected={period === p.label}
              onClick={() => setPeriod(p.label)}
              className={`rounded-md px-2.5 py-1 text-xs ${period === p.label ? "bg-accent text-white" : "text-muted hover:text-ink"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div ref={el} className="h-[380px] w-full" />
    </div>
  );
}
