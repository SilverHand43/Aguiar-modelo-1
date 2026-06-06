import fs from "node:fs";
import OpenAI from "openai";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { AIMessage } from "../types/ai";
import { AppError } from "../utils/app-error";

export class OpenAIService {
  private readonly client: OpenAI;

  constructor() {
    this.client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  }

  private rethrowAsAppError(error: unknown, operation: string): never {
    const status =
      typeof error === "object" && error !== null && "status" in error && typeof (error as { status?: unknown }).status === "number"
        ? ((error as { status: number }).status as number)
        : undefined;

    const code =
      typeof error === "object" && error !== null && "code" in error && typeof (error as { code?: unknown }).code === "string"
        ? ((error as { code: string }).code as string)
        : undefined;

    if (status === 401 || code === "invalid_api_key") {
      throw new AppError("OpenAI API key invalida. Verifique a credencial configurada no ambiente.", 401);
    }

    if (status === 429 || code === "insufficient_quota") {
      throw new AppError("Cota da OpenAI excedida. Verifique plano e billing antes de continuar.", 429);
    }

    logger.error({ err: error, operation }, "OpenAI request failed");
    throw new AppError("Falha ao comunicar com a OpenAI no momento.", 502);
  }

  async generateTextReply(messages: AIMessage[]): Promise<string> {
    try {
      const response = await this.client.responses.create({
        model: env.OPENAI_CHAT_MODEL,
        input: messages.map((item) => ({
          role: item.role,
          content: [{ type: "input_text", text: item.content }]
        }))
      });

      const text = response.output_text?.trim();
      if (!text) {
        logger.warn({ responseId: response.id }, "OpenAI returned empty text output");
        return "Desculpe, nao consegui gerar uma resposta agora. Tente novamente em instantes.";
      }

      return text;
    } catch (error) {
      this.rethrowAsAppError(error, "generateTextReply");
    }
  }

  async transcribeAudio(filePath: string): Promise<string> {
    try {
      const transcription = await this.client.audio.transcriptions.create({
        file: fs.createReadStream(filePath),
        model: env.OPENAI_WHISPER_MODEL
      });

      return transcription.text;
    } catch (error) {
      this.rethrowAsAppError(error, "transcribeAudio");
    }
  }

  async analyzeImage(base64Image: string, mimeType: string, prompt: string): Promise<string> {
    try {
      const response = await this.client.responses.create({
        model: env.OPENAI_VISION_MODEL,
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: prompt },
              {
                type: "input_image",
                image_url: `data:${mimeType};base64,${base64Image}`,
                detail: "auto"
              }
            ]
          }
        ]
      });

      return response.output_text?.trim() || "Nao foi possivel analisar a imagem agora.";
    } catch (error) {
      this.rethrowAsAppError(error, "analyzeImage");
    }
  }

  async summarizeConversation(conversationText: string): Promise<string> {
    try {
      const response = await this.client.responses.create({
        model: env.OPENAI_CHAT_MODEL,
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text: "Resuma a conversa com foco em fatos, preferencias do usuario e proximos passos. Maximo 8 linhas."
              }
            ]
          },
          {
            role: "user",
            content: [{ type: "input_text", text: conversationText }]
          }
        ]
      });

      return response.output_text?.trim() || "Resumo indisponivel.";
    } catch (error) {
      this.rethrowAsAppError(error, "summarizeConversation");
    }
  }
}
