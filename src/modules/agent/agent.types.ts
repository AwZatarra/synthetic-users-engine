export type SyntheticUserExperienceLevel = "novice" | "intermediate" | "expert";
export type SyntheticUserBehaviorStyle = "careful" | "curious" | "hurried" | "inconsistent";

export interface SyntheticUserProfile {
  id: string;
  label: string;
  persona: string;
  experienceLevel: SyntheticUserExperienceLevel;
  behaviorStyle: SyntheticUserBehaviorStyle;
  patienceScore: number;
  errorProneness: number;
  prefersExploration: boolean;
}