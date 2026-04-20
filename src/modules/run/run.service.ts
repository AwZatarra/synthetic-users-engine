import { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { NotFoundError } from "../../shared/errors.js";
import type { RunRecord, RunStepRecord } from "./run.types.js";
import type { RunStatus, StopReason } from "../../shared/types.js";
import type { RunFinalSummary } from "../llm/llm.types.js";

export interface AddRunStepInput {
  runId: string;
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
}

export interface UpdateRunStepInput {
  runId: string;
  stepNumber: number;
  url?: string;
  thought?: string;
  actionType?: string;
  actionTarget?: string;
  actionValue?: string;
  confidence?: number;
  status?: "pending" | "executed" | "failed";
  errorMessage?: string;
  screenshotPath?: string;
}

function mapStep(step: {
  stepNumber: number;
  url: string | null;
  thought: string | null;
  actionType: string | null;
  actionTarget: string | null;
  actionValue: string | null;
  confidence: number | null;
  status: string;
  errorMessage: string | null;
  screenshotPath: string | null;
  createdAt: Date;
  updatedAt: Date;
}): RunStepRecord {
  return {
    stepNumber: step.stepNumber,
    status: step.status as RunStepRecord["status"],
    createdAt: step.createdAt.toISOString(),
    updatedAt: step.updatedAt.toISOString(),
    ...(step.url ? { url: step.url } : {}),
    ...(step.thought ? { thought: step.thought } : {}),
    ...(step.actionType ? { actionType: step.actionType } : {}),
    ...(step.actionTarget ? { actionTarget: step.actionTarget } : {}),
    ...(step.actionValue ? { actionValue: step.actionValue } : {}),
    ...(step.confidence !== null ? { confidence: step.confidence } : {}),
    ...(step.errorMessage ? { errorMessage: step.errorMessage } : {}),
    ...(step.screenshotPath ? { screenshotPath: step.screenshotPath } : {}),
  };
}

function mapRun(record: {
  id: string;
  simulationId: string;
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  stopReason: string | null;
  steps?: Array<{
    stepNumber: number;
    url: string | null;
    thought: string | null;
    actionType: string | null;
    actionTarget: string | null;
    actionValue: string | null;
    confidence: number | null;
    status: string;
    errorMessage: string | null;
    screenshotPath: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  summary?: {
    summary: string;
    objectiveCompleted: boolean;
    stopReason: string;
    steps: number;
    errors: number;
    durationMs: number;
  } | null;
  issues?: Array<{
    type: string;
    severity: string;
    title: string;
    description: string;
    step: number;
    url: string;
  }>;
}): RunRecord {
  const summary =
    record.summary != null
      ? {
          summary: record.summary.summary,
          objective_completed: record.summary.objectiveCompleted,
          stop_reason: record.summary.stopReason as RunFinalSummary["stop_reason"],
          issues_found: (record.issues ?? []).map((issue) => ({
            type: issue.type as RunFinalSummary["issues_found"][number]["type"],
            severity: issue.severity as RunFinalSummary["issues_found"][number]["severity"],
            title: issue.title,
            description: issue.description,
            step: issue.step,
            url: issue.url,
          })),
          metrics: {
            steps: record.summary.steps,
            errors: record.summary.errors,
            duration_ms: record.summary.durationMs,
          },
        }
      : undefined;

  return {
    id: record.id,
    simulationId: record.simulationId,
    status: record.status as RunStatus,
    startedAt: record.startedAt.toISOString(),
    ...(record.finishedAt ? { finishedAt: record.finishedAt.toISOString() } : {}),
    ...(record.stopReason ? { stopReason: record.stopReason as StopReason } : {}),
    ...(summary ? { summary } : {}),
    steps: (record.steps ?? []).map(mapStep),
  };
}

export class RunService {
  async create(simulationId: string): Promise<RunRecord> {
    const run = await prisma.run.create({
      data: {
        simulationId,
        status: "pending",
      },
      include: {
        steps: {
          orderBy: { stepNumber: "asc" },
        },
        summary: true,
        issues: true,
      },
    });

    return mapRun(run);
  }

  async list(): Promise<RunRecord[]> {
    const runs = await prisma.run.findMany({
      orderBy: {
        startedAt: "desc",
      },
      include: {
        steps: {
          orderBy: { stepNumber: "asc" },
        },
        summary: true,
        issues: true,
      },
    });

    return runs.map(mapRun);
  }

  async getById(id: string): Promise<RunRecord | undefined> {
    const run = await prisma.run.findUnique({
      where: { id },
      include: {
        steps: {
          orderBy: { stepNumber: "asc" },
        },
        summary: true,
        issues: true,
      },
    });

    return run ? mapRun(run) : undefined;
  }

  async requireById(id: string): Promise<RunRecord> {
    const run = await this.getById(id);

    if (!run) {
      throw new NotFoundError("Run not found", { id });
    }

    return run;
  }

  async setStatus(id: string, status: RunStatus): Promise<RunRecord | undefined> {
    const exists = await prisma.run.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return undefined;

    await prisma.run.update({
      where: { id },
      data: { status },
    });

    return this.getById(id);
  }

  async addStep(input: AddRunStepInput): Promise<RunStepRecord> {
    const step = await prisma.runStep.create({
      data: {
        runId: input.runId,
        stepNumber: input.stepNumber,
        status: input.status,
        ...(input.url !== undefined ? { url: input.url } : {}),
        ...(input.thought !== undefined ? { thought: input.thought } : {}),
        ...(input.actionType !== undefined ? { actionType: input.actionType } : {}),
        ...(input.actionTarget !== undefined ? { actionTarget: input.actionTarget } : {}),
        ...(input.actionValue !== undefined ? { actionValue: input.actionValue } : {}),
        ...(input.confidence !== undefined ? { confidence: input.confidence } : {}),
        ...(input.errorMessage !== undefined ? { errorMessage: input.errorMessage } : {}),
        ...(input.screenshotPath !== undefined ? { screenshotPath: input.screenshotPath } : {}),
      },
    });

    return mapStep(step);
  }

  async updateStep(input: UpdateRunStepInput): Promise<RunStepRecord> {
    const existing = await prisma.runStep.findUnique({
      where: {
        runId_stepNumber: {
          runId: input.runId,
          stepNumber: input.stepNumber,
        },
      },
    });

    if (!existing) {
      throw new NotFoundError("Run step not found", {
        runId: input.runId,
        stepNumber: input.stepNumber,
      });
    }

    const step = await prisma.runStep.update({
      where: {
        runId_stepNumber: {
          runId: input.runId,
          stepNumber: input.stepNumber,
        },
      },
      data: {
        ...(input.url !== undefined ? { url: input.url } : {}),
        ...(input.thought !== undefined ? { thought: input.thought } : {}),
        ...(input.actionType !== undefined ? { actionType: input.actionType } : {}),
        ...(input.actionTarget !== undefined ? { actionTarget: input.actionTarget } : {}),
        ...(input.actionValue !== undefined ? { actionValue: input.actionValue } : {}),
        ...(input.confidence !== undefined ? { confidence: input.confidence } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.errorMessage !== undefined ? { errorMessage: input.errorMessage } : {}),
        ...(input.screenshotPath !== undefined ? { screenshotPath: input.screenshotPath } : {}),
      },
    });

    return mapStep(step);
  }

  async getLatestPendingStep(runId: string): Promise<RunStepRecord | undefined> {
    const step = await prisma.runStep.findFirst({
      where: {
        runId,
        status: "pending",
      },
      orderBy: {
        stepNumber: "desc",
      },
    });

    return step ? mapStep(step) : undefined;
  }

  async setSummary(runId: string, summary: RunFinalSummary): Promise<RunRecord> {
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.runSummary.upsert({
        where: { runId },
        update: {
          summary: summary.summary,
          objectiveCompleted: summary.objective_completed,
          stopReason: summary.stop_reason,
          steps: summary.metrics.steps,
          errors: summary.metrics.errors,
          durationMs: summary.metrics.duration_ms,
        },
        create: {
          runId,
          summary: summary.summary,
          objectiveCompleted: summary.objective_completed,
          stopReason: summary.stop_reason,
          steps: summary.metrics.steps,
          errors: summary.metrics.errors,
          durationMs: summary.metrics.duration_ms,
        },
      });

      await tx.runIssue.deleteMany({
        where: { runId },
      });

      if (summary.issues_found.length > 0) {
        await tx.runIssue.createMany({
          data: summary.issues_found.map((issue) => ({
            runId,
            type: issue.type,
            severity: issue.severity,
            title: issue.title,
            description: issue.description,
            step: issue.step,
            url: issue.url,
          })),
        });
      }
    });

    return this.requireById(runId);
  }

  async finish(id: string, stopReason: StopReason): Promise<RunRecord | undefined> {
    const existing = await prisma.run.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return undefined;

    let status: RunStatus;

    switch (stopReason) {
      case "goal_completed":
        status = "completed";
        break;
      case "abandoned":
        status = "abandoned";
        break;
      case "blocked":
        status = "blocked";
        break;
      case "max_steps":
        status = "completed";
        break;
      case "fatal_error":
      default:
        status = "failed";
        break;
    }

    await prisma.run.update({
      where: { id },
      data: {
        stopReason,
        finishedAt: new Date(),
        status,
      },
    });

    return this.getById(id);
  }
}

export const runService = new RunService();