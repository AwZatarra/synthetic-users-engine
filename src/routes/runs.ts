import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { runService } from "../modules/run/run.service.js";
import { simulationService } from "../modules/simulation/simulation.service.js";
import { browserSessionService } from "../modules/browser/browser.service.js";
import { uiStateService } from "../modules/state/state.service.js";
import { decisionEngineService } from "../modules/llm/decision-engine.service.js";
import { actionExecutorService } from "../modules/orchestrator/action-executor.service.js";
import { runOrchestratorService } from "../modules/orchestrator/run-orchestrator.service.js";
import { enqueueRun, getRunJob } from "../modules/queue/run-queue.js";

function toPublicArtifactUrl(relativePath: string): string {
  return `/${relativePath.replace(/\\/g, "/")}`;
}

export const runRoutes: FastifyPluginAsync = async (app) => {
  app.post("/runs", async (request, reply) => {
    const payload = z.object({ simulationId: z.string().min(1) }).parse(request.body);

    const simulation = await simulationService.getById(payload.simulationId);
    if (!simulation) {
      return reply.code(404).send({
        ok: false,
        error: "SIMULATION_NOT_FOUND",
      });
    }

    const run = await runService.create(payload.simulationId);

    return reply.code(201).send({
      ok: true,
      result: run,
    });
  });

  app.post("/runs/:id/start", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const simulation = await simulationService.getById(run.simulationId);
    if (!simulation) {
      return reply.code(404).send({
        ok: false,
        error: "SIMULATION_NOT_FOUND",
      });
    }

    await runService.setStatus(run.id, "running");

    try {
      const navigation = await browserSessionService.startRunSession(run.id, simulation.targetUrl);

      const refreshedRun = await runService.getById(run.id);
      const hasSteps = Boolean(refreshedRun && refreshedRun.steps.length > 0);

      if (!hasSteps) {
        await runService.addStep({
          runId: run.id,
          stepNumber: 1,
          status: "executed",
          thought: "Initial browser session started and target URL loaded successfully.",
          actionType: "navigate",
          actionTarget: simulation.targetUrl,
          actionValue: "",
          confidence: 1,
          url: navigation.url,
        });

        await uiStateService.extractAndPersistFromRun(run.id, 1);
      }

      const updatedRun = await runService.getById(run.id);

      return reply.code(200).send({
        ok: true,
        result: {
          run: updatedRun,
          navigation,
        },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "unknown_error";

      await runService.addStep({
        runId: run.id,
        stepNumber: 1,
        status: "failed",
        thought: "Failed while starting browser session or loading target URL.",
        actionType: "navigate",
        actionTarget: simulation.targetUrl,
        actionValue: "",
        confidence: 0,
        errorMessage,
      });

      const failedRun = await runService.finish(run.id, "fatal_error");

      return reply.code(500).send({
        ok: false,
        error: "RUN_START_FAILED",
        message: errorMessage,
        result: failedRun,
      });
    }
  });

  app.post("/runs/:id/extract-state", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const stepNumber = run.steps.length > 0 ? run.steps[run.steps.length - 1]!.stepNumber : undefined;
    const state = await uiStateService.extractAndPersistFromRun(run.id, stepNumber);

    return reply.code(200).send({
      ok: true,
      result: state,
    });
  });

  app.get("/runs/:id/state", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const liveState = uiStateService.getLatestByRunId(run.id);
    if (liveState) {
      return reply.code(200).send({
        ok: true,
        result: liveState,
      });
    }

    const persistedState = await uiStateService.getLatestPersistedSnapshotByRunId(run.id);
    if (!persistedState) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_STATE_NOT_FOUND",
      });
    }

    return reply.code(200).send({
      ok: true,
      result: persistedState,
    });
  });

  app.get("/runs/:id/snapshots", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const snapshots = await uiStateService.listSnapshotsByRunId(run.id);

    return reply.code(200).send({
      ok: true,
      result: snapshots,
    });
  });

  app.get("/runs/:id/snapshots/latest", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const snapshot = await uiStateService.getLatestPersistedSnapshotByRunId(run.id);

    if (!snapshot) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_SNAPSHOT_NOT_FOUND",
      });
    }

    return reply.code(200).send({
      ok: true,
      result: snapshot,
    });
  });

  app.post("/runs/:id/next-decision", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const simulation = await simulationService.getById(run.simulationId);
    if (!simulation) {
      return reply.code(404).send({
        ok: false,
        error: "SIMULATION_NOT_FOUND",
      });
    }

    let state = uiStateService.getLatestByRunId(run.id);

    if (!state) {
      const persisted = await uiStateService.getLatestPersistedSnapshotByRunId(run.id);
      if (persisted) {
        state = {
          url: persisted.url,
          title: persisted.title,
          visibleText: persisted.visibleText,
          actions: persisted.actions,
          extractedAt: persisted.extractedAt,
        };
      } else {
        const extracted = await uiStateService.extractAndPersistFromRun(run.id);
        state = {
          url: extracted.url,
          title: extracted.title,
          visibleText: extracted.visibleText,
          actions: extracted.actions,
          extractedAt: extracted.extractedAt,
        };
      }
    }

    const decision = await decisionEngineService.generateNextDecision({
      profile: simulation.profile,
      objective: simulation.objective,
      uiState: state,
      recentSteps: run.steps.slice(-5),
    });

    const nextStepNumber = run.steps.length + 1;

    await runService.addStep({
      runId: run.id,
      stepNumber: nextStepNumber,
      status: "pending",
      thought: decision.thought,
      actionType: decision.action.type,
      actionTarget: decision.action.target,
      actionValue: decision.action.value,
      confidence: decision.confidence,
      url: state.url,
    });

    const updatedRun = await runService.getById(run.id);

    return reply.code(200).send({
      ok: true,
      result: {
        decision,
        run: updatedRun,
      },
    });
  });

  app.post("/runs/:id/execute-next", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    try {
      const result = await actionExecutorService.executeNextPendingStep(params.id);

      return reply.code(200).send({
        ok: true,
        result,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown_error";

      if (
        typeof error === "object" &&
        error !== null &&
        "details" in error &&
        (error as { details?: unknown }).details
      ) {
        return reply.code(500).send({
          ok: false,
          error: "RUN_EXECUTION_FAILED",
          message,
          details: (error as { details: unknown }).details,
        });
      }

      return reply.code(500).send({
        ok: false,
        error: "RUN_EXECUTION_FAILED",
        message,
      });
    }
  });

  app.post("/runs/:id/auto-run", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    try {
      const result = await runOrchestratorService.autoRun(params.id);

      return reply.code(200).send({
        ok: true,
        result,
      });
    } catch (error) {
      return reply.code(500).send({
        ok: false,
        error: "RUN_AUTO_RUN_FAILED",
        message: error instanceof Error ? error.message : "unknown_error",
      });
    }
  });

  app.post("/runs/:id/enqueue", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const job = await enqueueRun(run.id);

    return reply.code(202).send({
      ok: true,
      result: {
        runId: run.id,
        jobId: job.id,
        queueName: job.queueName,
        status: await job.getState(),
      },
    });
  });

  app.get("/runs/:id/job", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const job = await getRunJob(run.id);
    if (!job) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_JOB_NOT_FOUND",
      });
    }

    return reply.code(200).send({
      ok: true,
      result: {
        runId: run.id,
        jobId: job.id,
        queueName: job.queueName,
        status: await job.getState(),
        progress: job.progress,
        attemptsMade: job.attemptsMade,
        failedReason: job.failedReason,
        returnvalue: job.returnvalue ?? null,
      },
    });
  });

  app.get("/runs/:id/screenshots", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    return reply.code(200).send({
      ok: true,
      result: run.steps
        .filter((step) => step.screenshotPath)
        .map((step) => ({
          stepNumber: step.stepNumber,
          screenshotPath: step.screenshotPath!,
          screenshotUrl: toPublicArtifactUrl(step.screenshotPath!),
          url: step.url,
          actionType: step.actionType,
          actionTarget: step.actionTarget,
          thought: step.thought,
          createdAt: step.createdAt,
          updatedAt: step.updatedAt,
        })),
    });
  });

  app.get("/runs/:id/screenshots/:stepNumber", async (request, reply) => {
    const params = z.object({
      id: z.string().min(1),
      stepNumber: z.coerce.number().int().positive(),
    }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const step = run.steps.find((item) => item.stepNumber === params.stepNumber);

    if (!step) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_STEP_NOT_FOUND",
      });
    }

    if (!step.screenshotPath) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_STEP_SCREENSHOT_NOT_FOUND",
      });
    }

    return reply.code(200).send({
      ok: true,
      result: {
        runId: run.id,
        stepNumber: step.stepNumber,
        screenshotPath: step.screenshotPath,
        screenshotUrl: toPublicArtifactUrl(step.screenshotPath),
        url: step.url,
        actionType: step.actionType,
        actionTarget: step.actionTarget,
        thought: step.thought,
        createdAt: step.createdAt,
        updatedAt: step.updatedAt,
      },
    });
  });

  app.get("/runs/:id/replay", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);

    const run = await runService.getById(params.id);
    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    const replaySteps = await Promise.all(
      run.steps.map(async (step) => {
        const snapshot = await uiStateService.getSnapshotByRunIdAndStepNumber(
          run.id,
          step.stepNumber,
        );

        return {
          stepNumber: step.stepNumber,
          status: step.status,
          thought: step.thought,
          actionType: step.actionType,
          actionTarget: step.actionTarget,
          actionValue: step.actionValue,
          confidence: step.confidence,
          url: step.url,
          errorMessage: step.errorMessage,
          screenshotPath: step.screenshotPath,
          screenshotUrl: step.screenshotPath
            ? toPublicArtifactUrl(step.screenshotPath)
            : undefined,
          snapshot,
          createdAt: step.createdAt,
          updatedAt: step.updatedAt,
        };
      }),
    );

    return reply.code(200).send({
      ok: true,
      result: {
        run: {
          id: run.id,
          simulationId: run.simulationId,
          status: run.status,
          startedAt: run.startedAt,
          finishedAt: run.finishedAt,
          stopReason: run.stopReason,
          summary: run.summary,
        },
        replay: replaySteps,
      },
    });
  });

  app.get("/runs", async () => {
    return {
      ok: true,
      result: await runService.list(),
    };
  });

  app.get("/runs/:id", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const run = await runService.getById(params.id);

    if (!run) {
      return reply.code(404).send({
        ok: false,
        error: "RUN_NOT_FOUND",
      });
    }

    return {
      ok: true,
      result: run,
    };
  });
};