import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { simulationService } from "../modules/simulation/simulation.service.js";

const createSimulationSchema = z.object({
  name: z.string().min(3),
  targetUrl: z.string().url(),
  objective: z.string().min(5),
  maxSteps: z.number().int().positive().max(100).optional(),
  profile: z.object({
    id: z.string().min(1),
    label: z.string().min(2),
    persona: z.string().min(5),
    experienceLevel: z.enum(["novice", "intermediate", "expert"]),
    behaviorStyle: z.enum(["careful", "curious", "hurried", "inconsistent"]),
    patienceScore: z.number().min(0).max(1),
    errorProneness: z.number().min(0).max(1),
    prefersExploration: z.boolean(),
  }),
});

export const simulationRoutes: FastifyPluginAsync = async (app) => {
  app.post("/simulations", async (request, reply) => {
    const payload = createSimulationSchema.parse(request.body);

    const simulation = await simulationService.create({
      name: payload.name,
      targetUrl: payload.targetUrl,
      objective: payload.objective,
      profile: payload.profile,
      ...(payload.maxSteps !== undefined ? { maxSteps: payload.maxSteps } : {}),
    });

    return reply.code(201).send({
      ok: true,
      result: simulation,
    });
  });

  app.get("/simulations", async () => {
    return {
      ok: true,
      result: await simulationService.list(),
    };
  });

  app.get("/simulations/:id", async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const simulation = await simulationService.getById(params.id);

    if (!simulation) {
      return reply.code(404).send({
        ok: false,
        error: "SIMULATION_NOT_FOUND",
      });
    }

    return {
      ok: true,
      result: simulation,
    };
  });
};