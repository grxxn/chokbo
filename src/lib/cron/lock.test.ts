import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { withBatchLock } = await import("./lock");

/** batch_lock 테이블과 두 SQL 함수를 흉내 내는 가짜 DB */
function fakeDb(now = () => Date.now()) {
  const rows = new Map<string, { holder: string; until: number }>();
  const rpc = vi.fn(async (fn: string, a: { p_name: string; p_holder: string; p_seconds?: number }) => {
    if (fn === "try_batch_lock") {
      const cur = rows.get(a.p_name);
      if (cur && cur.until >= now()) return { data: false, error: null };
      rows.set(a.p_name, { holder: a.p_holder, until: now() + (a.p_seconds ?? 0) * 1000 });
      return { data: true, error: null };
    }
    if (rows.get(a.p_name)?.holder === a.p_holder) rows.delete(a.p_name);
    return { data: null, error: null };
  });
  return { db: { rpc } as unknown as SupabaseClient, rows, rpc };
}

describe("withBatchLock", () => {
  it("겹친 호출은 실행하지 않고 locked 를 돌려준다", async () => {
    const { db } = fakeDb();
    let release!: () => void;
    const first = withBatchLock(db, "daily", 330, () => new Promise<string>((r) => (release = () => r("done"))));
    await vi.waitFor(() => expect(release).toBeTypeOf("function"));

    const work = vi.fn(async () => "again");
    expect(await withBatchLock(db, "daily", 330, work)).toEqual({ locked: true });
    expect(work).not.toHaveBeenCalled();

    release();
    expect(await first).toEqual({ locked: false, value: "done" });
  });

  it("끝나면 잠금을 풀어 다음 호출이 돌 수 있다", async () => {
    const { db, rows } = fakeDb();
    await withBatchLock(db, "daily", 330, async () => 1);
    expect(rows.size).toBe(0);
    expect(await withBatchLock(db, "daily", 330, async () => 2)).toEqual({ locked: false, value: 2 });
  });

  it("작업이 실패해도 잠금을 풀고 오류를 그대로 던진다", async () => {
    const { db, rows } = fakeDb();
    await expect(
      withBatchLock(db, "daily", 330, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(rows.size).toBe(0);
  });

  it("만료된 잠금은 다시 잡을 수 있다 (강제 종료 대비)", async () => {
    let t = 0;
    const { db, rows } = fakeDb(() => t);
    rows.set("daily", { holder: "죽은 실행", until: 1000 });
    expect(await withBatchLock(db, "daily", 330, async () => "x")).toEqual({ locked: true });
    t = 2000;
    expect(await withBatchLock(db, "daily", 330, async () => "x")).toEqual({ locked: false, value: "x" });
  });

  it("DB 오류면 실행하지 않고 던진다", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { message: "function not found" } }));
    const work = vi.fn(async () => 1);
    await expect(withBatchLock({ rpc } as unknown as SupabaseClient, "daily", 330, work)).rejects.toThrow("function not found");
    expect(work).not.toHaveBeenCalled();
  });
});
