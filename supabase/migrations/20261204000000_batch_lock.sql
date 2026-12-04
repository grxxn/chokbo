-- 배치 잠금: 크론 호출이 겹쳐도 한 번에 하나만 돌게 한다 (같은 리포트를 두 번 쓰는 요금 낭비 방지)
-- locked_until 이 지나면 잠금이 풀린 것으로 본다. 함수가 강제 종료돼도 다음 실행이 막히지 않는다
create table public.batch_lock (
  name          text primary key,
  holder        text not null,
  locked_until  timestamptz not null
);

-- 정책 없음 → service_role 만 접근
alter table public.batch_lock enable row level security;

-- 잠금 잡기: 비어 있거나 만료됐을 때만 내 것으로 바꾼다. 한 문장이라 동시에 불려도 하나만 성공한다
create function public.try_batch_lock(p_name text, p_holder text, p_seconds integer)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  with got as (
    insert into public.batch_lock as l (name, holder, locked_until)
    values (p_name, p_holder, now() + make_interval(secs => p_seconds))
    on conflict (name) do update
      set holder = excluded.holder, locked_until = excluded.locked_until
      where l.locked_until < now()
    returning 1
  )
  select exists (select 1 from got);
$$;

-- 잠금 풀기: 내가 잡은 잠금만 지운다
create function public.release_batch_lock(p_name text, p_holder text)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.batch_lock where name = p_name and holder = p_holder;
$$;

revoke all on function public.try_batch_lock(text, text, integer) from public, anon, authenticated;
revoke all on function public.release_batch_lock(text, text) from public, anon, authenticated;
grant execute on function public.try_batch_lock(text, text, integer) to service_role;
grant execute on function public.release_batch_lock(text, text) to service_role;
