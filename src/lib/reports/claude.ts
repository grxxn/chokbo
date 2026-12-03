import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { REPORT_SCHEMA, type ReportOutput } from "./prompt";

export const REPORT_MODEL = "claude-opus-5-5";
/** 리포트는 입력을 요약·설명하는 일이라 기본 effort(medium)로 충분하다 */
const EFFORT = "medium";

export interface ReportUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface ReportWriter {
  write(system: string, user: string): Promise<{ output: ReportOutput; model: string; usage: ReportUsage }>;
}

export class ReportRefusedError extends Error {
  constructor(category: string | null) {
    super(`Claude declined to write the report (${category ?? "no category"})`);
    this.name = "ReportRefusedError";
  }
}

export function createClaudeWriter(model = REPORT_MODEL): ReportWriter {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Missing environment variable: ANTHROPIC_API_KEY");
  const client = new Anthropic();

  return {
    async write(system, user) {
      const response = await client.beta.messages.parse({
        model,
        max_tokens: 16000,
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort: EFFORT, format: betaZodOutputFormat(REPORT_SCHEMA) },
        // 안전 분류기가 요청을 거절하면 같은 호출 안에서 대체 모델로 다시 시도한다
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });

      if (response.stop_reason === "refusal") {
        throw new ReportRefusedError(response.stop_details?.category ?? null);
      }
      if (response.stop_reason === "max_tokens") throw new Error("Claude report hit max_tokens");
      if (!response.parsed_output) throw new Error("Claude report did not match the schema");

      return {
        output: response.parsed_output,
        model: response.model,
        usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens },
      };
    },
  };
}
