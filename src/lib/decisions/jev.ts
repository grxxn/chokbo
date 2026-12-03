import "server-only";
import { buildRequest, parseResponse, type SystemOneResponse } from "./questions";
import type { DecisionEngine, DecisionInput, DecisionResult } from "./types";

const ENDPOINT = "https://api.typesafe.ai/v1/systemone";
/** 버전을 고정한다. 확신도 기준값은 버전마다 다시 맞춰야 하기 때문 (jev-latest 는 새 버전이 나오면 바뀜) */
export const DEFAULT_JEV_MODEL = "jev-1.14.0";
const MAX_RETRIES = 3;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class JevError extends Error {
  constructor(
    readonly status: number,
    detail: string,
  ) {
    super(`Jev HTTP ${status}: ${detail}`);
    this.name = "JevError";
  }
}

export function createJevEngine(
  apiKey = process.env.TYPESAFE_API_KEY,
  model = process.env.JEV_MODEL_ID || DEFAULT_JEV_MODEL,
): DecisionEngine {
  if (!apiKey) throw new Error("Missing environment variable: TYPESAFE_API_KEY");

  async function call(body: unknown): Promise<SystemOneResponse> {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      if (res.ok) return (await res.json()) as SystemOneResponse;

      // 429(요청 한도), 529(과부하)는 잠시 뒤 다시 시도
      if ((res.status === 429 || res.status === 529) && attempt < MAX_RETRIES) {
        const after = Number(res.headers.get("retry-after"));
        await sleep(Number.isFinite(after) && after > 0 ? after * 1000 : 1000 * 2 ** attempt);
        continue;
      }
      throw new JevError(res.status, (await res.text()).slice(0, 500));
    }
  }

  return {
    name: model,
    async decide(input: DecisionInput): Promise<DecisionResult> {
      const request = buildRequest(input);
      const started = performance.now();
      const response = await call({ model, ...request });
      const latency = Math.round(performance.now() - started);
      return parseResponse(input, request, response, latency);
    },
  };
}
