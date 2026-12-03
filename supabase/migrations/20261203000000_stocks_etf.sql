-- 국내 상장 ETF (해외주식 ETF) 수집
-- kind: 주식(stock) / ETF(etf). ETF 도 유가증권시장(KOSPI)에 상장되므로 market 은 그대로 쓴다
alter table public.stocks
  add column kind text not null default 'stock' check (kind in ('stock', 'etf')),
  add column underlying_index text;  -- ETF 기초지수명 (예: S&P 500)

create index stocks_kind_tracked_idx on public.stocks (kind) where tracked;
