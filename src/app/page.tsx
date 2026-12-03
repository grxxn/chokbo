import Link from "next/link";
import { Suspense } from "react";
import { getHomeData, type HomeData, type StockOverview } from "@/lib/data/queries";
import { formatChange, formatDateKo, formatPrice } from "@/lib/view/format";
import { StockSearch } from "./_components/StockSearch";
import { StockTable } from "./_components/StockTable";
import { Card, Change, Keyword, PointList, SectionTitle } from "./_components/ui";

export default function HomePage() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-sm text-muted">불러오는 중…</p>}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const data = await getHomeData();
  if (!data.date) {
    return <p className="py-20 text-center text-sm text-muted">아직 수집된 데이터가 없어요. 배치를 먼저 실행해 주세요.</p>;
  }
  const stocks = data.stocks.filter((s) => s.kind === "stock");
  const etfs = data.stocks.filter((s) => s.kind === "etf");
  const byChange = stocks.filter((s) => s.change !== null).sort((a, b) => b.change! - a.change!);
  const gainers = byChange.filter((s) => s.change! > 0).slice(0, 3);
  const losers = byChange.filter((s) => s.change! < 0).reverse().slice(0, 3);

  return (
    <div className="space-y-8">
      <MarketHero date={data.date} report={data.market} stocks={stocks} />

      <StockSearch stocks={data.stocks.map((s) => ({ code: s.code, name: s.name }))} />

      <section>
        <SectionTitle title="오늘 눈에 띈 종목" desc="전일 대비 가장 많이 움직인 종목이에요. 누르면 종목 리포트로 이동해요." />
        <div className="grid gap-4 md:grid-cols-2">
          <MoverList title="많이 오른 종목" stocks={gainers} empty="오른 종목이 없어요." />
          <MoverList title="내린 종목" stocks={losers} empty="내린 종목이 없어요." />
        </div>
      </section>

      {data.market && (
        <section>
          <SectionTitle title="왜 이렇게 봤나요?" desc="Claude가 30개 종목의 움직임과 판단 결과를 읽고 정리했어요." />
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <h3 className="mb-3 text-sm font-bold text-accent">이렇게 본 근거</h3>
              <PointList items={data.market.reasons} kind="reason" />
            </Card>
            <Card>
              <h3 className="mb-3 text-sm font-bold text-held">주의할 점</h3>
              <PointList items={data.market.risks} kind="risk" />
            </Card>
          </div>
        </section>
      )}

      <section>
        <SectionTitle title="국내 주식" desc={`시가총액 상위 ${stocks.length}개 종목의 오늘 참고 신호예요.`} />
        <Card>
          <StockTable stocks={stocks} />
        </Card>
      </section>

      {etfs.length > 0 && (
        <section>
          <SectionTitle
            title="해외주식 ETF"
            desc={`국내에 상장된 해외주식 ETF를 따라가는 지수마다 하나씩, 순자산이 큰 순서로 ${etfs.length}개 골랐어요. 전날 밤 해외 시장과 환율이 반영된 가격이에요.`}
            aside={data.etfDate ? `${formatDateKo(data.etfDate)} 종가 기준` : undefined}
          />
          <Card>
            <StockTable stocks={etfs} />
          </Card>
        </section>
      )}
      <SignalGuide />
    </div>
  );
}

/* ---------- 오늘의 시장 한 줄 ---------- */

function MarketHero({ date, report, stocks }: { date: string; report: HomeData["market"]; stocks: StockOverview[] }) {
  const changes = stocks.map((s) => s.change).filter((x): x is number => x !== null);
  const up = changes.filter((x) => x >= 0.0005).length;
  const down = changes.filter((x) => x <= -0.0005).length;
  const flat = changes.length - up - down;
  const avg = changes.length ? changes.reduce((a, b) => a + b, 0) / changes.length : null;

  return (
    <section className="overflow-hidden rounded-3xl bg-[#14213d] text-white">
      <div className="grid gap-8 p-6 md:p-9 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <p className="text-sm text-white/60">{formatDateKo(date)} 장 마감 기준 · 오늘의 시장</p>
          <h1 className="mt-3 text-2xl font-bold leading-snug tracking-tight md:text-[28px]">
            {report?.summary ?? "오늘의 시장 리포트가 아직 없어요."}
          </h1>
          {report && report.keywords.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {report.keywords.map((k) => (
                <Keyword key={k} dark>
                  {k}
                </Keyword>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-2xl bg-white/8 p-5">
          <p className="text-xs text-white/60">상위 {stocks.length}개 종목 평균</p>
          <p className={`mt-1 text-4xl font-bold tabular-nums ${avg === null ? "" : avg > 0 ? "text-[#ff8a8a]" : avg < 0 ? "text-[#8fb0ff]" : ""}`}>
            {formatChange(avg)}
          </p>
          <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-white/15">
            <div className="bg-[#ff6b6b]" style={{ width: `${(up / Math.max(changes.length, 1)) * 100}%` }} />
            <div className="bg-white/30" style={{ width: `${(flat / Math.max(changes.length, 1)) * 100}%` }} />
            <div className="bg-[#6f95ff]" style={{ width: `${(down / Math.max(changes.length, 1)) * 100}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-sm tabular-nums">
            <span className="text-[#ff8a8a]">상승 {up}</span>
            {flat > 0 && <span className="text-white/60">보합 {flat}</span>}
            <span className="text-[#8fb0ff]">하락 {down}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function MoverList({ title, stocks, empty }: { title: string; stocks: StockOverview[]; empty: string }) {
  return (
    <Card className="p-0 md:p-0">
      <h3 className="px-5 pt-5 text-sm font-bold md:px-6">{title}</h3>
      {stocks.length === 0 ? (
        <p className="px-5 pb-5 pt-3 text-sm text-muted md:px-6">{empty}</p>
      ) : (
        <ul className="mt-2 pb-2">
          {stocks.map((s) => (
            <li key={s.code}>
              <Link href={`/stocks/${s.code}`} className="flex items-start gap-4 px-5 py-3 hover:bg-page/70 md:px-6">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold">{s.name}</span>
                    <span className="text-xs text-muted tabular-nums">{s.close === null ? "" : formatPrice(s.close)}</span>
                  </div>
                  {s.summary && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{s.summary}</p>}
                </div>
                <Change value={s.change} className="shrink-0 text-lg font-bold" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function SignalGuide() {
  return (
    <details className="mt-3 text-sm text-muted">
      <summary className="cursor-pointer select-none">참고 신호는 어떻게 읽나요?</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
        <li>판단 모델(Jev)이 지표·공시·뉴스를 보고 &quot;이미 가진 사람이라면&quot; 어떻게 할지 고른 참고 의견이에요.</li>
        <li>모델의 확신도가 80%를 넘을 때만 추가매수 고려 / 관망 / 비중축소 고려로 보여 줘요.</li>
        <li>그보다 낮으면 &quot;판단 보류&quot;로 표시하고, 모델이 어느 쪽으로 기울었는지만 작게 알려 드려요.</li>
        <li>매수·매도 권유가 아니에요. 시세는 하루 늦게 반영돼요.</li>
      </ul>
    </details>
  );
}
