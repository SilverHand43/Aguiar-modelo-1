import cors from "cors";
import express, { Application } from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { buildRoutes } from "./routes";
import { logger } from "./config/logger";
import { rateLimiter } from "./middlewares/rate-limit.middleware";
import { errorMiddleware } from "./middlewares/error.middleware";
import { WebhookController } from "./controllers/webhook.controller";

export function createApp(webhookController: WebhookController): Application {
  const app = express();

  app.use(
    pinoHttp({
      logger
    })
  );
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "15mb" }));
  app.use(rateLimiter);

  app.use("/api", buildRoutes(webhookController));

  app.use(errorMiddleware);

  return app;
}
