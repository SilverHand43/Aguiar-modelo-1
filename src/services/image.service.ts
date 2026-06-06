import { OpenAIService } from "./openai.service";

export class ImageService {
  constructor(private readonly openAIService: OpenAIService) {}

  async describeImage(buffer: Buffer, mimeType: string, userPrompt?: string): Promise<string> {
    const prompt = userPrompt || "Descreva a imagem em detalhes e destaque pontos relevantes para uma conversa no WhatsApp.";
    const base64 = buffer.toString("base64");
    return this.openAIService.analyzeImage(base64, mimeType, prompt);
  }
}
