import type { SignalKey } from "@/lib/view/format";
import { EFFECTS, PALETTE, SPRITES, type Mood } from "./chokiSprites";

export type { Mood };

/** 참고 신호마다 촉이 표정 */
export const SIGNAL_MOOD: Record<SignalKey, Mood> = {
  add: "happy",
  hold: "calm",
  reduce: "worried",
  held: "unsure",
  none: "calm",
};

const SIZE = 24;

/** 같은 색이 이어진 칸을 한 사각형으로 묶어 SVG 요소 수를 줄인다 */
function rects(rows: readonly string[]) {
  const out: { x: number; y: number; w: number; fill: string }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === ch) w++;
      out.push({ x, y, w, fill: PALETTE[ch] });
      x += w;
    }
  });
  return out;
}

const CACHE = new Map<string, ReturnType<typeof rects>>();

function spriteRects(mood: Mood, effects: boolean) {
  const key = `${mood}:${effects}`;
  let r = CACHE.get(key);
  if (!r) {
    const rows = SPRITES[mood].map((s) => s.split(""));
    if (effects) for (const [y, x, ch] of EFFECTS[mood]) rows[y][x] = ch;
    r = rects(rows.map((cells) => cells.join("")));
    CACHE.set(key, r);
  }
  return r;
}

/**
 * 촉보 기자 촉이. label 이 없으면 장식으로 보고 스크린리더에서 숨긴다.
 * effects: 머리 옆 느낌표·물음표 같은 효과 (작은 크기에서는 끄는 편이 깔끔하다)
 */
export function Choki({
  mood = "default",
  size = 64,
  effects = true,
  label,
  className = "",
}: {
  mood?: Mood;
  size?: number;
  effects?: boolean;
  label?: string;
  className?: string;
}) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={`block shrink-0 ${className}`}
      {...a11y}
    >
      {spriteRects(mood, effects).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}
