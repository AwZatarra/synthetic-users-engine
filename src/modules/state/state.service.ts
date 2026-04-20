import { prisma } from "../db/prisma.js";
import { browserSessionService } from "../browser/browser.service.js";
import { nowIso } from "../../shared/utils.js";
import type {
  PersistedUiStateSnapshot,
  UiElementSnapshot,
  UiStateSnapshot,
} from "./state.types.js";

function normalizeText(value: string | null | undefined): string | undefined {
  if (!value) return undefined;

  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

function isUsefulVisibleText(text: string): boolean {
  if (text.length < 2) return false;
  if (text.length > 220) return false;
  return true;
}

function escapeForPlaywrightText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function hasUsefulActionData(action: UiElementSnapshot): boolean {
  return Boolean(action.text || action.label || action.placeholder || action.selectorHint);
}

function mapPersistedSnapshot(record: {
  id: string;
  runId: string;
  stepNumber: number | null;
  url: string;
  title: string;
  visibleText: unknown;
  actions: unknown;
  extractedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}): PersistedUiStateSnapshot {
  return {
    id: record.id,
    runId: record.runId,
    ...(record.stepNumber !== null ? { stepNumber: record.stepNumber } : {}),
    url: record.url,
    title: record.title,
    visibleText: record.visibleText as string[],
    actions: record.actions as UiElementSnapshot[],
    extractedAt: record.extractedAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class UiStateService {
  private readonly latestStateByRunId = new Map<string, UiStateSnapshot>();

  async extractFromRun(runId: string): Promise<UiStateSnapshot> {
    const page = browserSessionService.getRunPage(runId);

    const url = page.url();
    const title = await page.title();

    const visibleText: string[] = [];
    const seenText = new Set<string>();

    const textLocator = page.locator("h1, h2, h3, h4, h5, h6, p, span, li, label, a, button");
    const textCount = Math.min(await textLocator.count(), 120);

    for (let index = 0; index < textCount; index += 1) {
      const locator = textLocator.nth(index);

      try {
        if (!(await locator.isVisible())) continue;

        const text = normalizeText(await locator.textContent());
        if (!text) continue;
        if (!isUsefulVisibleText(text)) continue;
        if (seenText.has(text)) continue;

        seenText.add(text);
        visibleText.push(text);

        if (visibleText.length >= 40) {
          break;
        }
      } catch {
        continue;
      }
    }

    const actionSelectors = 'a, button, input, textarea, select, [role="button"], [role="link"]';
    const actionLocator = page.locator(actionSelectors);
    const actionCount = Math.min(await actionLocator.count(), 80);

    const actions: UiElementSnapshot[] = [];
    const seenActionKeys = new Set<string>();

    for (let index = 0; index < actionCount; index += 1) {
      const locator = actionLocator.nth(index);

      try {
        if (!(await locator.isVisible())) continue;

        const tagName = await locator.evaluate((element) => element.tagName.toLowerCase());

        const text =
          normalizeText(await locator.textContent()) ??
          (tagName === "input" ? normalizeText(await locator.inputValue().catch(() => "")) : undefined);

        const label = normalizeText(await locator.getAttribute("aria-label"));
        const placeholder = normalizeText(await locator.getAttribute("placeholder"));
        const role = normalizeText(await locator.getAttribute("role")) ?? tagName;
        const id = normalizeText(await locator.getAttribute("id"));
        const name = normalizeText(await locator.getAttribute("name"));

        let selectorHint: string | undefined;
        if (id) {
          selectorHint = `#${id}`;
        } else if (name) {
          selectorHint = `[name="${name}"]`;
        } else if (text) {
          selectorHint = `${tagName}:has-text("${escapeForPlaywrightText(text.slice(0, 80))}")`;
        } else if (label) {
          selectorHint = `${tagName}[aria-label="${escapeForPlaywrightText(label.slice(0, 80))}"]`;
        }

        const action: UiElementSnapshot = {
          visible: true,
          ...(role !== undefined ? { role } : {}),
          ...(text !== undefined ? { text } : {}),
          ...(label !== undefined ? { label } : {}),
          ...(placeholder !== undefined ? { placeholder } : {}),
          ...(selectorHint !== undefined ? { selectorHint } : {}),
        };

        if (!hasUsefulActionData(action)) continue;

        const dedupeKey = [role ?? "", text ?? "", label ?? "", placeholder ?? "", selectorHint ?? ""].join("|");
        if (seenActionKeys.has(dedupeKey)) continue;
        seenActionKeys.add(dedupeKey);

        actions.push(action);

        if (actions.length >= 25) {
          break;
        }
      } catch {
        continue;
      }
    }

    const result: UiStateSnapshot = {
      url,
      title,
      visibleText,
      actions,
      extractedAt: nowIso(),
    };

    this.latestStateByRunId.set(runId, result);
    return result;
  }

  async extractAndPersistFromRun(runId: string, stepNumber?: number): Promise<PersistedUiStateSnapshot> {
    const snapshot = await this.extractFromRun(runId);

    const persisted = await prisma.runStateSnapshot.create({
      data: {
        runId,
        ...(stepNumber !== undefined ? { stepNumber } : {}),
        url: snapshot.url,
        title: snapshot.title,
        visibleText: snapshot.visibleText as never,
        actions: snapshot.actions as never,
        extractedAt: new Date(snapshot.extractedAt),
      },
    });

    return mapPersistedSnapshot(persisted);
  }

  getLatestByRunId(runId: string): UiStateSnapshot | undefined {
    return this.latestStateByRunId.get(runId);
  }

  async listSnapshotsByRunId(runId: string): Promise<PersistedUiStateSnapshot[]> {
    const snapshots = await prisma.runStateSnapshot.findMany({
      where: { runId },
      orderBy: [{ extractedAt: "asc" }, { createdAt: "asc" }],
    });

    return snapshots.map(mapPersistedSnapshot);
  }

  async getLatestPersistedSnapshotByRunId(runId: string): Promise<PersistedUiStateSnapshot | undefined> {
    const snapshot = await prisma.runStateSnapshot.findFirst({
      where: { runId },
      orderBy: [{ extractedAt: "desc" }, { createdAt: "desc" }],
    });

    return snapshot ? mapPersistedSnapshot(snapshot) : undefined;
  }

  async getSnapshotByRunIdAndStepNumber(
    runId: string,
    stepNumber: number,
  ): Promise<PersistedUiStateSnapshot | undefined> {
    const snapshot = await prisma.runStateSnapshot.findFirst({
      where: {
        runId,
        stepNumber,
      },
      orderBy: [{ extractedAt: "desc" }, { createdAt: "desc" }],
    });

    return snapshot ? mapPersistedSnapshot(snapshot) : undefined;
  }
}

export const uiStateService = new UiStateService();