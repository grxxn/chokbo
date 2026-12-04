import { createHash, timingSafeEqual } from "node:crypto";

const sha256 = (s: string) => createHash("sha256").update(s).digest();

/**
 * Vercel Cron 은 `Authorization: Bearer <CRON_SECRET>` 헤더를 붙여 부른다.
 * 비밀값이 비어 있으면 누구도 통과시키지 않는다. 길이가 새지 않게 해시끼리 비교한다.
 */
export function isCronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  return timingSafeEqual(sha256(header), sha256(`Bearer ${secret}`));
}
