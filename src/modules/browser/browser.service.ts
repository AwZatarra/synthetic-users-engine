import { chromium, type Browser, type Locator, type Page } from "playwright";
import { env } from "../../shared/config.js";
import { createId, nowIso } from "../../shared/utils.js";
import { AppError, NotFoundError } from "../../shared/errors.js";
import type {
  BrowserNavigationResult,
  BrowserSessionConfig,
  BrowserSessionHandle,
} from "./browser.types.js";

interface ActiveBrowserSession {
  browser: Browser;
  page: Page;
  handle: BrowserSessionHandle;
}

function normalizeText(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

function escapeForRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export class BrowserSessionService {
  private readonly defaultConfig: BrowserSessionConfig = {
    headless: env.DEFAULT_HEADLESS,
    timeoutMs: env.DEFAULT_TIMEOUT_MS,
  };

  private readonly sessions = new Map<string, ActiveBrowserSession>();

  hasRunSession(runId: string): boolean {
    return this.sessions.has(runId);
  }

  async startRunSession(runId: string, targetUrl: string): Promise<BrowserNavigationResult> {
    const existing = this.sessions.get(runId);
    if (existing) {
      return {
        sessionId: existing.handle.sessionId,
        url: existing.page.url(),
        title: await existing.page.title(),
        startedAt: existing.handle.createdAt,
        finishedAt: nowIso(),
      };
    }

    const sessionId = createId();
    const startedAt = nowIso();

    const browser = await chromium.launch({
      headless: this.defaultConfig.headless,
    });

    try {
      const page = await browser.newPage();

      page.setDefaultTimeout(this.defaultConfig.timeoutMs);
      page.setDefaultNavigationTimeout(this.defaultConfig.timeoutMs);

      await page.goto(targetUrl, {
        waitUntil: "domcontentloaded",
        timeout: this.defaultConfig.timeoutMs,
      });

      const handle: BrowserSessionHandle = {
        sessionId,
        runId,
        page,
        currentUrl: page.url(),
        createdAt: startedAt,
      };

      this.sessions.set(runId, {
        browser,
        page,
        handle,
      });

      return {
        sessionId,
        url: page.url(),
        title: await page.title(),
        startedAt,
        finishedAt: nowIso(),
      };
    } catch (error) {
      await browser.close();

      throw new AppError("Browser navigation failed", {
        statusCode: 500,
        code: "BROWSER_NAVIGATION_FAILED",
        details: {
          runId,
          targetUrl,
          reason: error instanceof Error ? error.message : "unknown_error",
        },
      });
    }
  }

  getRunPage(runId: string): Page {
    const session = this.sessions.get(runId);

    if (!session) {
      throw new NotFoundError("Active browser session not found for run", {
        runId,
      });
    }

    return session.page;
  }

  async takeScreenshot(runId: string, absolutePath: string): Promise<void> {
    const page = this.getRunPage(runId);
    await page.screenshot({
      path: absolutePath,
      fullPage: true,
    });
  }

  private async resolveLocator(page: Page, target: string): Promise<Locator> {
    const normalizedTarget = target.trim();

    if (!normalizedTarget) {
      throw new AppError("Empty action target", {
        statusCode: 400,
        code: "EMPTY_ACTION_TARGET",
      });
    }

    const directLocator = page.locator(normalizedTarget).first();
    if (await directLocator.count()) {
      return directLocator;
    }

    const textMatch = normalizedTarget.match(/^[a-z]+:has-text\("(.+)"\)$/i);
    if (textMatch?.[1]) {
      const text = textMatch[1];
      const byText = page.getByText(text, { exact: false }).first();
      if (await byText.count()) {
        return byText;
      }
    }

    const ariaLabelMatch = normalizedTarget.match(/^[a-z]+\[aria-label="(.+)"\]$/i);
    if (ariaLabelMatch?.[1]) {
      const label = ariaLabelMatch[1];
      const byLabel = page.getByLabel(label, { exact: false }).first();
      if (await byLabel.count()) {
        return byLabel;
      }
    }

    const genericText = normalizeText(
      normalizedTarget
        .replace(/^[a-z]+:has-text\("/i, "")
        .replace(/"\)$/i, "")
        .replace(/^\[name="|"\]$/g, "")
        .replace(/^#/, ""),
    );

    if (genericText) {
      const regex = new RegExp(escapeForRegex(genericText), "i");

      const byRoleLink = page.getByRole("link", { name: regex }).first();
      if (await byRoleLink.count()) {
        return byRoleLink;
      }

      const byRoleButton = page.getByRole("button", { name: regex }).first();
      if (await byRoleButton.count()) {
        return byRoleButton;
      }

      const byText = page.getByText(genericText, { exact: false }).first();
      if (await byText.count()) {
        return byText;
      }
    }

    throw new AppError("Could not resolve action target to a locator", {
      statusCode: 400,
      code: "ACTION_TARGET_NOT_RESOLVABLE",
      details: {
        target: normalizedTarget,
      },
    });
  }

  async click(runId: string, target: string): Promise<{ url: string; title: string }> {
    const page = this.getRunPage(runId);
    const locator = await this.resolveLocator(page, target);

    await locator.click();
    await page.waitForLoadState("domcontentloaded").catch(() => undefined);

    return {
      url: page.url(),
      title: await page.title(),
    };
  }

  async type(runId: string, target: string, value: string): Promise<{ url: string; title: string }> {
    const page = this.getRunPage(runId);
    const locator = await this.resolveLocator(page, target);

    await locator.fill(value);

    return {
      url: page.url(),
      title: await page.title(),
    };
  }

  async navigate(runId: string, targetUrl: string): Promise<{ url: string; title: string }> {
    const page = this.getRunPage(runId);
    await page.goto(targetUrl, {
      waitUntil: "domcontentloaded",
      timeout: this.defaultConfig.timeoutMs,
    });

    return {
      url: page.url(),
      title: await page.title(),
    };
  }

  async wait(runId: string, milliseconds = 1000): Promise<{ url: string; title: string }> {
    const page = this.getRunPage(runId);
    await page.waitForTimeout(milliseconds);

    return {
      url: page.url(),
      title: await page.title(),
    };
  }

  async back(runId: string): Promise<{ url: string; title: string }> {
    const page = this.getRunPage(runId);
    await page.goBack({ waitUntil: "domcontentloaded", timeout: this.defaultConfig.timeoutMs }).catch(() => null);

    return {
      url: page.url(),
      title: await page.title(),
    };
  }

  async getRunPageInfo(runId: string): Promise<{ url: string; title: string }> {
    const page = this.getRunPage(runId);

    return {
      url: page.url(),
      title: await page.title(),
    };
  }

  async closeRunSession(runId: string): Promise<void> {
    const session = this.sessions.get(runId);
    if (!session) return;

    await session.browser.close();
    this.sessions.delete(runId);
  }
}

export const browserSessionService = new BrowserSessionService();