/** 최근 본 종목 (브라우저 localStorage). 서버에는 저장하지 않는다 */
export interface RecentStock {
  code: string;
  name: string;
}

const KEY = "chokbo:recent";
const MAX = 6;

export function readRecent(): RecentStock[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x?.code === "string" && typeof x?.name === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecent(s: RecentStock) {
  const next = [s, ...readRecent().filter((x) => x.code !== s.code)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장 공간이 막혀 있으면 기록하지 않는다
  }
}
