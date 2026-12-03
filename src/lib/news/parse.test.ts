import { describe, expect, it } from "vitest";
import { googleNewsQuery, kstDate, newsTerms, parseRss, stripSourceSuffix, toNewsRows, type NewsItem } from "./parse";

const rss = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>"삼성전자" when:7d - Google 뉴스</title>
<item><title>[단독] 삼성전자 “로봇팀” 꾸렸다 &amp; 확대 - 전자신문</title><link>https://news.google.com/rss/articles/AAA?oc=5</link><guid isPermaLink="false">AAA</guid><pubDate>Thu, 26 Nov 2026 07:00:00 GMT</pubDate><description>&lt;a href="x"&gt;...&lt;/a&gt;</description><source url="https://www.etnews.com">전자신문</source></item>
<item><title>215조 쥔 삼성전자 - 에너지경제신문</title><link>https://news.google.com/rss/articles/BBB?oc=5</link><pubDate>Mon, 30 Nov 2026 16:19:27 GMT</pubDate><source url="https://m.ekn.kr">에너지경제신문</source></item>
<item><title>제목만 있고 링크 없음</title></item>
</channel></rss>`;

describe("parseRss", () => {
  it("reads title, link, source and publish time", () => {
    expect(parseRss(rss)).toEqual([
      {
        title: "[단독] 삼성전자 “로봇팀” 꾸렸다 & 확대",
        url: "https://news.google.com/rss/articles/AAA?oc=5",
        source: "전자신문",
        publishedAt: "2026-11-26T07:00:00.000Z",
      },
      {
        title: "215조 쥔 삼성전자",
        url: "https://news.google.com/rss/articles/BBB?oc=5",
        source: "에너지경제신문",
        publishedAt: "2026-11-30T16:19:27.000Z",
      },
    ]);
  });
});

describe("helpers", () => {
  it("strips only a matching source suffix", () => {
    expect(stripSourceSuffix("A - B - 한겨레", "한겨레")).toBe("A - B");
    expect(stripSourceSuffix("A - B", "한겨레")).toBe("A - B");
    expect(stripSourceSuffix("A - B", null)).toBe("A - B");
  });
  it("quotes the name and limits the period", () => {
    expect(googleNewsQuery("LG전자", 7)).toBe('"LG전자" when:7d');
    expect(googleNewsQuery("NAVER", 7)).toBe('("NAVER" OR "네이버") when:7d');
  });
  it("adds the names articles actually use", () => {
    expect(newsTerms("하나금융지주")).toEqual(["하나금융지주", "하나금융"]);
    expect(newsTerms("SK")).not.toContain("SK");
  });
  it("converts to the KST calendar date", () => {
    expect(kstDate("2026-11-30T16:19:27.000Z")).toBe("2026-12-01");
  });
});

describe("toNewsRows", () => {
  const item = (title: string, publishedAt: string | null, url = title): NewsItem => ({ title, url, source: null, publishedAt });

  it("keeps titles naming the stock, newest first, without duplicate titles", () => {
    const rows = toNewsRows(
      "005930",
      "삼성전자",
      [
        item("삼성전자 실적 발표", "2026-11-28T00:00:00.000Z", "u1"),
        item("반도체 업황 전망", "2026-11-30T00:00:00.000Z", "u2"),
        item("삼성전자 신고가", "2026-11-30T16:00:00.000Z", "u3"),
        item("삼성전자  실적 발표", "2026-11-27T00:00:00.000Z", "u4"),
      ],
      10,
      "2026-12-02",
    );
    expect(rows.map((r) => [r.url, r.date])).toEqual([
      ["u3", "2026-12-01"],
      ["u1", "2026-11-28"],
    ]);
  });
  it("matches aliases and skips group-wide SK articles", () => {
    const rows = toNewsRows("034730", "SK", [item("SK하이닉스 강세", null, "a"), item("SK㈜ 자사주 소각", null, "b")], 10, "2026-12-02");
    expect(rows.map((r) => r.url)).toEqual(["b"]);
    expect(toNewsRows("035420", "NAVER", [item("네이버 AI 매출", null)], 10, "2026-12-02")).toHaveLength(1);
  });
  it("respects the limit and falls back to today without a date", () => {
    const rows = toNewsRows("005930", "삼성전자", [item("삼성전자 A", null), item("삼성전자 B", null)], 1, "2026-12-02");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ date: "2026-12-02", published_at: null });
  });
});
