import { MessageRole } from "@prisma/client";
import { MemoryService } from "./memory.service";
import { OpenAIService } from "./openai.service";

export class MessageOrchestratorService {
  constructor(private readonly memoryService: MemoryService, private readonly openAIService: OpenAIService) {}

  async handleText(whatsapp: string, text: string, userName?: string): Promise<string> {
    const user = await this.memoryService.getOrCreateUser(whatsapp, userName);
    await this.memoryService.saveMessage(user.id, MessageRole.user, text);

    const context = await this.memoryService.buildContext(user.id);
    const documentContext = await this.memoryService.getLatestDocumentContext(user.id);
    if (documentContext) {
      context.push({
        role: "system",
        content: documentContext
      });
    }

    const answer = await this.openAIService.generateTextReply(context);

    await this.memoryService.saveMessage(user.id, MessageRole.assistant, answer);
    await this.memoryService.refreshSummaryIfNeeded(user.id);

    return answer;
  }
}
