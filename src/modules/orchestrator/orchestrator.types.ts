import type { AgentDecision, RunFinalSummary } from "../llm/llm.types.js";
import type { UiStateSnapshot } from "../state/state.types.js";

export interface OrchestrationStepContext {
  stepNumber: number;
  objective: string;
  currentUrl: string;
  uiState: UiStateSnapshot;
  recentDecisions: AgentDecision[];
}

export interface OrchestrationStepResult {
  decision: AgentDecision;
  summary?: RunFinalSummary;
}