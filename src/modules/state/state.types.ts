export interface UiElementSnapshot {
  role?: string;
  text?: string;
  label?: string;
  placeholder?: string;
  selectorHint?: string;
  visible: boolean;
}

export interface UiStateSnapshot {
  url: string;
  title: string;
  visibleText: string[];
  actions: UiElementSnapshot[];
  extractedAt: string;
}

export interface PersistedUiStateSnapshot extends UiStateSnapshot {
  id: string;
  runId: string;
  stepNumber?: number;
  createdAt: string;
  updatedAt: string;
}