import OpenAI from "openai";
import { env } from "../../shared/config.js";
import { AppError } from "../../shared/errors.js";
import type { RunRecord } from "../run/run.types.js";
import type { Simulation } from "../simulation/simulation.types.js";
import type { RunFinalSummary } from "./llm.types.js";
import { runFinalSummaryJsonSchema, runFinalSummarySchema } from "./summary.schema.js";

export class SummaryEngineService {
  private readonly client: OpenAI | null;

  constructor() {
    this.client = env.OPENAI_API_KEY
      ? new OpenAI({ apiKey: env.OPENAI_API_KEY })
      : null;
  }

  async generateRunSummary(input: {
    run: RunRecord;
    simulation: Simulation;
    stopReason: "goal_completed" | "blocked" | "max_steps" | "fatal_error" | "abandoned";
    durationMs: number;
  }): Promise<RunFinalSummary> {
    if (!this.client) {
      const errorCount = input.run.steps.filter((step) => step.status === "failed").length;

      return {
        summary: `Run finished with stop reason '${input.stopReason}'. Objective: ${input.simulation.objective}.`,
        objective_completed: input.stopReason === "goal_completed",
        stop_reason: input.stopReason,
        issues_found: [],
        metrics: {
          steps: input.run.steps.length,
          errors: errorCount,
          duration_ms: input.durationMs,
        },
      };
    }

    const developerPrompt = [
      "You summarize the result of a synthetic user run.",
      "Return only JSON that matches the required schema.",
      "Be concise, concrete, and operational.",
      "Only report issues that are plausible from the run history and visible state transitions.",
      "If no clear issue is present, return an empty issues_found array.",
    ].join("\n");

    const userPrompt = JSON.stringify(
      {
        simulation: {
          name: input.simulation.name,
          objective: input.simulation.objective,
          targetUrl: input.simulation.targetUrl,
          profile: input.simulation.profile,
        },
        run: {
          id: input.run.id,
          status: input.run.status,
          startedAt: input.run.startedAt,
          finishedAt: input.run.finishedAt,
          stopReason: input.stopReason,
          steps: input.run.steps,
        },
        durationMs: input.durationMs,
      },
      null,
      2,
    );

    const completion = await this.client.chat.completions.create({
      model: env.OPENAI_MODEL,
      messages: [
        { role: "developer", content: developerPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: {
        type: "json_schema",
        json_schema: runFinalSummaryJsonSchema,
      },
    });

    const message = completion.choices[0]?.message;
    if (!message?.content) {
      throw new AppError("OpenAI returned empty summary content", {
        statusCode: 502,
        code: "OPENAI_EMPTY_SUMMARY_CONTENT",
      });
    }

    const parsed = JSON.parse(message.content);
    return runFinalSummarySchema.parse(parsed);
  }
}

export const summaryEngineService = new SummaryEngineService();