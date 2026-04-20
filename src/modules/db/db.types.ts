export interface DatabaseHealthStatus {
  ok: boolean;
  provider: "postgres";
}

export interface QueueHealthStatus {
  ok: boolean;
  provider: "redis";
}