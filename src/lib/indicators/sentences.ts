/**
 * 지표 → Jev 입력 문장 변환.
 * Jev 는 숫자 비교·산술에 약하고 부정문을 문자 그대로 해석하므로
 * - 구간 판정(과매수 등)은 코드가 미리 해서 문장에 넣는다
 * - 짧은 긍정문만 쓴다 ("~가 아니다" 금지)
 * - 숫자는 반올림해서 사람이 읽는 형태로만 넣는다
 */
import type { Indicators } from "./compute";

export type Locale = "ko" | "en";

export const RSI_OVERBOUGHT = 70;
export const RSI_OVERSOLD = 30;

export type RsiZone = "overbought" | "oversold" | "neutral";

export function rsiZone(value: number): RsiZone {
  if (value >= RSI_OVERBOUGHT) return "overbought";
  if (value <= RSI_OVERSOLD) return "oversold";
  return "neutral";
}

/** 숫자 뒤 조사 "으로/로". 끝자리 읽기가 받침(ㄹ 제외)으로 끝나면 "으로" */
export function euroRo(n: number): "으로" | "로" {
  const last = Math.abs(Math.trunc(n)) % 10;
  return last === 0 || last === 3 || last === 6 ? "으로" : "로";
}

const RSI_ZONE_LABEL: Record<Locale, Record<RsiZone, string>> = {
  ko: { overbought: "과매수", oversold: "과매도", neutral: "중립" },
  en: { overbought: "overbought", oversold: "oversold", neutral: "neutral" },
};

function crossSentence(cross: NonNullable<Indicators["maCross"]>, locale: Locale): string {
  const { type, daysAgo } = cross;
  if (locale === "en") {
    const dir = type === "golden" ? "above" : "below";
    const when = daysAgo === 0 ? "today" : `${daysAgo} trading day${daysAgo > 1 ? "s" : ""} ago`;
    return `The 20-day moving average crossed ${dir} the 60-day moving average ${when}.`;
  }
  const dir = type === "golden" ? "위로" : "아래로";
  const when = daysAgo === 0 ? "" : `${daysAgo}거래일 전 `;
  return `${when}20일 이동평균선이 60일선을 ${dir} 돌파했다`;
}

export function toJevSentences(ind: Indicators, locale: Locale = "ko"): string[] {
  const en = locale === "en";
  const out: string[] = [];

  // 1) 이동평균: 최근 교차가 있으면 교차, 없으면 상대 위치
  if (ind.maCross) {
    out.push(crossSentence(ind.maCross, locale));
  } else if (ind.ma20 !== null && ind.ma60 !== null && ind.ma20 !== ind.ma60) {
    const above = ind.ma20 > ind.ma60;
    out.push(
      en
        ? `The 20-day moving average is ${above ? "above" : "below"} the 60-day moving average.`
        : `20일 이동평균선이 60일선 ${above ? "위" : "아래"}에 있다`,
    );
  }

  // 2) 종가와 20일선
  if (ind.ma20 !== null && ind.close !== ind.ma20) {
    const above = ind.close > ind.ma20;
    out.push(
      en
        ? `The closing price is ${above ? "above" : "below"} the 20-day moving average.`
        : `종가가 20일 이동평균선 ${above ? "위" : "아래"}에 있다`,
    );
  }

  // 3) RSI
  if (ind.rsi14 !== null) {
    const r = Math.round(ind.rsi14);
    const zone = RSI_ZONE_LABEL[locale][rsiZone(ind.rsi14)];
    out.push(en ? `RSI(14) is ${r}, in the ${zone} zone.` : `RSI(14)는 ${r}${euroRo(r)} ${zone} 구간이다`);
  }

  // 4) 거래량 배수
  if (ind.volRatio !== null) {
    const v = ind.volRatio.toFixed(1);
    out.push(en ? `Volume is ${v} times its 20-day average.` : `거래량이 20일 평균의 ${v}배다`);
  }

  // 5) 52주 고점 대비 위치
  if (ind.from52wHigh !== null) {
    const pct = Math.round(ind.from52wHigh * 100);
    if (ind.from52wHigh >= 0) {
      out.push(en ? "The price is at its 52-week high." : "주가가 52주 최고가다");
    } else if (pct === 0) {
      out.push(en ? "The price is near its 52-week high." : "주가가 52주 고점 근처다");
    } else {
      out.push(
        en ? `The price is ${-pct}% below its 52-week high.` : `주가는 52주 고점 대비 ${pct}% 위치다`,
      );
    }
  }

  return out;
}
