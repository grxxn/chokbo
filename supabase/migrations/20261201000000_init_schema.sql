-- 촉보 초기 스키마
-- 원칙: 배치가 하루 1회 계산해서 저장하고, 페이지는 조회만 한다.
-- 모든 배치 결과는 자연키 UNIQUE + upsert 로 멱등하게 저장한다.
-- 쓰기는 service_role(배치)만 한다. RLS 가 켜져 있으면 service_role 은 우회한다.

-- ---------------------------------------------------------------
-- 공통: updated_at 자동 갱신
-- ---------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------
-- stocks: 종목 마스터 (KRX상장종목정보 + OpenDART corpCode 매핑)
-- ---------------------------------------------------------------
create table public.stocks (
  code            text primary key check (code ~ '^[0-9A-Z]{6}$'), -- 단축코드
  name            text not null,
  market          text not null check (market in ('KOSPI', 'KOSDAQ', 'KONEX')),
  isin            text unique,
  corp_name       text,                                              -- 법인명
  dart_corp_code  text unique check (dart_corp_code ~ '^[0-9]{8}$'), -- OpenDART corp_code
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index stocks_name_idx on public.stocks (name);

create trigger stocks_set_updated_at
  before update on public.stocks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- daily_prices: 일별 시세 (원 단위 정수)
-- ---------------------------------------------------------------
create table public.daily_prices (
  code        text not null references public.stocks (code) on delete cascade,
  date        date not null,
  open        bigint not null check (open >= 0),
  high        bigint not null check (high >= 0),
  low         bigint not null check (low >= 0),
  close       bigint not null check (close >= 0),
  volume      bigint not null check (volume >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (code, date)
);

create trigger daily_prices_set_updated_at
  before update on public.daily_prices
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- indicators: 코드가 계산한 지표 + Jev 에 넘길 문장
-- ---------------------------------------------------------------
create table public.indicators (
  code            text not null references public.stocks (code) on delete cascade,
  date            date not null,
  ma20            numeric,
  ma60            numeric,
  rsi14           numeric check (rsi14 between 0 and 100),
  vol_ratio       numeric check (vol_ratio >= 0),  -- 20일 평균 거래량 대비 배수
  from_52w_high   numeric,                         -- 52주 고점 대비 비율 (-0.08 = -8%)
  jev_input_text  text[] not null default '{}',    -- Jev 입력 문장 목록 (화면에 그대로 노출)
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (code, date)
);

create trigger indicators_set_updated_at
  before update on public.indicators
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- jev_decisions: 판단 모델 결과 (질문 1개 = 1행)
-- engine 컬럼으로 Jev 외 다른 판단 모델로 교체/비교 가능
-- raw_response 를 보관해 기준값을 바꿔도 재호출 없이 재계산
-- ---------------------------------------------------------------
create table public.jev_decisions (
  code           text not null references public.stocks (code) on delete cascade,
  date           date not null,
  question_key   text not null,  -- 예: trend, opinion, filing_negative, news_positive, volatility_risk
  question_type  text not null check (question_type in ('choice', 'noul', 'score')),
  engine         text not null default 'jev',  -- 예: jev-1.14, claude-haiku
  answer         text,                          -- choice: 선택지, score: 레벨, noul: null 가능
  probabilities  jsonb not null default '{}'::jsonb,
  confidence     numeric check (confidence between 0 and 1),
  raw_response   jsonb,
  latency_ms     integer check (latency_ms >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (code, date, question_key)
);

create index jev_decisions_date_idx on public.jev_decisions (date);

create trigger jev_decisions_set_updated_at
  before update on public.jev_decisions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- reports: Claude 리포트 (scope = 'market' 또는 종목코드)
-- ---------------------------------------------------------------
create table public.reports (
  scope       text not null check (scope = 'market' or scope ~ '^[0-9A-Z]{6}$'),
  date        date not null,
  summary     text not null,
  reasons     text,
  risks       text,
  keywords    text[] not null default '{}',  -- 홈 "시장 상황 정리" 키워드 태그
  model       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (scope, date)
);

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- filings: OpenDART 공시 (rcept_no 가 공시 고유번호)
-- ---------------------------------------------------------------
create table public.filings (
  rcept_no              text primary key check (rcept_no ~ '^[0-9]{14}$'),
  code                  text not null references public.stocks (code) on delete cascade,
  date                  date not null,
  title                 text not null,
  url                   text not null,
  jev_is_negative_prob  numeric check (jev_is_negative_prob between 0 and 1),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index filings_code_date_idx on public.filings (code, date desc);

create trigger filings_set_updated_at
  before update on public.filings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- news: 뉴스 헤드라인 (같은 기사는 종목별로 1회만)
-- ---------------------------------------------------------------
create table public.news (
  id                 bigint generated always as identity primary key,
  code               text not null references public.stocks (code) on delete cascade,
  date               date not null,
  published_at       timestamptz,
  title              text not null,
  url                text not null,
  jev_positive_prob  numeric check (jev_positive_prob between 0 and 1),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (code, url)
);

create index news_code_date_idx on public.news (code, date desc);

create trigger news_set_updated_at
  before update on public.news
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- watchlist: 관심 종목 (Supabase Auth 사용자별)
-- ---------------------------------------------------------------
create table public.watchlist (
  user_id     uuid not null references auth.users (id) on delete cascade,
  code        text not null references public.stocks (code) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, code)
);

create index watchlist_code_idx on public.watchlist (code);

-- ---------------------------------------------------------------
-- batch_runs: 배치 단계별 실행 기록 (실패한 단계만 재실행하기 위함)
-- ---------------------------------------------------------------
create table public.batch_runs (
  date         date not null,
  step         text not null check (step in ('collect', 'indicators', 'decisions', 'reports')),
  status       text not null check (status in ('running', 'succeeded', 'failed')),
  error        text,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  primary key (date, step)
);

-- ---------------------------------------------------------------
-- RLS
-- 시장·종목 데이터: 누구나 읽기 (쓰기 정책 없음 → service_role 만 쓰기)
-- watchlist: 로그인 사용자 본인 행만
-- batch_runs: 정책 없음 → service_role 만 접근
-- ---------------------------------------------------------------
alter table public.stocks        enable row level security;
alter table public.daily_prices  enable row level security;
alter table public.indicators    enable row level security;
alter table public.jev_decisions enable row level security;
alter table public.reports       enable row level security;
alter table public.filings       enable row level security;
alter table public.news          enable row level security;
alter table public.watchlist     enable row level security;
alter table public.batch_runs    enable row level security;

create policy "public read" on public.stocks        for select to anon, authenticated using (true);
create policy "public read" on public.daily_prices  for select to anon, authenticated using (true);
create policy "public read" on public.indicators    for select to anon, authenticated using (true);
create policy "public read" on public.jev_decisions for select to anon, authenticated using (true);
create policy "public read" on public.reports       for select to anon, authenticated using (true);
create policy "public read" on public.filings       for select to anon, authenticated using (true);
create policy "public read" on public.news          for select to anon, authenticated using (true);

create policy "own rows select" on public.watchlist
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows insert" on public.watchlist
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows delete" on public.watchlist
  for delete to authenticated using ((select auth.uid()) = user_id);
