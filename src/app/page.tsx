import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getHomeData, type HomeData, type StockOverview } from "@/lib/data/queries";
import { formatChange, formatDateKo, formatPrice, formatProb, readNews } from "@/lib/view/format";
import type { SectorMood } from "@/lib/view/sector";
import { Choki } from "./_components/Choki";
import { StockSearch } from "./_components/StockSearch";
import { BriefingTabs } from "./_components/BriefingTabs";
import { Bubble, Card, Change, Keyword, NewsTag, NoteCard, SectionTitle, SignalChip, TONE_TEXT } from "./_components/ui";

export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}

function Loading() {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted">
      <Choki mood="calm" size={72} effects={false} />
      촉이가 소식을 정리하는 중이에요…
    </div>
  );
}

async function Home() {
  const data = await getHomeData();
  if (!data.date) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted">
        <Choki mood="unsure" size={72} />
        아직 전해 드릴 소식이 없어요. 배치를 먼저 실행해 주세요.
      </div>
    );
  }
  const stocks = data.stocks.filter((s) => s.kind === "stock");
  const etfs = data.stocks.filter((s) => s.kind === "etf");

  return (
    <div className="space-y-10">
      <NewsDesk date={data.date} report={data.market} stocks={stocks} />

      <StockSearch stocks={data.stocks.map((s) => ({ code: s.code, name: s.name }))} />

      <Headlines stocks={stocks} />

      {data.market && (
        <section>
          <SectionTitle title="촉이의 해설" desc={`Claude가 ${stocks.length}개 종목의 움직임과 판단 결과를 읽고 정리했어요.`} />
          <div className="grid gap-5 md:grid-cols-2">
            <NoteCard mood="calm" title="이렇게 봤어요" kind="reason" items={data.market.reasons} />
            <NoteCard mood="worried" title="이건 조심해요" kind="risk" items={data.market.risks} />
          </div>
        </section>
      )}

      {data.sectors.length > 0 && <SectorMoods sectors={data.sectors} />}

      <section>
        <SectionTitle title="종목 브리핑" desc="촉이가 종목마다 오늘의 참고 의견을 붙였어요." />
        <BriefingTabs
          tabs={[
            {
              key: "stock",
              label: "국내 주식",
              desc: `시가총액 상위 ${stocks.length}개 종목이에요.`,
              aside: `${formatDateKo(data.date)} 종가 기준`,
              stocks,
            },
            ...(etfs.length > 0
              ? [
                  {
                    key: "etf",
                    label: "해외주식 ETF",
                    desc: "국내에 상장된 해외주식 ETF, 따라가는 지수마다 하나씩이에요. 전날 밤 해외 시장과 환율이 반영된 가격이에요.",
                    aside: data.etfDate ? `${formatDateKo(data.etfDate)} 종가 기준` : undefined,
                    stocks: etfs,
                  },
                ]
              : []),
          ]}
        />
      </section>

      <SignalGuide />
    </div>
  );
}

/* ---------- 뉴스데스크: 촉이가 오늘의 시장을 전한다 ---------- */

