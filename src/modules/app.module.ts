import path from "node:path";
import { ensureDirectory } from "../utils/fs";
import { AudioService } from "../services/audio.service";
import { ImageService } from "../services/image.service";
import { MemoryService } from "../services/memory.service";
import { MessageOrchestratorService } from "../services/message-orchestrator.service";
import { OpenAIService } from "../services/openai.service";
import { PDFService } from "../services/pdf.service";
import { WhatsAppService } from "../services/whatsapp.service";
import { WebhookController } from "../controllers/webhook.controller";

export async function createApplicationModule(): Promise<{
  whatsappService: WhatsAppService;
  webhookController: WebhookController;
}> {
  const tempDir = path.resolve("tmp");
  await ensureDirectory(tempDir);

  const openAIService = new OpenAIService();
  const memoryService = new MemoryService(openAIService);
  const orchestrator = new MessageOrchestratorService(memoryService, openAIService);
  const audioService = new AudioService(openAIService, tempDir);
  const pdfService = new PDFService();
  const imageService = new ImageService(openAIService);

  const whatsappService = new WhatsAppService({
    orchestrator,
    audioService,
    pdfService,
    imageService,
    memoryService
  });

  const webhookController = new WebhookController(orchestrator);

  return {
    whatsappService,
    webhookController
  };
}
