import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { env } from "../config/env";

export const rateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const whatsapp = req.body?.whatsapp as string | undefined;
    if (whatsapp) {
      return whatsapp;
    }

    return ipKeyGenerator(req.ip || "");
  }
});
