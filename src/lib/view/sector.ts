/**
 * 업종별 분위기 (순수 함수).
 *
 * 업종은 OpenDART 기업개황의 한국표준산업분류(KSIC) 코드를 앞자리로 묶어 쉬운 이름을 붙인다.
 * 분위기는 종목마다 Jev 가 판단한 "최근 뉴스가 회사에 긍정적일 확률(news_positive)"을 업종별로 평균 낸다.
 */

export const ETF_SECTOR = "해외 시장 (ETF)";
export const OTHER_SECTOR = "기타";

/** KSIC 앞자리 → 업종명. 긴 접두어가 먼저 맞는다 */
const KSIC_PREFIX: [string, string][] = [
  ["261", "반도체·전자"],
  ["26", "반도체·전자"],
  ["2820", "2차전지"],
  ["28", "전기장비"],
  ["30", "자동차"],
  ["311", "조선"],
  ["313", "항공·방산"],
  ["31", "조선"],
  ["29", "기계"],
  ["24", "철강·금속"],
  ["25", "철강·금속"],
  ["21", "바이오·제약"],
  ["20", "화학"],
  ["22", "화학"],
  ["19", "정유·에너지"],
  ["35", "정유·에너지"],
  ["10", "식품"],
  ["11", "식품"],
  ["12", "식품"],
  ["41", "건설"],
  ["42", "건설"],
  ["45", "유통·상사"],
  ["46", "유통·상사"],
  ["47", "유통·상사"],
  ["49", "운송"],
  ["50", "운송"],
  ["51", "운송"],
  ["52", "운송"],
  ["58", "인터넷·게임"],
  ["62", "인터넷·게임"],
  ["63", "인터넷·게임"],
  ["61", "통신"],
  ["59", "미디어·엔터"],
  ["60", "미디어·엔터"],
  ["90", "미디어·엔터"],
  ["64", "금융"],
  ["65", "금융"],
  ["66", "금융"],
];

/** 비금융 지주회사 코드. 금융지주도 같은 코드라 이름으로 가른다 */
const HOLDING_COMPANY = "64992";

export function sectorOf(s: { kind: "stock" | "etf"; induty_code: string | null; name: string }): string {
  if (s.kind === "etf") return ETF_SECTOR;
  const code = s.induty_code;
  if (!code) return OTHER_SECTOR;
  if (code === HOLDING_COMPANY) return /금융|신한지주/.test(s.name) ? "금융" : "지주회사";
  let best: [string, string] | undefined;
  for (const entry of KSIC_PREFIX) {
    if (code.startsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
  }
  return best?.[1] ?? OTHER_SECTOR;
}

export interface SectorStock {
  code: string;
  name: string;
  sector: string;
  /** 뉴스 긍정 확률. 최근 뉴스가 없어 판단하지 않았으면 null */
  newsPositive: number | null;
}

export interface SectorMood {
  sector: string;
  /** 뉴스가 있는 종목들의 긍정 확률 평균 */
  positive: number;
  /** 업종 전체 종목 (뉴스 없는 종목 포함) */
  stocks: { code: string; name: string; newsPositive: number | null }[];
  /** 평균에 들어간 종목 수 */
  judged: number;
}

/** 업종별 평균 긍정 확률. 뉴스 판단이 하나도 없는 업종은 빼고, 긍정적인 업종부터 */
export function sectorMoods(stocks: readonly SectorStock[]): SectorMood[] {
  const groups = new Map<string, SectorStock[]>();
  for (const s of stocks) groups.set(s.sector, [...(groups.get(s.sector) ?? []), s]);
  const out: SectorMood[] = [];
  for (const [sector, list] of groups) {
    const probs = list.map((s) => s.newsPositive).filter((p): p is number => p !== null);
    if (probs.length === 0) continue;
    out.push({
      sector,
      positive: probs.reduce((a, b) => a + b, 0) / probs.length,
      stocks: list.map(({ code, name, newsPositive }) => ({ code, name, newsPositive })),
      judged: probs.length,
    });
  }
  return out.sort((a, b) => b.positive - a.positive || b.judged - a.judged || a.sector.localeCompare(b.sector));
}
