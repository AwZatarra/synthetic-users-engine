import { env } from "../../shared/config.js";
import { NotFoundError } from "../../shared/errors.js";
import { prisma } from "../db/prisma.js";
import type { CreateSimulationInput, Simulation } from "./simulation.types.js";

function mapSimulation(record: {
  id: string;
  name: string;
  targetUrl: string;
  objective: string;
  maxSteps: number;
  profile: unknown;
  createdAt: Date;
  updatedAt: Date;
}): Simulation {
  return {
    id: record.id,
    name: record.name,
    targetUrl: record.targetUrl,
    objective: record.objective,
    maxSteps: record.maxSteps,
    profile: record.profile as Simulation["profile"],
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class SimulationService {
  async create(input: CreateSimulationInput): Promise<Simulation> {
    const simulation = await prisma.simulation.create({
      data: {
        name: input.name,
        targetUrl: input.targetUrl,
        objective: input.objective,
        profile: input.profile as never,
        maxSteps: input.maxSteps ?? env.DEFAULT_MAX_STEPS,
      },
    });

    return mapSimulation(simulation);
  }

  async list(): Promise<Simulation[]> {
    const simulations = await prisma.simulation.findMany({
      orderBy: {
        createdAt: "desc",
      },
    });

    return simulations.map(mapSimulation);
  }

  async getById(id: string): Promise<Simulation | undefined> {
    const simulation = await prisma.simulation.findUnique({
      where: { id },
    });

    return simulation ? mapSimulation(simulation) : undefined;
  }

  async requireById(id: string): Promise<Simulation> {
    const simulation = await this.getById(id);

    if (!simulation) {
      throw new NotFoundError("Simulation not found", { id });
    }

    return simulation;
  }
}

export const simulationService = new SimulationService();