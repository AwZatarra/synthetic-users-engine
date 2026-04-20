import OpenAI from "openai";
import { env } from "../../shared/config.js";
import { AppError } from "../../shared/errors.js";
import type { SyntheticUserProfile } from "../agent/agent.types.js";
import type { RunStepRecord } from "../run/run.types.js";
import type { UiStateSnapshot } from "../state/state.types.js";
import type { AgentDecision } from "./llm.types.js";
import { agentDecisionJsonSchema, agentDecisionSchema } from "./decision.schema.js";

export interface GenerateDecisionInput {
  profile: SyntheticUserProfile;
  objective: string;
  uiState: UiStateSnapshot;
  recentSteps: RunStepRecord[];
}

export class DecisionEngineService {
  private readonly client: OpenAI | null;

  constructor() {
    this.client = env.OPENAI_API_KEY
      ? new OpenAI({ apiKey: env.OPENAI_API_KEY })
      : null;
  }

  async generateNextDecision(input: GenerateDecisionInput): Promise<AgentDecision> {
    if (!this.client) {
      throw new AppError("OPENAI_API_KEY is missing", {
        statusCode: 500,
        code: "OPENAI_API_KEY_MISSING",
      });
    }

    const developerPrompt = [
      "You are the decision engine of a synthetic user simulation system.",
      "You must behave like a plausible human user, not a robotic script.",
      "Do not invent UI elements that are not present in the provided visible state.",
      "Do not always choose the ideal path.",
      "You may explore, hesitate, wait, stop, or make a small mistake if plausible for the profile.",
      "If confidence is low, reflect that in the confidence field.",
      "Keep thought concise and operational.",
      "Return only data matching the required JSON schema.",
      "Rules for actions:",
      "- click: use when a visible clickable target exists",
      "- type: use when an input-like target is visible and typing is plausible",
      "- navigate: use only when explicitly reasonable, such as a direct URL move",
      "- wait: use when the best next action is to pause or observe",
      "- back: use when going back is plausible",
      "- stop: use when the user would abandon, the goal seems completed, or no sensible action remains",
    ].join("\n");

    const userPrompt = JSON.stringify(
      {
        objective: input.objective,
        profile: input.profile,
        uiState: input.uiState,
        recentSteps: input.recentSteps.map((step) => ({
          stepNumber: step.stepNumber,
          thought: step.thought,
          actionType: step.actionType,
          actionTarget: step.actionTarget,
          actionValue: step.actionValue,
          confidence: step.confidence,
          status: step.status,
          errorMessage: step.errorMessage,
          url: step.url,
        })),
      },
      null,
      2,
    );

    const completion = await this.client.chat.completions.create({
      model: env.OPENAI_MODEL,
      messages: [
        {
          role: "developer",
          content: developerPrompt,
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: agentDecisionJsonSchema,
      },
    });

    const choice = completion.choices[0];
    const message = choice?.message;

    if (!message) {
      throw new AppError("OpenAI returned no message", {
        statusCode: 502,
        code: "OPENAI_EMPTY_RESPONSE",
      });
    }

    if ("refusal" in message && message.refusal) {
      throw new AppError("OpenAI refused to generate a decision", {
        statusCode: 502,
        code: "OPENAI_DECISION_REFUSED",
        details: {
          refusal: message.refusal,
        },
      });
    }

    const rawContent = message.content;
    if (!rawContent) {
      throw new AppError("OpenAI returned empty content", {
        statusCode: 502,
        code: "OPENAI_EMPTY_CONTENT",
      });
    }

    const parsed = JSON.parse(rawContent);
    return agentDecisionSchema.parse(parsed);
  }
}

export const decisionEngineService = new DecisionEngineService();