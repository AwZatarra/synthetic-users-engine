import { Worker } from "bullmq";
import { env } from "../shared/config.js";
import { logger } from "../shared/logger.js";
import { redisConnection } from "../modules/queue/redis.connection.js";
import type { RunQueueJobData } from "../modules/queue/run-queue.js";
import { runOrchestratorService } from "../modules/orchestrator/run-orchestrator.service.js";

const worker = new Worker<RunQueueJobData>(
  env.RUN_QUEUE_NAME,
  async (job) => {
    logger.info("run_worker_job_started", {
      jobId: job.id,
      runId: job.data.runId,
    });

    const result = await runOrchestratorService.autoRun(job.data.runId);

    logger.info("run_worker_job_completed", {
      jobId: job.id,
      runId: job.data.runId,
      stopReason: result.summary.stop_reason,
    });

    return {
      runId: job.data.runId,
      stopReason: result.summary.stop_reason,
      metrics: result.summary.metrics,
    };
  },
  {
    connection: redisConnection,
    concurrency: 2,
  },
);

worker.on("failed", (job, error) => {
  logger.error("run_worker_job_failed", {
    jobId: job?.id,
    runId: job?.data.runId,
    error: error.message,
  });
});

worker.on("error", (error) => {
  logger.error("run_worker_error", {
    error: error.message,
  });
});

logger.info("run_worker_started", {
  queueName: env.RUN_QUEUE_NAME,
});