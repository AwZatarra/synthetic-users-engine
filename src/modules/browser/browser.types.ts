import type { Page } from "playwright";

export interface BrowserSessionConfig {
  headless: boolean;
  timeoutMs: number;
}

export interface BrowserSessionHandle {
  sessionId: string;
  runId: string;
  page: Page;
  currentUrl?: string;
  createdAt: string;
}

export interface BrowserNavigationResult {
  sessionId: string;
  url: string;
  title: string;
  startedAt: string;
  finishedAt: string;
}