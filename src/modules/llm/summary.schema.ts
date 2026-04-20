import { z } from "zod";

export const runFinalSummarySchema = z.object({
  summary: z.string().min(1),
  objective_completed: z.boolean(),
  stop_reason: z.enum(["goal_completed", "blocked", "max_steps", "fatal_error", "abandoned"]),
  issues_found: z.array(
    z.object({
      type: z.enum(["bug", "ux", "blocker", "inconsistency", "performance"]),
      severity: z.enum(["low", "medium", "high"]),
      title: z.string().min(1),
      description: z.string().min(1),
      step: z.number().int().min(0),
      url: z.string(),
    }),
  ),
  metrics: z.object({
    steps: z.number().int().min(0),
    errors: z.number().int().min(0),
    duration_ms: z.number().int().min(0),
  }),
});

export const runFinalSummaryJsonSchema = {
  name: "synthetic_user_run_summary",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["summary", "objective_completed", "stop_reason", "issues_found", "metrics"],
    properties: {
      summary: { type: "string" },
      objective_completed: { type: "boolean" },
      stop_reason: {
        type: "string",
        enum: ["goal_completed", "blocked", "max_steps", "fatal_error", "abandoned"],
      },
      issues_found: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "severity", "title", "description", "step", "url"],
          properties: {
            type: {
              type: "string",
              enum: ["bug", "ux", "blocker", "inconsistency", "performance"],
            },
            severity: {
              type: "string",
              enum: ["low", "medium", "high"],
            },
            title: { type: "string" },
            description: { type: "string" },
            step: { type: "integer", minimum: 0 },
            url: { type: "string" },
          },
        },
      },
      metrics: {
        type: "object",
        additionalProperties: false,
        required: ["steps", "errors", "duration_ms"],
        properties: {
          steps: { type: "integer", minimum: 0 },
          errors: { type: "integer", minimum: 0 },
          duration_ms: { type: "integer", minimum: 0 },
        },
      },
    },
  },
} as const;

export type RunFinalSummaryOutput = z.infer<typeof runFinalSummarySchema>;