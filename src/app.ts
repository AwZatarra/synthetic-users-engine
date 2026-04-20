import path from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import fastifyStatic from "@fastify/static";

import { env } from "./shared/config.js";
import { logger } from "./shared/logger.js";
import { AppError } from "./shared/errors.js";
import { healthRoutes } from "./routes/health.js";
import { simulationRoutes } from "./routes/simulations.js";
import { runRoutes } from "./routes/runs.js";

declare module "fastify" {
  interface FastifyInstance {
    config: typeof env;
  }
}

function isValidationLikeError(
  error: unknown,
): error is { issues: unknown; message?: string } {
  return typeof error === "object" && error !== null && "issues" in error;
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
  });

  app.decorate("config", env);

  await app.register(cors, {
    origin: true,
  });

  await app.register(sensible);

  await app.register(swagger, {
    openapi: {
      info: {
        title: "Synthetic Users Engine API",
        description: "Backend API for AI-driven synthetic user simulations",
        version: "0.1.0",
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: "/docs",
  });

  await app.register(fastifyStatic, {
    root: path.resolve("artifacts"),
    prefix: "/artifacts/",
    decorateReply: false,
  });

  app.get("/", async () => {
    return {
      ok: true,
      service: "synthetic-users-engine",
      version: "0.1.0",
      docs: "/docs",
    };
  });

  await app.register(healthRoutes, { prefix: "/api/v1" });
  await app.register(simulationRoutes, { prefix: "/api/v1" });
  await app.register(runRoutes, { prefix: "/api/v1" });

  app.setErrorHandler((error, request, reply) => {
    const errorMessage = error instanceof Error ? error.message : "unknown_error";
    const errorStack = error instanceof Error ? error.stack : undefined;

    logger.error("request_failed", {
      path: request.url,
      method: request.method,
      error: errorMessage,
      stack: errorStack,
    });

    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        ok: false,
        error: error.code,
        message: error.message,
        details: error.details,
      });
    }

    if (isValidationLikeError(error)) {
      return reply.code(400).send({
        ok: false,
        error: "VALIDATION_ERROR",
        message: error.message ?? "Request validation failed",
        details: error,
      });
    }

    return reply.code(500).send({
      ok: false,
      error: "INTERNAL_ERROR",
      message: "Unexpected server error",
    });
  });

  return app;
}