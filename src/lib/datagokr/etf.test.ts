import { describe, expect, it } from "vitest";
import { etfNewsTerms, indexKey, isOverseasEquityEtf, parseEtfItem, pickTopEtfs, type RawEtfItem } from "./etf";

const raw = (over: Partial<RawEtfItem> = {}): RawEtfItem => ({
  basDt: "20261130",
  srtnCd: "360750",
  isinCd: "KR7360750004",
  itmsNm: "TIGER 미국S&P500",
  clpr: "24,500",
  mkp: "24300",
  hipr: "24600",
  lopr: "24200",
  trqu: "1500000",
  mrktTotAmt: "9000000000000",
  ...over,
});

describe("parseEtfItem", () => {
  it("parses common price fields and optional ETF fields", () => {
    const e = parseEtfItem(raw({ nPptTotAmt: "9100000000000", nav: "24510.5", bssIdxIdxNm: " S&P 500 " }));
    expect(e).toMatchObject({
      code: "360750",
      date: "2026-11-30",
      close: 24500,
      volume: 1500000,
      netAssets: 9_100_000_000_000,
      nav: 24510.5,
      underlying: "S&P 500",
    });
  });
  it("treats missing ETF-only fields as null", () => {
    const e = parseEtfItem(raw());
    expect(e.netAssets).toBeNull();
    expect(e.nav).toBeNull();
    expect(e.underlying).toBeNull();
  });
});

describe("isOverseasEquityEtf", () => {
  it("keeps overseas stock ETFs", () => {
    expect(isOverseasEquityEtf("TIGER 미국S&P500")).toBe(true);
    expect(isOverseasEquityEtf("KODEX 미국나스닥100")).toBe(true);
    expect(isOverseasEquityEtf("ACE 미국빅테크TOP7 Plus")).toBe(true);
    expect(isOverseasEquityEtf("KODEX 어떤상품", "NASDAQ-100")).toBe(true);
  });
  it("drops domestic, bond, rate, commodity and leveraged products", () => {
    expect(isOverseasEquityEtf("KODEX 200")).toBe(false);
    expect(isOverseasEquityEtf("TIGER 미국30년국채액티브")).toBe(false);
    expect(isOverseasEquityEtf("KODEX 미국달러선물")).toBe(false);
    expect(isOverseasEquityEtf("KODEX 미국나스닥100레버리지(합성)")).toBe(false);
    expect(isOverseasEquityEtf("TIGER CD금리투자KIS(합성)")).toBe(false);
    expect(isOverseasEquityEtf("TIGER MSCI Korea TR", "MSCI Korea TR Index")).toBe(false);
  });
});

describe("pickTopEtfs", () => {
  it("ranks overseas stock ETFs by net assets, falling back to market cap", () => {
    const items = [
      parseEtfItem(raw({ srtnCd: "069500", itmsNm: "KODEX 200", nPptTotAmt: "99000000000000" })),
      parseEtfItem(raw({ srtnCd: "360750", itmsNm: "TIGER 미국S&P500", nPptTotAmt: "9000000000000" })),
      parseEtfItem(raw({ srtnCd: "379800", itmsNm: "KODEX 미국S&P500", nPptTotAmt: "5000000000000" })),
      parseEtfItem(raw({ srtnCd: "133690", itmsNm: "TIGER 미국나스닥100", mrktTotAmt: "7000000000000" })),
    ];
    expect(pickTopEtfs(items, 2).map((e) => e.code)).toEqual(["360750", "133690"]);
  });
});

describe("one ETF per index", () => {
  it("treats return-type and spacing variants as the same index", () => {
    expect(indexKey({ name: "a", underlying: "S&P 500" })).toBe(indexKey({ name: "b", underlying: "S&P500 Index(TR)" }));
    expect(indexKey({ name: "a", underlying: "NASDAQ 100" })).toBe(indexKey({ name: "b", underlying: "NASDAQ-100 Total Return" }));
    expect(indexKey({ name: "a", underlying: "NASDAQ 100" })).not.toBe(
      indexKey({ name: "b", underlying: "NASDAQ 100 Daily Covered Call Target Premium 15% 지수(TR)" }),
    );
    expect(indexKey({ name: "x", underlying: null })).toBe("name:x");
  });
  it("keeps only the largest ETF for each index", () => {
    const items = [
      parseEtfItem(raw({ srtnCd: "360750", itmsNm: "TIGER 미국S&P500", nPptTotAmt: "20000", bssIdxIdxNm: "S&P 500" })),
      parseEtfItem(raw({ srtnCd: "379800", itmsNm: "KODEX 미국S&P500", nPptTotAmt: "10000", bssIdxIdxNm: "S&P 500" })),
      parseEtfItem(raw({ srtnCd: "133690", itmsNm: "TIGER 미국나스닥100", nPptTotAmt: "11000", bssIdxIdxNm: "NASDAQ 100" })),
      parseEtfItem(raw({ srtnCd: "381180", itmsNm: "TIGER 미국필라델피아반도체나스닥", nPptTotAmt: "4000", bssIdxIdxNm: "PHLX Semiconductor Sector Index" })),
    ];
    expect(pickTopEtfs(items, 10).map((e) => e.code)).toEqual(["360750", "133690", "381180"]);
  });
});

describe("etfNewsTerms", () => {
  it("searches by the market or index the ETF follows", () => {
    expect(etfNewsTerms("TIGER 미국S&P500")).toEqual(["S&P500", "S&P 500"]);
    expect(etfNewsTerms("KODEX 미국나스닥100")).toEqual(["나스닥"]);
    expect(etfNewsTerms("TIGER 미국필라델피아반도체나스닥")).toEqual(["필라델피아 반도체", "미국 반도체"]);
    expect(etfNewsTerms("KODEX 미국배당다우존스")).toEqual(["다우지수", "다우존스"]);
    expect(etfNewsTerms("ACE 미국배당퀄리티")).toEqual(["미국 증시", "뉴욕증시"]);
    expect(etfNewsTerms("이름만", "MSCI World")).toEqual(["해외 증시"]);
    expect(etfNewsTerms("PLUS 글로벌HBM반도체")).toEqual(["HBM"]);
    expect(etfNewsTerms("TIME 글로벌AI인공지능액티브")).toEqual(["인공지능", "AI 반도체"]);
    expect(etfNewsTerms("TIGER 미국나스닥100타겟데일리커버드콜", "NASDAQ 100 Daily Covered Call")).toEqual(["나스닥"]);
  });
});
