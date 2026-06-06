import path from "node:path";
import {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  makeWASocket,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";
import mime from "mime-types";
import qrcode from "qrcode-terminal";
import { logger } from "../config/logger";
import { env } from "../config/env";
import { ensureDirectory } from "../utils/fs";
import { AudioService } from "./audio.service";
import { ImageService } from "./image.service";
import { MemoryService } from "./memory.service";
import { MessageOrchestratorService } from "./message-orchestrator.service";
import { PDFService } from "./pdf.service";

type AnyMessage = any;

type RuntimeDependencies = {
  orchestrator: MessageOrchestratorService;
  audioService: AudioService;
  pdfService: PDFService;
  imageService: ImageService;
  memoryService: MemoryService;
};

export class WhatsAppService {
  private socket: any;

  constructor(private readonly deps: RuntimeDependencies) {}

  async connect(): Promise<void> {
    const authPath = env.WHATSAPP_SESSION_PATH;
    await ensureDirectory(authPath);

    const { state, saveCreds } = await useMultiFileAuthState(authPath);

    this.socket = makeWASocket({
      auth: state,
      browser: Browsers.windows("Desktop")
    });

    this.socket.ev.on("creds.update", saveCreds);

    this.socket.ev.on("connection.update", async (update: any) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        qrcode.generate(qr, { small: true });
        logger.info("QR code generated. Escaneie no WhatsApp para autenticar.");
      }

      if (connection === "open") {
        logger.info("WhatsApp connected");
      }

      if (connection === "close") {
        const shouldReconnect =
          (lastDisconnect?.error?.output?.statusCode as number | undefined) !== DisconnectReason.loggedOut;

        logger.warn({ shouldReconnect }, "WhatsApp disconnected");
        if (shouldReconnect) {
          await this.connect();
        }
      }
    });

    this.socket.ev.on("messages.upsert", async ({ messages }: AnyMessage) => {
      for (const message of messages) {
        await this.handleIncomingMessage(message);
      }
    });
  }

  async sendMessage(to: string, text: string): Promise<void> {
    if (!this.socket) {
      throw new Error("WhatsApp socket not initialized");
    }

    await this.socket.sendMessage(to, { text });
  }

  private async handleIncomingMessage(message: AnyMessage): Promise<void> {
    if (!message?.message || message.key.fromMe) {
      return;
    }

    const remoteJid: string | undefined = message.key.remoteJid;
    if (!remoteJid || remoteJid.endsWith("@g.us")) {
      return;
    }

    const whatsapp = remoteJid.replace("@s.whatsapp.net", "");
    const pushName = message.pushName as string | undefined;
    const body = message.message;

    try {
      if (body.conversation || body.extendedTextMessage?.text) {
        const text = body.conversation || body.extendedTextMessage?.text;
        const response = await this.deps.orchestrator.handleText(whatsapp, text, pushName);
        await this.sendMessage(remoteJid, response);
        return;
      }

      if (body.audioMessage) {
        const buffer = (await downloadMediaMessage(message, "buffer", {})) as Buffer;
        const mimetype = body.audioMessage.mimetype || "audio/ogg";
        const extension = mime.extension(mimetype) || "ogg";

        const transcript = await this.deps.audioService.transcribeFromBuffer(buffer, extension);
        const answer = await this.deps.orchestrator.handleText(
          whatsapp,
          `Transcricao de audio enviada pelo usuario: ${transcript}`,
          pushName
        );

        const user = await this.deps.memoryService.getOrCreateUser(whatsapp, pushName);
        await this.deps.memoryService.saveDocument(user.id, `audio-${Date.now()}.${extension}`, "audio", transcript);

        await this.sendMessage(remoteJid, answer);
        return;
      }

      if (body.documentMessage?.mimetype === "application/pdf") {
        const buffer = (await downloadMediaMessage(message, "buffer", {})) as Buffer;
        const extractedText = await this.deps.pdfService.extractText(buffer);
        const fileName = body.documentMessage.fileName || `document-${Date.now()}.pdf`;

        const user = await this.deps.memoryService.getOrCreateUser(whatsapp, pushName);
        await this.deps.memoryService.saveDocument(user.id, fileName, "pdf", extractedText);

        const answer = await this.deps.orchestrator.handleText(
          whatsapp,
          `Recebi o PDF ${fileName}. Conteudo extraido:\n${extractedText.slice(0, 6000)}`,
          pushName
        );

        await this.sendMessage(remoteJid, answer);
        return;
      }

      if (body.imageMessage) {
        const buffer = (await downloadMediaMessage(message, "buffer", {})) as Buffer;
        const mimetype = body.imageMessage.mimetype || "image/jpeg";
        const caption = body.imageMessage.caption as string | undefined;

        const description = await this.deps.imageService.describeImage(buffer, mimetype, caption);

        const user = await this.deps.memoryService.getOrCreateUser(whatsapp, pushName);
        await this.deps.memoryService.saveDocument(user.id, `image-${Date.now()}.${mime.extension(mimetype) || "jpg"}`, "image", description);

        const answer = await this.deps.orchestrator.handleText(
          whatsapp,
          `Descricao da imagem enviada pelo usuario:\n${description}`,
          pushName
        );

        await this.sendMessage(remoteJid, answer);
        return;
      }

      await this.sendMessage(remoteJid, "Tipo de mensagem ainda nao suportado. Envie texto, audio, PDF ou imagem.");
    } catch (error) {
      logger.error({ err: error }, "Failed to process incoming WhatsApp message");
      await this.sendMessage(remoteJid, "Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.");
    }
  }
}
