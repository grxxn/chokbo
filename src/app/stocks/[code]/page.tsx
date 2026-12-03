import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CONFIDENCE_THRESHOLD } from "@/lib/decisions/questions";
import { getStockPageData, getTrackedCodes, type StockPageData } from "@/lib/data/queries";
import {
  formatChange,
  formatDateKo,
  formatPrice,
  formatProb,
  leanOf,
  readFilings,
  readNews,
  readRsi,
  readTrend,
  readVolatility,
  readVolume,
  signalOf,
  vsAverage,
  type Reading,
} from "@/lib/view/format";
import { RememberStock } from "../../_components/RememberStock";
import { Card, Change, Keyword, PointList, SectionTitle, SignalChip, TONE_BG, TONE_TEXT } from "../../_components/ui";
import { Feeds } from "./Feeds";
import { JevDetails } from "./JevDetails";
import { PriceChart } from "./PriceChart";

export const metadata: Metadata = { title: "종목 리포트" };

export async function generateStaticParams() {
  const codes = await getTrackedCodes();
  // Cache Components 에서는 최소 1개가 필요하다. 없으면 자리표시 코드로 검증만 통과시킨다
  return codes.length ? codes.map((code) => ({ code })) : [{ code: "000000" }];
}

export default function StockPage(props: PageProps<"/stocks/[code]">) {
  return (
    <Suspense fallback={<p className="py-20 text-center text-sm text-muted">리포트를 불러오는 중…</p>}>
      <StockReport params={props.params} />
    </Suspense>
  );
}

async function StockReport({ params }: { params: PageProps<"/stocks/[code]">["params"] }) {
  const { code } = await params;
  const data = await getStockPageData(code);
  if (!data) notFound();

  return (
    <div className="space-y-8">
      <RememberStock code={data.stock.code} name={data.stock.name} />

      <div>
        <Link href="/" className="text-sm text-muted hover:text-ink">
          ← 전체 종목
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {data.stock.name}
              <span className="ml-2 text-base font-normal text-muted tabular-nums">
                {data.stock.code} · {data.stock.kind === "etf" ? "해외주식 ETF" : data.stock.market}
              </span>
            </h1>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-3xl font-bold tabular-nums">{formatPrice(data.close)}</span>
              <Change value={data.change} className="text-lg font-bold" />
              <span className="text-sm text-muted">전일 대비</span>
            </div>
          </div>
          <p className="text-sm text-muted">
            {formatDateKo(data.date)} 종가 기준
            {data.stock.kind === "etf" && " · 전날 밤 해외 시장과 환율 반영"}
          </p>
        </div>
      </div>

      <Verdict data={data} />

      <section>
        <SectionTitle
          title="신호 한눈에"
          desc={
            data.stock.kind === "etf"
              ? "판단 모델이 지표와 해외 시장 뉴스를 읽고 답한 결과예요."
              : "판단 모델이 지표·공시·뉴스를 읽고 네 가지 질문에 답한 결과예요."
          }
        />
        <SignalTiles data={data} />
      </section>

      <section>
        <SectionTitle title="가격 흐름" desc={data.barsTrimmed ? "액면분할 등으로 가격 기준이 바뀐 날 이후만 보여 줘요." : "일봉과 20일·60일 이동평균선이에요."} />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card>
            <PriceChart bars={data.bars} />
          </Card>
          <Metrics data={data} />
        </div>
      </section>

      {data.report && (
        <section>
          <SectionTitle title="왜 이런 신호인가요?" desc="Claude가 위 자료를 읽고 근거와 주의할 점을 정리했어요." />
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <h3 className="mb-3 text-sm font-bold text-accent">신호의 근거</h3>
              <PointList items={data.report.reasons} kind="reason" />
            </Card>
            <Card>
              <h3 className="mb-3 text-sm font-bold text-held">주의할 점</h3>
              <PointList items={data.report.risks} kind="risk" />
            </Card>
          </div>
        </section>
      )}

      <section>
        <SectionTitle
          title="최근 소식"
          desc={
            data.stock.kind === "etf"
              ? "이 ETF가 따라가는 시장의 뉴스예요. 점 색은 모델이 본 분위기예요."
              : "판단에 쓴 뉴스와 공시예요. 점 색은 모델이 본 분위기예요."
          }
        />
        <Feeds data={data} />
      </section>

      <JevDetails data={data} />

      <p className="text-xs text-muted">
        과거 같은 신호가 얼마나 맞았는지(백테스트)는 준비 중이에요. 이 리포트는 참고 정보이며 투자 권유가 아니에요.
      </p>
    </div>
  );
}

/* ---------- 결론 ---------- */

