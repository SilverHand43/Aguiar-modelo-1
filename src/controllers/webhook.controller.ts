import { Request, Response } from "express";
import { z } from "zod";
import { MessageOrchestratorService } from "../services/message-orchestrator.service";

const inboundSchema = z.object({
  whatsapp: z.string().min(6),
  name: z.string().optional(),
  message: z.string().min(1)
});

export class WebhookController {
  constructor(private readonly orchestrator: MessageOrchestratorService) {}

  inbound = async (req: Request, res: Response): Promise<void> => {
    const payload = inboundSchema.parse(req.body);

    const response = await this.orchestrator.handleText(payload.whatsapp, payload.message, payload.name);

    res.status(200).json({
      response
    });
  };
}
