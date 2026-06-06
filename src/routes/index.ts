import { Router } from "express";
import { healthRoutes } from "./health.routes";
import { WebhookController } from "../controllers/webhook.controller";
import { createWebhookRoutes } from "./webhook.routes";

export function buildRoutes(webhookController: WebhookController): Router {
  const router = Router();

  router.use(healthRoutes);
  router.use("/webhook", createWebhookRoutes(webhookController));

  return router;
}