function Verdict({ data }: { data: StockPageData }) {
  const opinion = data.decisions.find((d) => d.key === "opinion");
  const signal = signalOf(opinion);
  const lean = leanOf(opinion);
  const conf = opinion?.confidence ?? null;

  return (
    <section className="overflow-hidden rounded-3xl bg-[#14213d] text-white">
      <div className="grid gap-8 p-6 md:p-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <p className="text-sm text-white/60">오늘의 한 줄</p>
          <p className="mt-2 text-2xl font-bold leading-snug tracking-tight md:text-[26px]">
            {data.report?.summary ?? "이 기준일 리포트가 아직 없어요."}
          </p>
          {data.report && data.report.keywords.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {data.report.keywords.map((k) => (
                <Keyword key={k} dark>
                  {k}
                </Keyword>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-2xl bg-white p-5 text-ink">
          <p className="text-xs text-muted">참고 신호</p>
          <div className="mt-2">
            <SignalChip signal={signal} size="lg" />
          </div>
          {signal === "held" && lean && (
            <p className="mt-3 text-sm">
              모델은 <b>{lean.label}</b> 쪽으로 기울었지만({formatProb(lean.prob)}) 확신이 부족해요.
            </p>
          )}
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>확신도 {formatProb(conf)}</span>
              <span>기준 {formatProb(CONFIDENCE_THRESHOLD)}</span>
            </div>
            <div className="relative h-2 rounded-full bg-page">
              <div className={`h-full rounded-full ${signal === "held" ? "bg-amber-400" : "bg-accent"}`} style={{ width: `${Math.round((conf ?? 0) * 100)}%` }} />
              <div className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `${CONFIDENCE_THRESHOLD * 100}%` }} />
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            {signal === "held"
              ? "신호들이 서로 엇갈려 결론을 내리지 않았어요. 아래 근거와 주의할 점을 함께 보세요."
              : signal === "none"
                ? "이 기준일에는 참고 의견이 없어요."
                : "확신도가 기준을 넘은 모델 의견이에요."}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ---------- 신호 타일 ---------- */

function SignalTiles({ data }: { data: StockPageData }) {
  const get = (k: string) => data.decisions.find((d) => d.key === k);
  const trend = get("trend");
  const tiles: { title: string; reading: Reading | null; missing: string }[] = [
    { title: "가격 추세", reading: readTrend(trend?.answer, trend ? trend.probabilities[trend.answer ?? ""] : null), missing: "판단 없음" },
    { title: "단기 변동성", reading: readVolatility(get("volatility_risk")?.answer), missing: "판단 없음" },
    { title: "뉴스 분위기", reading: readNews(get("news_positive")?.probabilities.yes), missing: "최근 7일 뉴스가 없어요" },
    data.stock.kind === "etf"
      ? {
          title: "따라가는 지수",
          reading: { label: data.stock.underlying ?? "해외 지수", tone: "neutral", note: "개별 회사가 아니라 이 지수를 따라가요. 기업 공시는 없어요." },
          missing: "",
        }
      : { title: "공시 위험", reading: readFilings(get("filing_negative")?.probabilities.yes), missing: "최근 30일 공시가 없어요" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.title} className={`rounded-2xl p-4 md:p-5 ${t.reading ? TONE_BG[t.reading.tone] : "bg-page"}`}>
          <p className="text-xs font-medium text-muted">{t.title}</p>
          <p className={`mt-1 text-xl font-bold md:text-2xl ${t.reading ? TONE_TEXT[t.reading.tone] : "text-muted"}`}>
            {t.reading?.label ?? "-"}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink/70">{t.reading?.note ?? t.missing}</p>
        </div>
      ))}
    </div>
  );
}

/* ---------- 지표 ---------- */

function Metrics({ data }: { data: StockPageData }) {
  const m = data.metrics;
  const rsi = readRsi(m.rsi14);
  const vol = readVolume(m.volRatio);
  const ma = (label: string, v: number | null) =>
    v === null ? "-" : `${label}보다 ${formatChange(Math.abs(v)).replace("+", "")} ${v >= 0 ? "위" : "아래"}`;

  return (
    <Card>
      <h3 className="mb-4 font-bold">주요 지표</h3>
      <dl className="space-y-5">
        <div>
          <dt className="text-xs text-muted">이동평균선과의 거리</dt>
          <dd className="mt-1 space-y-0.5 text-sm">
            <div>{ma("20일선", vsAverage(data.close, m.ma20))}</div>
            <div>{ma("60일선", vsAverage(data.close, m.ma60))}</div>
          </dd>
        </div>
        <div>
          <dt className="flex justify-between text-xs text-muted">
            <span>RSI (과열·침체)</span>
            {rsi && <span className={`font-bold ${TONE_TEXT[rsi.tone]}`}>{rsi.label}</span>}
          </dt>
          <dd className="mt-2">
            {m.rsi14 === null ? (
              "-"
            ) : (
              <>
                <div className="relative h-2 rounded-full bg-gradient-to-r from-sky-200 via-gray-100 to-orange-200">
                  <div className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded bg-ink" style={{ left: `${m.rsi14}%` }} />
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
                  <span>침체 30</span>
                  <span>{Math.round(m.rsi14)}</span>
                  <span>70 과열</span>
                </div>
              </>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">거래량</dt>
          <dd className="mt-1 text-sm">
            {vol ? (
              <>
                <b>{vol.label}</b> <span className="text-muted">({m.volRatio!.toFixed(1)}배)</span>
              </>
            ) : (
              "-"
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">52주 최고가 대비</dt>
          <dd className="mt-1 text-sm">
            {m.from52wHigh === null ? "-" : m.from52wHigh >= -0.0005 ? <b>52주 최고가 부근</b> : <><b>{formatChange(m.from52wHigh)}</b> <span className="text-muted">최고가보다 낮아요</span></>}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
