import type { Decision, StockPageData } from "@/lib/data/queries";
import { OPINION_LABEL, TREND_LABEL, VOLATILITY_LABEL, argmax, formatProb } from "@/lib/view/format";

/** 전문가용: 판단 모델의 질문별 원본 결과와 입력 */
export function JevDetails({ data }: { data: StockPageData }) {
  const first = data.decisions[0];
  return (
    <details className="group rounded-[18px] border-2 border-ink bg-white shadow-pop">
      <summary className="flex cursor-pointer select-none items-center justify-between px-5 py-4 md:px-6">
        <span>
          <span className="font-bold">판단 모델 원본 보기</span>
          <span className="ml-2 text-sm text-muted">질문별 확률, 넘긴 입력, 요청 JSON</span>
        </span>
        <span className="text-muted transition group-open:rotate-180">▾</span>
      </summary>
      <div className="space-y-6 border-t-2 border-dashed border-line px-5 py-5 md:px-6">
        {first && (
          <p className="text-xs text-muted">
            모델 {first.engine}
            {first.latencyMs !== null && ` · 응답 ${first.latencyMs.toLocaleString()}ms`} · 확신도 80% 미만이면 판단 보류
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.decisions.map((d) => (
            <DecisionCard key={d.key} d={d} />
          ))}
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold">모델에 넘긴 지표 문장</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
            {data.indicators.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            여기에 최근 공시 {data.filings.length}건과 뉴스 헤드라인 {data.news.length}건을 함께 넘겼어요.
          </p>
        </div>
        {data.request && (
          <div>
            <h3 className="mb-2 text-sm font-bold">요청 JSON</h3>
            <pre className="max-h-96 overflow-auto rounded-lg bg-page p-3 text-[11px] leading-relaxed">{JSON.stringify(data.request, null, 2)}</pre>
          </div>
        )}
      </div>
    </details>
  );
}

const DECISION_TITLE: Record<string, string> = {
  opinion: "보유자 관점 참고 의견",
  trend: "가격 추세",
  volatility_risk: "단기 변동성 위험",
  filing_negative: "최근 공시에 불리한 내용이 있다",
  news_positive: "최근 뉴스 분위기가 긍정적이다",
};

const CHOICE_LABELS: Record<string, Record<string, string>> = { opinion: OPINION_LABEL, trend: TREND_LABEL };

function DecisionCard({ d }: { d: Decision }) {
  return (
    <div className="rounded-xl border border-line/70 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h4 className="text-sm font-bold">{DECISION_TITLE[d.key] ?? d.key}</h4>
        <span className="whitespace-nowrap text-[11px] text-muted">확신도 {formatProb(d.confidence)}</span>
      </div>
      {d.type === "choice" && <ChoiceBody d={d} />}
      {d.type === "noul" && <NoulBody d={d} />}
      {d.type === "score" && <ScoreBody d={d} />}
    </div>
  );
}

function ChoiceBody({ d }: { d: Decision }) {
  const labels = CHOICE_LABELS[d.key] ?? {};
  return (
    <ul className="space-y-2">
      {Object.entries(d.probabilities).map(([k, p]) => (
        <li key={k} className="text-xs">
          <div className="mb-1 flex justify-between">
            <span className={k === d.answer ? "font-bold" : "text-muted"}>{labels[k] ?? k}</span>
            <span className="tabular-nums">{formatProb(p)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-page">
            <div className={`h-full rounded-full ${k === d.answer ? "bg-accent" : "bg-gray-300"}`} style={{ width: `${p * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function NoulBody({ d }: { d: Decision }) {
  const yes = d.probabilities.yes ?? 0;
  return (
    <div>
      <div className="text-xl font-bold tabular-nums">{formatProb(yes)}</div>
      <div className="relative mt-3 h-1.5 rounded-full bg-gradient-to-r from-gray-200 to-accent/60">
        <div className="absolute -top-1 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white bg-accent shadow" style={{ left: `${yes * 100}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted">
        <span>아니다</span>
        <span>그렇다</span>
      </div>
    </div>
  );
}

function ScoreBody({ d }: { d: Decision }) {
  const top = d.answer ?? argmax(d.probabilities);
  return (
    <div className="grid grid-cols-5 gap-1">
      {["1", "2", "3", "4", "5"].map((lv) => (
        <div key={lv} className={`rounded-md px-1 py-2 text-center ${lv === top ? "bg-accent text-white" : "bg-page text-muted"}`}>
          <div className="text-[10px]">{VOLATILITY_LABEL[lv]}</div>
          <div className="text-xs font-bold tabular-nums">{formatProb(d.probabilities[lv] ?? 0)}</div>
        </div>
      ))}
    </div>
  );
}
