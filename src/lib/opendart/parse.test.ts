import { describe, expect, it } from "vitest";
import {
  OpenDartError,
  isNoiseFiling,
  parseCorpCodeXml,
  parseIndustryCode,
  parseFilingPage,
  toFilingRow,
  type RawFiling,
} from "./parse";

const corpXml = `<?xml version="1.0" encoding="UTF-8"?>
<result>
    <list>
        <corp_code>00434003</corp_code>
        <corp_name>다코</corp_name>
        <corp_eng_name>Daco corporation</corp_eng_name>
        <stock_code> </stock_code>
        <modify_date>20170630</modify_date>
    </list>
    <list>
        <corp_code>00126380</corp_code>
        <corp_name>삼성전자</corp_name>
        <corp_eng_name>SAMSUNG ELECTRONICS CO,.LTD</corp_eng_name>
        <stock_code>005930</stock_code>
        <modify_date>20250101</modify_date>
    </list>
    <list>
        <corp_code>00430964</corp_code>
        <corp_name>굿앤엘에스 &amp; 코</corp_name>
        <corp_eng_name>Good &amp; LS Co.,Ltd.</corp_eng_name>
        <stock_code>0001A0</stock_code>
        <modify_date>20170630</modify_date>
    </list>
</result>`;

describe("parseCorpCodeXml", () => {
  it("keeps only listed companies and decodes entities", () => {
    expect(parseCorpCodeXml(corpXml)).toEqual([
      { corpCode: "00126380", corpName: "삼성전자", stockCode: "005930" },
      { corpCode: "00430964", corpName: "굿앤엘에스 & 코", stockCode: "0001A0" },
    ]);
  });
});

const filing: RawFiling = {
  corp_code: "00126380",
  corp_name: "삼성전자",
  stock_code: "005930",
  corp_cls: "Y",
  report_nm: "[기재정정]주요사항보고서(자기주식취득결정)  ",
  rcept_no: "20261201000371",
  flr_nm: "삼성전자",
  rcept_dt: "20261201",
  rm: "유",
};

describe("parseFilingPage", () => {
  it("returns items and page count", () => {
    expect(parseFilingPage({ status: "000", message: "정상", total_page: 3, list: [filing] })).toEqual({
      items: [filing],
      totalPage: 3,
    });
  });
  it("treats 'no data' as an empty page", () => {
    expect(parseFilingPage({ status: "013", message: "조회된 데이타가 없습니다." })).toEqual({ items: [], totalPage: 0 });
  });
  it("throws on other statuses", () => {
    expect(() => parseFilingPage({ status: "010", message: "등록되지 않은 키입니다." })).toThrow(OpenDartError);
  });
});

describe("filings", () => {
  it("flags insider and 5% ownership reports as noise", () => {
    expect(isNoiseFiling("임원ㆍ주요주주특정증권등소유상황보고서")).toBe(true);
    expect(isNoiseFiling("주식등의대량보유상황보고서(일반)")).toBe(true);
    expect(isNoiseFiling("주요사항보고서(유상증자결정)")).toBe(false);
    expect(isNoiseFiling("분기보고서 (2026.09)")).toBe(false);
  });
  it("builds a row with ISO date, trimmed title and DART link", () => {
    expect(toFilingRow("005930", filing)).toEqual({
      rcept_no: "20261201000371",
      code: "005930",
      date: "2026-12-01",
      title: "[기재정정]주요사항보고서(자기주식취득결정)",
      url: "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261201000371",
    });
  });
});

describe("parseIndustryCode", () => {
  it("reads induty_code from company.json", () => {
    expect(parseIndustryCode({ status: "000", induty_code: "264" })).toBe("264");
    expect(parseIndustryCode({ status: "000", induty_code: " 30121 " })).toBe("30121");
  });
  it("returns null when missing or malformed, and throws on API errors", () => {
    expect(parseIndustryCode({ status: "013", message: "조회된 데이타가 없습니다." })).toBeNull();
    expect(parseIndustryCode({ status: "000", induty_code: "" })).toBeNull();
    expect(() => parseIndustryCode({ status: "020", message: "요청 제한을 초과하였습니다." })).toThrow("OpenDART 020");
  });
});
