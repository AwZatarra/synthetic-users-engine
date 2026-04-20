import { Job, Queue, QueueEvents } from "bullmq";
import { env } from "../../shared/config.js";
import { redisConnection } from "./redis.connection.js";

export interface RunQueueJobData {
  runId: string;
}

function buildRunJobId(runId: string): string {
  return `run-${runId}`;
}

export const runQueue = new Queue<RunQueueJobData>(env.RUN_QUEUE_NAME, {
  connection: redisConnection,
});

export const runQueueEvents = new QueueEvents(env.RUN_QUEUE_NAME, {
  connection: redisConnection,
});

export async function enqueueRun(runId: string): Promise<Job<RunQueueJobData>> {
  return runQueue.add(
    "auto-run",
    { runId },
    {
      jobId: buildRunJobId(runId),
      removeOnComplete: false,
      removeOnFail: false,
    },
  );
}

export async function getRunJob(runId: string): Promise<Job<RunQueueJobData> | null> {
  const job = await Job.fromId(runQueue, buildRunJobId(runId));
  return job ?? null;
}