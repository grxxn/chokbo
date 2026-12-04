import { describe, expect, it } from "vitest";
import { ETF_SECTOR, OTHER_SECTOR, sectorMoods, sectorOf } from "./sector";

const stock = (name: string, induty_code: string | null) => sectorOf({ kind: "stock", induty_code, name });

describe("sectorOf", () => {
  it("groups KSIC codes of tracked large caps into plain sector names", () => {
    expect(stock("삼성전자", "264")).toBe("반도체·전자");
    expect(stock("SK하이닉스", "2612")).toBe("반도체·전자");
    expect(stock("LG에너지솔루션", "28202")).toBe("2차전지");
    expect(stock("HD현대일렉트릭", "281")).toBe("전기장비");
    expect(stock("현대차", "30121")).toBe("자동차");
    expect(stock("HD현대중공업", "31113")).toBe("조선");
    expect(stock("한화에어로스페이스", "31321")).toBe("항공·방산");
    expect(stock("셀트리온", "21100")).toBe("바이오·제약");
    expect(stock("삼성생명", "65110")).toBe("금융");
    expect(stock("HMM", "50112")).toBe("운송");
    expect(stock("NAVER", "63120")).toBe("인터넷·게임");
  });

  it("splits holding companies into financial groups and others by name", () => {
    expect(stock("KB금융", "64992")).toBe("금융");
    expect(stock("신한지주", "64992")).toBe("금융");
    expect(stock("SK", "64992")).toBe("지주회사");
    expect(stock("SK스퀘어", "64992")).toBe("지주회사");
  });

  it("puts ETFs together and unknown codes under 기타", () => {
    expect(sectorOf({ kind: "etf", induty_code: null, name: "TIGER 미국S&P500" })).toBe(ETF_SECTOR);
    expect(stock("어딘가", null)).toBe(OTHER_SECTOR);
    expect(stock("어딘가", "99999")).toBe(OTHER_SECTOR);
  });
});

describe("sectorMoods", () => {
  it("averages news positivity per sector, ignoring stocks without news, most positive first", () => {
    const moods = sectorMoods([
      { code: "A", name: "가", sector: "금융", newsPositive: 0.2 },
      { code: "B", name: "나", sector: "금융", newsPositive: 0.4 },
      { code: "C", name: "다", sector: "금융", newsPositive: null },
      { code: "D", name: "라", sector: "자동차", newsPositive: 0.9 },
      { code: "E", name: "마", sector: "조선", newsPositive: null },
    ]);
    expect(moods.map((m) => m.sector)).toEqual(["자동차", "금융"]);
    expect(moods[1].positive).toBeCloseTo(0.3);
    expect(moods[1].judged).toBe(2);
    expect(moods[1].stocks).toHaveLength(3);
  });
});
