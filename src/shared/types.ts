export type EntityId = string;
export type ISODateString = string;

export type StopReason =
  | "goal_completed"
  | "blocked"
  | "max_steps"
  | "fatal_error"
  | "abandoned";

export type IssueType = "bug" | "ux" | "blocker" | "inconsistency" | "performance";
export type IssueSeverity = "low" | "medium" | "high";

export type RunStatus =
  | "pending"
  | "running"
  | "completed"
  | "blocked"
  | "failed"
  | "abandoned";

export type DecisionActionType = "click" | "type" | "navigate" | "wait" | "back" | "stop";