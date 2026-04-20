import { AppError } from "../../shared/errors.js";
import { browserSessionService } from "../browser/browser.service.js";
import { decisionEngineService } from "../llm/decision-engine.service.js";
import { summaryEngineService } from "../llm/summary-engine.service.js";
import { runService } from "../run/run.service.js";
import type { RunRecord } from "../run/run.types.js";
import { simulationService } from "../simulation/simulation.service.js";
import { uiStateService } from "../state/state.service.js";
import type { RunFinalSummary } from "../llm/llm.types.js";
import { actionExecutorService } from "./action-executor.service.js";

export class RunOrchestratorService {
  async autoRun(runId: string): Promise<{
    run: RunRecord;
    summary: RunFinalSummary;
  }> {
    const run = await runService.getById(runId);
    if (!run) {
      throw new AppError("Run not found", {
        statusCode: 404,
        code: "RUN_NOT_FOUND",
      });
    }

    const simulation = await simulationService.getById(run.simulationId);
    if (!simulation) {
      throw new AppError("Simulation not found", {
        statusCode: 404,
        code: "SIMULATION_NOT_FOUND",
      });
    }

    const startedAtMs = Date.parse(run.startedAt);

    if (!browserSessionService.hasRunSession(runId)) {
      const navigation = await browserSessionService.startRunSession(runId, simulation.targetUrl);

      const refreshedRun = await runService.getById(runId);
      const hasSteps = Boolean(refreshedRun && refreshedRun.steps.length > 0);

      if (!hasSteps) {
        await runService.addStep({
          runId,
          stepNumber: 1,
          status: "executed",
          thought: "Initial browser session started and target URL loaded successfully.",
          actionType: "navigate",
          actionTarget: simulation.targetUrl,
          actionValue: "",
          confidence: 1,
          url: navigation.url,
        });

        await uiStateService.extractAndPersistFromRun(runId, 1);
      }
    }

    await runService.setStatus(runId, "running");

    let stopReason: "goal_completed" | "blocked" | "max_steps" | "fatal_error" | "abandoned" =
      "max_steps";

    try {
      let currentState = uiStateService.getLatestByRunId(runId);
      if (!currentState) {
        const persisted = await uiStateService.getLatestPersistedSnapshotByRunId(runId);

        if (persisted) {
          currentState = {
            url: persisted.url,
            title: persisted.title,
            visibleText: persisted.visibleText,
            actions: persisted.actions,
            extractedAt: persisted.extractedAt,
          };
        } else {
          const firstSnapshot = await uiStateService.extractAndPersistFromRun(runId, 1);
          currentState = {
            url: firstSnapshot.url,
            title: firstSnapshot.title,
            visibleText: firstSnapshot.visibleText,
            actions: firstSnapshot.actions,
            extractedAt: firstSnapshot.extractedAt,
          };
        }
      }

      while (true) {
        const currentRun = await runService.getById(runId);
        if (!currentRun) {
          throw new AppError("Run not found during auto-run", {
            statusCode: 500,
            code: "RUN_NOT_FOUND_DURING_AUTORUN",
          });
        }

        if (currentRun.steps.length >= simulation.maxSteps) {
          stopReason = "max_steps";
          break;
        }

        const decision = await decisionEngineService.generateNextDecision({
          profile: simulation.profile,
          objective: simulation.objective,
          uiState: currentState,
          recentSteps: currentRun.steps.slice(-5),
        });

        const nextStepNumber = currentRun.steps.length + 1;

        await runService.addStep({
          runId,
          stepNumber: nextStepNumber,
          status: "pending",
          thought: decision.thought,
          actionType: decision.action.type,
          actionTarget: decision.action.target,
          actionValue: decision.action.value,
          confidence: decision.confidence,
          url: currentState.url,
        });

        if (decision.action.type === "stop") {
          stopReason =
            decision.goal.toLowerCase().includes("completed") ||
            decision.thought.toLowerCase().includes("completed")
              ? "goal_completed"
              : "abandoned";

          await actionExecutorService.executeNextPendingStep(runId);
          break;
        }

        const executionResult = await actionExecutorService.executeNextPendingStep(runId);
        currentState = executionResult.state;

        const latestRun = await runService.getById(runId);
        if (!latestRun) {
          throw new AppError("Run not found after execution", {
            statusCode: 500,
            code: "RUN_NOT_FOUND_AFTER_EXECUTION",
          });
        }

        const failedSteps = latestRun.steps.filter(
          (step: RunRecord["steps"][number]) => step.status === "failed",
        ).length;

        if (failedSteps >= 2) {
          stopReason = "blocked";
          break;
        }
      }
    } catch (error) {
      stopReason = "fatal_error";
    } finally {
      await runService.finish(runId, stopReason);
      await browserSessionService.closeRunSession(runId);
    }

    const finalRun = await runService.getById(runId);
    if (!finalRun) {
      throw new AppError("Run not found after finishing auto-run", {
        statusCode: 500,
        code: "RUN_NOT_FOUND_AFTER_FINISH",
      });
    }

    const durationMs = Math.max(
      0,
      (finalRun.finishedAt ? Date.parse(finalRun.finishedAt) : Date.now()) - startedAtMs,
    );

    const summary = await summaryEngineService.generateRunSummary({
      run: finalRun,
      simulation,
      stopReason,
      durationMs,
    });

    await runService.setSummary(runId, summary);

    const persistedRun = await runService.getById(runId);
    if (!persistedRun) {
      throw new AppError("Run not found after saving summary", {
        statusCode: 500,
        code: "RUN_NOT_FOUND_AFTER_SUMMARY",
      });
    }

    return {
      run: persistedRun,
      summary,
    };
  }
}

export const runOrchestratorService = new RunOrchestratorService();