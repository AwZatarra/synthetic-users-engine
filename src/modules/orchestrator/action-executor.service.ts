import { AppError } from "../../shared/errors.js";
import { browserSessionService } from "../browser/browser.service.js";
import { runService } from "../run/run.service.js";
import { uiStateService } from "../state/state.service.js";
import { screenshotService } from "../artifacts/screenshot.service.js";
import type { RunRecord, RunStepRecord } from "../run/run.types.js";
import type { UiStateSnapshot } from "../state/state.types.js";

export interface ExecuteNextStepResult {
  executedStep: RunStepRecord;
  run: RunRecord;
  state: UiStateSnapshot;
}

export class ActionExecutorService {
  async executeNextPendingStep(runId: string): Promise<ExecuteNextStepResult> {
    const run = await runService.getById(runId);
    if (!run) {
      throw new AppError("Run not found", {
        statusCode: 404,
        code: "RUN_NOT_FOUND",
      });
    }

    const pendingStep = await runService.getLatestPendingStep(runId);
    if (!pendingStep) {
      throw new AppError("No pending step found for run", {
        statusCode: 400,
        code: "RUN_PENDING_STEP_NOT_FOUND",
      });
    }

    const actionType = pendingStep.actionType;
    const actionTarget = pendingStep.actionTarget ?? "";
    const actionValue = pendingStep.actionValue ?? "";

    if (!actionType) {
      throw new AppError("Pending step has no action type", {
        statusCode: 400,
        code: "RUN_PENDING_STEP_INVALID",
        details: {
          runId,
          stepNumber: pendingStep.stepNumber,
        },
      });
    }

    try {
      let pageInfo: { url: string; title: string };

      switch (actionType) {
        case "click":
          pageInfo = await browserSessionService.click(runId, actionTarget);
          break;
        case "type":
          pageInfo = await browserSessionService.type(runId, actionTarget, actionValue);
          break;
        case "navigate":
          pageInfo = await browserSessionService.navigate(runId, actionTarget);
          break;
        case "wait":
          pageInfo = await browserSessionService.wait(runId, 1000);
          break;
        case "back":
          pageInfo = await browserSessionService.back(runId);
          break;
        case "stop": {
          const screenshotPath = await screenshotService.captureStep(runId, pendingStep.stepNumber);

          await runService.updateStep({
            runId,
            stepNumber: pendingStep.stepNumber,
            status: "executed",
            ...(pendingStep.url !== undefined ? { url: pendingStep.url } : {}),
            screenshotPath,
          });

          await uiStateService.extractAndPersistFromRun(runId, pendingStep.stepNumber);
          await runService.finish(runId, "abandoned");
          await browserSessionService.closeRunSession(runId);

          const stoppedRun = await runService.getById(runId);
          if (!stoppedRun) {
            throw new AppError("Run not found after stop execution", {
              statusCode: 500,
              code: "RUN_NOT_FOUND_AFTER_STOP",
            });
          }

          const executedStep = stoppedRun.steps.find(
            (step: RunStepRecord) => step.stepNumber === pendingStep.stepNumber,
          );

          if (!executedStep) {
            throw new AppError("Executed step not found after stop execution", {
              statusCode: 500,
              code: "RUN_STEP_NOT_FOUND_AFTER_STOP",
            });
          }

          return {
            executedStep,
            run: stoppedRun,
            state: {
              url: pendingStep.url ?? "",
              title: "Stopped",
              visibleText: [],
              actions: [],
              extractedAt: new Date().toISOString(),
            },
          };
        }
        default:
          throw new AppError("Unsupported action type", {
            statusCode: 400,
            code: "UNSUPPORTED_ACTION_TYPE",
            details: {
              actionType,
            },
          });
      }

      const screenshotPath = await screenshotService.captureStep(runId, pendingStep.stepNumber);

      const updatedStep = await runService.updateStep({
        runId,
        stepNumber: pendingStep.stepNumber,
        status: "executed",
        url: pageInfo.url,
        screenshotPath,
      });

      const persistedSnapshot = await uiStateService.extractAndPersistFromRun(runId, pendingStep.stepNumber);
      const updatedRun = await runService.getById(runId);

      if (!updatedRun) {
        throw new AppError("Run not found after step execution", {
          statusCode: 500,
          code: "RUN_NOT_FOUND_AFTER_EXECUTION",
        });
      }

      return {
        executedStep: updatedStep,
        run: updatedRun,
        state: {
          url: persistedSnapshot.url,
          title: persistedSnapshot.title,
          visibleText: persistedSnapshot.visibleText,
          actions: persistedSnapshot.actions,
          extractedAt: persistedSnapshot.extractedAt,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "unknown_error";

      const failedStep = await runService.updateStep({
        runId,
        stepNumber: pendingStep.stepNumber,
        status: "failed",
        errorMessage,
      });

      const updatedRun = await runService.getById(runId);

      throw new AppError("Failed to execute pending step", {
        statusCode: 500,
        code: "RUN_STEP_EXECUTION_FAILED",
        details: {
          runId,
          stepNumber: pendingStep.stepNumber,
          actionType,
          actionTarget,
          errorMessage,
          failedStep,
          run: updatedRun,
        },
      });
    }
  }
}

export const actionExecutorService = new ActionExecutorService();