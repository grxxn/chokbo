import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * DB 잠금으로 한 번에 하나만 실행한다 (supabase/migrations/*_batch_lock.sql).
 * 이미 누가 잡고 있으면 fn 을 실행하지 않고 { locked: true } 를 돌려준다.
 * 함수가 강제 종료돼도 seconds 가 지나면 잠금이 풀린다.
 */
export async function withBatchLock<T>(
  db: SupabaseClient,
  name: string,
  seconds: number,
  fn: () => Promise<T>,
  holder: string = randomUUID(),
): Promise<{ locked: true } | { locked: false; value: T }> {
  const got = await db.rpc("try_batch_lock", { p_name: name, p_holder: holder, p_seconds: seconds });
  if (got.error) throw new Error(`batch lock: ${got.error.message}`);
  if (got.data !== true) return { locked: true };

  try {
    return { locked: false, value: await fn() };
  } finally {
    await releaseBatchLock(db, name, holder);
  }
}

/** 내가 잡은 잠금을 푼다. 실패해도 만료 시각이 지나면 풀리니 오류는 기록만 한다 */
export async function releaseBatchLock(db: SupabaseClient, name: string, holder: string) {
  const released = await db.rpc("release_batch_lock", { p_name: name, p_holder: holder });
  if (released.error) console.error(`[cron] release lock: ${released.error.message}`);
}
