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
  SIGNAL_LABEL,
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
import { StockBacktest } from "../../_components/Backtest";
import { RememberStock } from "../../_components/RememberStock";
import { Choki, SIGNAL_MOOD } from "../../_components/Choki";
import { Bubble, Card, Change, Keyword, NewsTag, NoteCard, SectionTitle, SignalChip, TONE_BG, TONE_TEXT } from "../../_components/ui";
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
    <Suspense
      fallback={
        <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted">
          <Choki mood="calm" size={72} effects={false} />
          촉이가 리포트를 가져오는 중이에요…
        </div>
      }
    >
      <StockReport params={props.params} />
    </Suspense>
  );
}

async function StockReport({ params }: { params: PageProps<"/stocks/[code]">["params"] }) {
  const { code } = await params;
  const data = await getStockPageData(code);
  if (!data) notFound();

  return (
    <div className="space-y-10">
      <RememberStock code={data.stock.code} name={data.stock.name} />

      <div>
        <Link href="/" className="text-sm text-muted hover:text-news">
          ← 오늘의 소식으로
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h1 className="font-display text-[40px] leading-tight">
              {data.stock.name}
              <span className="ml-2 font-sans text-base font-normal text-muted tabular-nums">
                {data.stock.code} · {data.stock.kind === "etf" ? "해외주식 ETF" : data.stock.market}
              </span>
            </h1>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-display text-[34px] tabular-nums">{formatPrice(data.close)}</span>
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
          title="현장 체크"
          desc={
            data.stock.kind === "etf"
              ? "촉이가 판단 모델과 함께 지표와 해외 시장 뉴스를 확인했어요."
              : "촉이가 판단 모델과 함께 지표·공시·뉴스 네 가지를 확인했어요."
          }
        />
        <SignalTiles data={data} />
      </section>

      <section>
        <SectionTitle title="가격 흐름" desc={data.barsTrimmed ? "액면분할 등으로 가격 기준이 바뀐 날 이후만 보여 줘요." : "일봉과 20일·60일 이동평균선이에요."} />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card>
            <PriceChart bars={data.bars} />
          </Card>
          <Metrics data={data} />
        </div>
      </section>

      {data.report && (
        <section>
          <SectionTitle title="촉이의 취재 수첩" desc="Claude가 위 자료를 읽고 근거와 주의할 점을 정리했어요." />
          <div className="grid gap-5 md:grid-cols-2">
            <NoteCard mood="calm" title="이렇게 봤어요" kind="reason" items={data.report.reasons} />
            <NoteCard mood="worried" title="이건 조심해요" kind="risk" items={data.report.risks} />
          </div>
        </section>
      )}

      <section>
        <SectionTitle
          title="관련 소식"
          desc={
            data.stock.kind === "etf"
              ? "이 ETF가 따라가는 시장의 뉴스예요. 촉이가 분위기를 붙여 뒀어요."
              : "판단에 쓴 뉴스와 공시예요. 촉이가 분위기를 붙여 뒀어요."
          }
        />
        <Feeds data={data} />
      </section>

      <section>
        <SectionTitle
          title="촉이의 성적표"
          desc="지난 참고 의견이 20거래일 뒤 실제로 맞았는지 채점했어요 (백테스트)."
          aside={
            <Link href="/backtest" className="hover:text-news">
              전체 종목 성적 →
            </Link>
          }
        />
        <StockBacktest result={data.backtest} />
      </section>

      <JevDetails data={data} />

      <p className="text-xs text-muted">이 리포트는 참고 정보이며 투자 권유가 아니에요.</p>
    </div>
  );
}

/* ---------- 결론 ---------- */

function Verdict({ data }: { data: StockPageData }) {
  const opinion = data.decisions.find((d) => d.key === "opinion");
  const signal = signalOf(opinion);
  const lean = leanOf(opinion);
  const conf = opinion?.confidence ?? null;
  const mood = SIGNAL_MOOD[signal];

  return (
    <section className="flex flex-col items-center gap-6 rounded-[28px] border-2 border-ink bg-desk px-5 pt-6 md:flex-row md:items-end md:gap-8 md:px-9 md:pt-8">
      <div className="flex shrink-0 flex-col items-center">
        <Choki mood={mood} size={170} label={`${SIGNAL_LABEL[signal]} 표정의 촉이`} className="md:h-[190px] md:w-[190px]" />
        <div className="-mt-6 h-6 w-[210px] rounded-t-lg bg-desk-soft md:w-[230px]" aria-hidden />
      </div>
      <Bubble className="mb-6 w-full min-w-0 md:mb-8 md:flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <NewsTag />
          {data.stock.name} · 오늘의 한 줄
        </p>
        <h2 className="mt-3 font-display text-[24px] leading-snug md:text-[30px]">
          {data.report?.summary ?? "이 기준일 리포트가 아직 없어요."}
        </h2>
        {data.report && data.report.keywords.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {data.report.keywords.map((k) => (
              <Keyword key={k}>{k}</Keyword>
            ))}
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-dashed border-line pt-4">
          <div className="min-w-0">
            <SignalChip signal={signal} size="lg" />
            <p className="mt-2 text-sm text-muted">
              {signal === "held" && lean
                ? `${lean.label} 쪽으로 ${formatProb(lean.prob)} 기울었지만 확신이 부족해서 판단을 보류했어요.`
                : signal === "none"
                  ? "이 기준일에는 참고 의견이 없어요."
                  : "확신이 기준을 넘은 판단 모델의 의견이에요."}
            </p>
          </div>
          <div className="min-w-[220px] flex-1">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>촉이의 확신 {formatProb(conf)}</span>
              <span>결론은 {formatProb(CONFIDENCE_THRESHOLD)}부터</span>
            </div>
            <div className="relative h-3.5 rounded-full border-2 border-ink bg-[#eeeeea]">
              <div
                className={`h-full rounded-full ${signal === "held" ? "bg-[#f2b536]" : "bg-accent"}`}
                style={{ width: `${Math.round((conf ?? 0) * 100)}%` }}
              />
              <div className="absolute -top-1.5 h-5 w-[3px] bg-ink" style={{ left: `${CONFIDENCE_THRESHOLD * 100}%` }} />
            </div>
          </div>
        </div>
      </Bubble>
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
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.title} className={`rounded-2xl border-2 border-ink p-4 md:p-5 ${t.reading ? TONE_BG[t.reading.tone] : "bg-white"}`}>
          <p className="text-xs font-medium text-muted">{t.title}</p>
          <p className={`mt-1 break-keep font-display text-[22px] leading-tight md:text-[26px] ${t.reading ? TONE_TEXT[t.reading.tone] : "text-muted"}`}>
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
      <h3 className="mb-4 font-display text-xl">주요 지표</h3>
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
