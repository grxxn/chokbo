import { revalidateTag } from "next/cache";
import { runDaily } from "@/lib/collect/daily";
import { isCronAuthorized } from "@/lib/cron/auth";
import { withBatchLock } from "@/lib/cron/lock";
import { DATA_TAG } from "@/lib/data/queries";
import { createJevEngine } from "@/lib/decisions/jev";
import { createClaudeWriter } from "@/lib/reports/claude";
import { createAdminClient } from "@/lib/supabase/server";

/** Vercel 함수 최대 실행 시간(초). Hobby 요금제 상한이 300초다 */
export const maxDuration = 300;
/** 마지막 종목 하나(Jev·Claude 호출)가 끝날 여유를 남기고 새 종목 시작을 멈춘다 */
const BUDGET_MS = 220_000;
/** 잠금 유지 시간(초). 최대 실행 시간보다 길게 잡아, 강제 종료돼도 다음 시 실행 전에는 풀린다 */
const LOCK_SECONDS = maxDuration + 30;

/**
 * 하루 배치. Vercel Cron 이 평일 오후에 여러 번 부른다 (vercel.json).
 * 한 번에 다 못 끝내면 다음 호출이 남은 종목부터 이어서 한다.
 * 앞 실행이 아직 돌고 있으면 겹쳐 돌지 않고 바로 끝낸다.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const started = Date.now();
  const logs: string[] = [];
  const log = (msg: string) => {
    logs.push(msg);
    console.log(`[cron] ${msg}`);
  };
  const db = createAdminClient();

  try {
    const run = await withBatchLock(db, "daily", LOCK_SECONDS, async () => {
      try {
        return await runDaily(
          db,
          { deadline: started + BUDGET_MS, engine: createJevEngine, writer: createClaudeWriter },
          log,
        );
      } finally {
        // 일부만 저장됐어도 새 데이터가 있으니 캐시를 바로 버린다. 다음 방문은 예전 화면 대신 새 데이터로 그린다
        revalidateTag(DATA_TAG, { expire: 0 });
      }
    });
    if (run.locked) {
      log("다른 실행이 아직 돌고 있어서 이번 호출은 건너뜁니다");
      return Response.json({ ok: true, skipped: "locked", ms: Date.now() - started, logs });
    }
    return Response.json({ ok: true, ...run.value, ms: Date.now() - started, logs });
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`[cron] 실패: ${error}`);
    return Response.json({ ok: false, error, ms: Date.now() - started, logs }, { status: 500 });
  }
}
