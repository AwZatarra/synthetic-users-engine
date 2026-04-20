import type {
  DecisionActionType,
  IssueSeverity,
  IssueType,
  StopReason,
} from "../../shared/types.js";

export interface AgentDecision {
  thought: string;
  goal: string;
  confidence: number;
  action: {
    type: DecisionActionType;
    target: string;
    value: string;
    reason: string;
  };
}

export interface DetectedIssue {
  type: IssueType;
  severity: IssueSeverity;
  title: string;
  description: string;
  step: number;
  url: string;
}

export interface RunFinalSummary {
  summary: string;
  objective_completed: boolean;
  stop_reason: StopReason;
  issues_found: DetectedIssue[];
  metrics: {
    steps: number;
    errors: number;
    duration_ms: number;
  };
}