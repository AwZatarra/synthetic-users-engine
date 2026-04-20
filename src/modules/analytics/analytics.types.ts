import type { RunFinalSummary } from "../llm/llm.types.js";

export interface RunAnalyticsRecord {
  runId: string;
  summary?: RunFinalSummary;
  totalSteps: number;
  totalErrors: number;
  durationMs?: number;
}