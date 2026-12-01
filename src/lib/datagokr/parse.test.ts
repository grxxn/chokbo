import { describe, expect, it } from "vitest";
import {
  DataGoKrError,
  isCommonStock,
  normalizeCode,
  normalizeServiceKey,
  parseEnvelope,
  parseListedItem,
  parseMarket,
  parsePriceItem,
  pickTopByMarketCap,
  toBasDt,
  toIsoDate,
  toPriceRow,
  type RawPriceItem,
} from "./parse";

const price = (over: Partial<RawPriceItem> = {}): RawPriceItem => ({
  basDt: "20261130",
  srtnCd: "005930",
  isinCd: "KR7005930003",
  itmsNm: "삼성전자",
  mrktCtg: "KOSPI",
  clpr: "71000",
  mkp: "70000",
  hipr: "71500",
  lopr: "69800",
  trqu: "12345678",
  mrktTotAmt: "423850000000000",
  ...over,
});

const envelope = (items: unknown, totalCount: number) =>
  JSON.stringify({
    response: {
      header: { resultCode: "00", resultMsg: "NORMAL SERVICE." },
      body: { numOfRows: 10, pageNo: 1, totalCount, items },
    },
  });

describe("field helpers", () => {
  it("normalizes short codes", () => {
    expect(normalizeCode("005930")).toBe("005930");
    expect(normalizeCode("A005930")).toBe("005930");
    expect(normalizeCode(" 0126z0 ")).toBe("0126Z0");
  });
  it("converts dates both ways", () => {
    expect(toIsoDate("20261130")).toBe("2026-11-30");
    expect(toBasDt("2026-11-30")).toBe("20261130");
    expect(() => toIsoDate("2026-11-30")).toThrow();
  });
  it("maps market names", () => {
    expect(parseMarket("KOSPI")).toBe("KOSPI");
    expect(parseMarket("kosdaq")).toBe("KOSDAQ");
    expect(parseMarket("KONEX")).toBe("KONEX");
    expect(parseMarket("ETF")).toBeNull();
  });
  it("tells common from preferred stock", () => {
    expect(isCommonStock("005930")).toBe(true);
    expect(isCommonStock("005935")).toBe(false);
  });
  it("accepts both encoding and decoding service keys", () => {
    expect(normalizeServiceKey("abc%2Bdef%3D%3D")).toBe("abc+def==");
    expect(normalizeServiceKey("abc+def==")).toBe("abc+def==");
  });
});

describe("parsePriceItem", () => {
  it("parses strings into numbers and ISO dates", () => {
    const p = parsePriceItem(price({ trqu: "1,234" }));
    expect(p).toMatchObject({ code: "005930", date: "2026-11-30", open: 70000, close: 71000, volume: 1234, market: "KOSPI" });
    expect(toPriceRow(p)).toEqual({ code: "005930", date: "2026-11-30", open: 70000, high: 71500, low: 69800, close: 71000, volume: 1234 });
  });
  it("rejects invalid numbers", () => {
    expect(() => parsePriceItem(price({ clpr: "-" }))).toThrow(/clpr/);
  });
});

describe("parseListedItem", () => {
  it("maps to a stocks row", () => {
    expect(
      parseListedItem({ basDt: "20261130", srtnCd: "A005930", isinCd: "KR7005930003", mrktCtg: "KOSPI", itmsNm: "삼성전자", corpNm: "삼성전자(주)" }),
    ).toEqual({ code: "005930", name: "삼성전자", market: "KOSPI", isin: "KR7005930003", corp_name: "삼성전자(주)" });
  });
  it("skips unsupported markets", () => {
    expect(parseListedItem({ basDt: "20261130", srtnCd: "123456", isinCd: "X", mrktCtg: "ETF", itmsNm: "x" })).toBeNull();
  });
});

describe("pickTopByMarketCap", () => {
  it("keeps KOSPI/KOSDAQ common stocks sorted by market cap", () => {
    const list = [
      price({ srtnCd: "000660", mrktTotAmt: "100" }),
      price({ srtnCd: "005930", mrktTotAmt: "300" }),
      price({ srtnCd: "005935", mrktTotAmt: "250" }), // 우선주
      price({ srtnCd: "111110", mrktCtg: "KONEX", mrktTotAmt: "999" }),
      price({ srtnCd: "247540", mrktCtg: "KOSDAQ", mrktTotAmt: "200" }),
    ].map(parsePriceItem);
    expect(pickTopByMarketCap(list, 2).map((p) => p.code)).toEqual(["005930", "247540"]);
  });
});

describe("parseEnvelope", () => {
  it("reads an item array", () => {
    const page = parseEnvelope(envelope({ item: [price(), price()] }, 2));
    expect(page.items).toHaveLength(2);
    expect(page.totalCount).toBe(2);
  });
  it("wraps a single item object in an array", () => {
    expect(parseEnvelope(envelope({ item: price() }, 1)).items).toHaveLength(1);
  });
  it("treats empty items as no results", () => {
    expect(parseEnvelope(envelope("", 0)).items).toEqual([]);
  });
  it("throws on a non-00 result code", () => {
    const text = JSON.stringify({ response: { header: { resultCode: "30", resultMsg: "SERVICE KEY ERROR" } } });
    expect(() => parseEnvelope(text)).toThrow(DataGoKrError);
  });
  it("throws a readable error for an unregistered key (JSON)", () => {
    const text = JSON.stringify({
      OpenAPI_ServiceResponse: { cmmMsgHeader: { errMsg: "SERVICE_KEY_IS_NOT_REGISTERED_ERROR", returnAuthMsg: "등록되지 않은 서비스키" } },
    });
    expect(() => parseEnvelope(text)).toThrow(/SERVICE_KEY_IS_NOT_REGISTERED_ERROR.*등록되지 않은 서비스키/);
  });
  it("throws a readable error for an XML error body", () => {
    const xml = "<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR</returnAuthMsg></cmmMsgHeader></OpenAPI_ServiceResponse>";
    expect(() => parseEnvelope(xml)).toThrow(/LIMITED_NUMBER/);
  });
});