function NewsDesk({ date, report, stocks }: { date: string; report: HomeData["market"]; stocks: StockOverview[] }) {
  const changes = stocks.map((s) => s.change).filter((x): x is number => x !== null);
  const up = changes.filter((x) => x >= 0.0005).length;
  const down = changes.filter((x) => x <= -0.0005).length;
  const avg = changes.length ? changes.reduce((a, b) => a + b, 0) / changes.length : null;
  const ticker = stocks
    .filter((s) => s.change !== null)
    .sort((a, b) => Math.abs(b.change!) - Math.abs(a.change!))
    .slice(0, 10);

  return (
    <section className="overflow-hidden rounded-[28px] border-2 border-ink bg-desk">
      <div className="flex flex-col items-center gap-6 px-5 pt-6 md:flex-row md:items-end md:gap-8 md:px-10 md:pt-9">
        <div className="flex shrink-0 flex-col items-center">
          <span className="mb-2 rounded-md bg-news px-3 py-1 font-display text-base text-white">촉보 LIVE</span>
          <Choki size={180} label="마이크를 들고 오늘 소식을 전하는 촉보 기자 촉이" className="md:h-[210px] md:w-[210px]" />
          <div className="-mt-6 h-6 w-[220px] rounded-t-lg bg-desk-soft md:w-[250px]" aria-hidden />
        </div>
        <Bubble className="mb-6 w-full min-w-0 md:mb-9 md:flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <NewsTag />
            {formatDateKo(date)} 장 마감 · 시가총액 상위 {stocks.length}종목
          </p>
          <h1 className="mt-3 font-display text-[26px] leading-snug md:text-[32px]">
            {report?.summary ?? "오늘의 시장 리포트가 아직 없어요."}
          </h1>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <Stat tone={avg !== null && avg < 0 ? "fall" : "rise"}>평균 {avg === null ? "-" : formatChange(avg)}</Stat>
            <Stat tone="rise">오른 종목 {up}</Stat>
            <Stat tone="fall">내린 종목 {down}</Stat>
            {report?.keywords.map((k) => <Keyword key={k}>{k}</Keyword>)}
          </div>
        </Bubble>
      </div>
      {ticker.length > 0 && (
        <div className="flex h-12 items-stretch border-t-2 border-ink bg-white">
          <span className="flex shrink-0 items-center bg-news px-4 font-display text-lg text-white">촉보</span>
          <div className="relative min-w-0 flex-1 overflow-hidden">
            <div className="ticker flex h-full w-max items-center">
              {[0, 1].map((copy) => (
                <ul key={copy} className="flex items-center gap-10 pl-6 pr-4 text-[15px]" aria-hidden={copy === 1}>
                  {ticker.map((s) => (
                    <li key={s.code} className="whitespace-nowrap">
                      <Link href={`/stocks/${s.code}`} tabIndex={copy === 1 ? -1 : undefined} className="hover:underline">
                        {s.name} <Change value={s.change} className="font-bold" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Stat({ tone, children }: { tone: "rise" | "fall"; children: ReactNode }) {
  return (
    <span className={`rounded-full px-3 py-1 font-bold tabular-nums ${tone === "rise" ? "bg-rise-soft text-rise" : "bg-fall-soft text-fall"}`}>
      {children}
    </span>
  );
}

/* ---------- 오늘의 헤드라인 ---------- */

function Headlines({ stocks }: { stocks: StockOverview[] }) {
  const byChange = stocks.filter((s) => s.change !== null).sort((a, b) => b.change! - a.change!);
  const gainers = byChange.filter((s) => s.change! > 0);
  const losers = byChange.filter((s) => s.change! < 0).reverse();
  // 많이 오른 종목 둘 + 가장 많이 내린 종목 하나. 한쪽이 없으면 다른 쪽으로 채운다
  const picks = [...gainers.slice(0, losers.length ? 2 : 3), ...losers.slice(0, gainers.length ? 1 : 3)].slice(0, 3);
  if (picks.length === 0) return null;

  return (
    <section>
      <SectionTitle title="오늘의 헤드라인" desc="가장 많이 움직인 종목이에요. 누르면 촉이가 자세히 알려 드려요." />
      <div className="grid gap-5 md:grid-cols-3">
        {picks.map((s) => {
          const rise = s.change! > 0;
          return (
            <Link
              key={s.code}
              href={`/stocks/${s.code}`}
              className="flex flex-col gap-3 rounded-[18px] border-2 border-ink bg-white p-5 shadow-pop transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#2b2118]"
            >
              <div className="flex items-center gap-2">
                <span className={`rounded px-2 py-0.5 text-xs font-bold text-white ${rise ? "bg-news" : "bg-desk"}`}>{rise ? "급등" : "하락"}</span>
                <span className="font-bold">{s.name}</span>
                <Change value={s.change} className="ml-auto text-lg font-bold" />
              </div>
              <p className="font-display text-xl leading-snug">{s.summary ?? `${s.name} 소식은 아직 정리 중이에요.`}</p>
              <div className="mt-auto flex items-center justify-between gap-2">
                <SignalChip signal={s.signal} lean={s.lean} />
                {s.close !== null && <span className="text-xs text-muted tabular-nums">{formatPrice(s.close)}</span>}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- 업종별 분위기 ---------- */

const BAR_COLOR = { good: "bg-emerald-500", bad: "bg-rose-400", warn: "bg-[#f2b536]", neutral: "bg-gray-400" } as const;
/** 업종 아래에 이름을 보여 줄 종목 수 */
const SECTOR_NAMES = 4;

function SectorMoods({ sectors }: { sectors: SectorMood[] }) {
  return (
    <section id="sectors" className="scroll-mt-6">
      <SectionTitle
        title="업종별 분위기"
        desc="판단 모델(Jev)이 종목마다 최근 7일 뉴스가 긍정적인지 본 확률을 업종별로 평균 냈어요."
        aside="가운데 선이 50%"
      />
      <Card>
        <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {sectors.map((m) => {
            const reading = readNews(m.positive)!;
            const names = m.stocks.map((s) => s.name);
            return (
              <li key={m.sector}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-bold">{m.sector}</span>
                  <span className={`shrink-0 text-sm font-bold tabular-nums ${TONE_TEXT[reading.tone]}`}>
                    {reading.label} {formatProb(m.positive)}
                  </span>
                </div>
                <div className="relative mt-1.5 h-3 rounded-full border-2 border-ink bg-[#eeeeea]">
                  <div className={`h-full rounded-full ${BAR_COLOR[reading.tone]}`} style={{ width: `${Math.round(m.positive * 100)}%` }} />
                  <div className="absolute -top-1 left-1/2 h-4 w-[2px] bg-ink/60" aria-hidden />
                </div>
                <p className="mt-1 truncate text-xs text-muted">
                  {names.slice(0, SECTOR_NAMES).join(", ")}
                  {names.length > SECTOR_NAMES && ` 외 ${names.length - SECTOR_NAMES}개`}
                  {m.judged < m.stocks.length && ` · 뉴스 있는 ${m.judged}개 기준`}
                </p>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}

/* ---------- 신호 읽는 법 ---------- */

function SignalGuide() {
  return (
    <details className="group rounded-[18px] border-2 border-dashed border-line bg-white/60 px-5 py-4 text-sm">
      <summary className="flex cursor-pointer select-none items-center gap-2 font-bold">
        <Choki mood="unsure" size={28} effects={false} />
        촉이의 의견은 어떻게 읽나요?
        <span className="ml-auto text-muted transition group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-4 flex flex-wrap gap-3">
        <SignalChip signal="add" />
        <SignalChip signal="hold" />
        <SignalChip signal="reduce" />
        <SignalChip signal="held" />
      </div>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted">
        <li>판단 모델(Jev)이 지표·공시·뉴스를 보고 &quot;이미 가진 사람이라면&quot; 어떻게 할지 고른 참고 의견이에요.</li>
        <li>확신이 80%를 넘을 때만 추가매수 고려 / 관망 / 비중축소 고려로 보여 줘요.</li>
        <li>그보다 낮으면 촉이가 갸우뚱하며 &quot;판단 보류&quot;로 표시하고, 모델이 어느 쪽으로 기울었는지만 작게 알려 드려요.</li>
        <li>매수·매도 권유가 아니에요. 시세는 하루 늦게 반영돼요.</li>
      </ul>
    </details>
  );
}
