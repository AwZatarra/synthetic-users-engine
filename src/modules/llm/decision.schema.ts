import { z } from "zod";

export const agentDecisionSchema = z.object({
  thought: z.string().min(1),
  goal: z.string().min(1),
  confidence: z.number().min(0).max(1),
  action: z.object({
    type: z.enum(["click", "type", "navigate", "wait", "back", "stop"]),
    target: z.string(),
    value: z.string(),
    reason: z.string().min(1),
  }),
});

export type AgentDecisionOutput = z.infer<typeof agentDecisionSchema>;

export const agentDecisionJsonSchema = {
  name: "synthetic_user_decision",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["thought", "goal", "confidence", "action"],
    properties: {
      thought: {
        type: "string",
      },
      goal: {
        type: "string",
      },
      confidence: {
        type: "number",
        minimum: 0,
        maximum: 1,
      },
      action: {
        type: "object",
        additionalProperties: false,
        required: ["type", "target", "value", "reason"],
        properties: {
          type: {
            type: "string",
            enum: ["click", "type", "navigate", "wait", "back", "stop"],
          },
          target: {
            type: "string",
          },
          value: {
            type: "string",
          },
          reason: {
            type: "string",
          },
        },
      },
    },
  },
} as const;