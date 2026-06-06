import { Request, Response } from "express";
import { prisma } from "../database/prisma";

export async function healthController(_req: Request, res: Response): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;

  res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
}
