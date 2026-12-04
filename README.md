# 촉보 (chokbo)

하루 한 번 나오는 직감형 주식 **참고** 리포트. 투자 권유가 아닙니다.
기획과 작업 순서는 [PLAN.md](PLAN.md)를 보세요.

## 스택

Next.js (App Router) · Supabase (Postgres) · Vercel Cron · pnpm

## 로컬 실행

```bash
pnpm install
cp .env.example .env.local   # 값 채우기
pnpm dev
```

모든 키는 서버 전용입니다. `NEXT_PUBLIC_` 접두사를 붙이지 마세요.

## DB 마이그레이션

스키마는 [`supabase/migrations/`](supabase/migrations)에 있습니다.

**방법 A: SQL Editor (CLI 없이)**
Supabase 대시보드 → SQL Editor에 마이그레이션 파일 내용을 붙여 넣고 실행합니다. 파일 이름 순서대로 한 번씩만 실행하세요.

**방법 B: Supabase CLI**

```bash
pnpm dlx supabase login
pnpm dlx supabase link --project-ref <프로젝트 ref>
pnpm dlx supabase db push
```

### 테이블 요약

| 테이블 | 키 | 쓰기 | 읽기 |
| --- | --- | --- | --- |
| `stocks` | code | 배치 | 누구나 |
| `daily_prices` | (code, date) | 배치 | 누구나 |
| `indicators` | (code, date) | 배치 | 누구나 |
| `jev_decisions` | (code, date, question_key) | 배치 | 누구나 |
| `reports` | (scope, date) | 배치 | 누구나 |
| `filings` | rcept_no | 배치 | 누구나 |
| `news` | (code, url) | 배치 | 누구나 |
| `watchlist` | (user_id, code) | 본인 | 본인 |
| `batch_runs` | (date, step) | 배치 | 배치만 |
| `batch_lock` | name | 배치 | 배치만 (크론 실행이 겹치지 않게 잡는 잠금) |

배치는 `SUPABASE_SERVICE_ROLE_KEY`(RLS 우회)로 upsert하고, 페이지는 `SUPABASE_ANON_KEY`로 읽기만 합니다.
