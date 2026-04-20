import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3025),
  HOST: z.string().default("0.0.0.0"),

  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),

  DATABASE_URL: z
    .string()
    .default("postgresql://postgres:postgres@localhost:5432/synthetic_users_engine"),

  REDIS_HOST: z.string().default("localhost"),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_URL: z.string().optional(),
  RUN_QUEUE_NAME: z.string().default("synthetic-user-runs"),

  SCREENSHOTS_DIR: z.string().default("artifacts/screenshots"),

  DEFAULT_HEADLESS: z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined) return true;
      return value === "true";
    }),

  DEFAULT_MAX_STEPS: z.coerce.number().int().positive().default(12),
  DEFAULT_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
});

export const env = envSchema.parse(process.env);