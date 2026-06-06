import { MessageRole } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../database/prisma";
import { AIMessage } from "../types/ai";
import { OpenAIService } from "./openai.service";

export class MemoryService {
  constructor(private readonly openAIService: OpenAIService) {}

  async getOrCreateUser(whatsapp: string, name?: string): Promise<{ id: string; whatsapp: string; name: string | null }> {
    return prisma.user.upsert({
      where: { whatsapp },
      update: { name: name || undefined },
      create: { whatsapp, name }
    });
  }

  async saveMessage(userId: string, role: MessageRole, content: string): Promise<void> {
    await prisma.message.create({
      data: {
        userId,
        role,
        content
      }
    });
  }

  async saveDocument(userId: string, fileName: string, fileType: "pdf" | "image" | "audio", extractedText?: string): Promise<void> {
    await prisma.document.create({
      data: {
        userId,
        fileName,
        fileType,
        extractedText
      }
    });
  }

  async buildContext(userId: string): Promise<AIMessage[]> {
    const [summary, recentMessages] = await Promise.all([
      prisma.conversationSummary.findUnique({ where: { userId } }),
      prisma.message.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: env.MAX_CONTEXT_MESSAGES
      })
    ]);

    const ordered = [...recentMessages].reverse();
    const context: AIMessage[] = [];

    context.push({
      role: "system",
      content:
        "Voce e um assistente de WhatsApp profissional, objetivo e util. Responda em portugues brasileiro, com clareza e acoes praticas."
    });

    if (summary?.summary) {
      context.push({
        role: "system",
        content: `Resumo de memoria da conversa:\n${summary.summary}`
      });
    }

    for (const message of ordered) {
      context.push({
        role: message.role === "assistant" ? "assistant" : "user",
        content: message.content
      });
    }

    return context;
  }

  async refreshSummaryIfNeeded(userId: string): Promise<void> {
    const totalMessages = await prisma.message.count({ where: { userId } });
    if (totalMessages < env.SUMMARY_TRIGGER_MESSAGES) {
      return;
    }

    const history = await prisma.message.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      take: env.SUMMARY_TRIGGER_MESSAGES
    });

    const compiled = history
      .map((item) => `${item.role === "assistant" ? "Assistente" : "Usuario"}: ${item.content}`)
      .join("\n");

    const summary = await this.openAIService.summarizeConversation(compiled);

    await prisma.conversationSummary.upsert({
      where: { userId },
      update: { summary },
      create: { userId, summary }
    });
  }

  async getLatestDocumentContext(userId: string): Promise<string | null> {
    const document = await prisma.document.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" }
    });

    if (!document?.extractedText) {
      return null;
    }

    return `Documento recente (${document.fileName} - ${document.fileType}):\n${document.extractedText}`;
  }
}
