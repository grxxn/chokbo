-- 업종 코드 (OpenDART 기업개황 induty_code, 한국표준산업분류 KSIC)
-- 홈 "업종별 분위기"에서 쉬운 업종명으로 묶는다 (src/lib/view/sector.ts). ETF 는 비워 둔다
alter table public.stocks
  add column induty_code text check (induty_code ~ '^[0-9]{1,5}$');
