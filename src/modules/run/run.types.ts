import type { EntityId, ISODateString, RunStatus, StopReason } from "../../shared/types.js";
import type { RunFinalSummary } from "../llm/llm.types.js";

export interface RunStepRecord {
  stepNumber: number;
  url?: string;
  thought?: string;
  actionType?: string;
  actionTarget?: string;
  actionValue?: string;
  confidence?: number;
  status: "pending" | "executed" | "failed";
  errorMessage?: string;
  screenshotPath?: string;
  createdAt: ISODateString;
  updatedAt?: ISODateString;
}

export interface RunRecord {
  id: EntityId;
  simulationId: EntityId;
  status: RunStatus;
  startedAt: ISODateString;
  finishedAt?: ISODateString;
  stopReason?: StopReason;
  summary?: RunFinalSummary;
  steps: RunStepRecord[];
}