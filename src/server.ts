import { env } from "./config/env";
import { logger } from "./config/logger";
import { disconnectPrisma } from "./database/prisma";
import { createApplicationModule } from "./modules/app.module";
import { createApp } from "./app";

async function bootstrap(): Promise<void> {
  const { whatsappService, webhookController } = await createApplicationModule();
  const app = createApp(webhookController);

  app.listen(env.PORT, async () => {
    logger.info({ port: env.PORT }, "HTTP server started");

    try {
      await whatsappService.connect();
    } catch (error) {
      logger.error({ err: error }, "Failed to connect WhatsApp service");
    }
  });

  const gracefulShutdown = async (signal: string): Promise<void> => {
    logger.warn({ signal }, "Shutting down application");
    await disconnectPrisma();
    process.exit(0);
  };

  process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  logger.fatal({ err: error }, "Application failed to start");
  process.exit(1);
});
