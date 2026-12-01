-- 배치 대상 종목 표시 (처음엔 시가총액 상위 30개)
alter table public.stocks
  add column tracked boolean not null default false;

create index stocks_tracked_idx on public.stocks (code) where tracked;
