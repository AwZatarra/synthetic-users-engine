import type { FastifyPluginAsync } from "fastify";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health", async () => {
    return {
      ok: true,
      service: "synthetic-users-engine",
      environment: app.config.NODE_ENV,
      timestamp: new Date().toISOString(),
    };
  });
};