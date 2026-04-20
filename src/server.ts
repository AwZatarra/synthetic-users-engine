import { buildApp } from "./app.js";
import { env } from "./shared/config.js";
import { logger } from "./shared/logger.js";

async function bootstrap() {
  const app = await buildApp();

  try {
    await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    logger.info("server_started", {
      port: env.PORT,
      host: env.HOST,
      env: env.NODE_ENV,
    });
  } catch (error) {
    logger.error("server_start_failed", {
      error: error instanceof Error ? error.message : "unknown_error",
    });
    process.exit(1);
  }
}

void bootstrap();