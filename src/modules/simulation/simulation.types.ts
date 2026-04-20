import type { SyntheticUserProfile } from "../agent/agent.types.js";
import type { EntityId, ISODateString } from "../../shared/types.js";

export interface CreateSimulationInput {
  name: string;
  targetUrl: string;
  objective: string;
  profile: SyntheticUserProfile;
  maxSteps?: number;
}

export interface Simulation {
  id: EntityId;
  name: string;
  targetUrl: string;
  objective: string;
  profile: SyntheticUserProfile;
  maxSteps: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}