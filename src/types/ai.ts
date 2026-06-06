export type ChatRole = "system" | "user" | "assistant";

export interface AIMessage {
  role: ChatRole;
  content: string;
}

export interface IncomingMessageContext {
  whatsapp: string;
  userName?: string;
  text: string;
}
