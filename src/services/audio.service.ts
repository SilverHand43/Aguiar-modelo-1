import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import { OpenAIService } from "./openai.service";

const execFileAsync = promisify(execFile);

export class AudioService {
  constructor(private readonly openAIService: OpenAIService, private readonly tempDir: string) {}

  async persistBufferAsAudio(buffer: Buffer, extension = "ogg"): Promise<string> {
    const inputPath = path.join(this.tempDir, `${randomUUID()}.${extension}`);
    await fs.writeFile(inputPath, buffer);
    return inputPath;
  }

  async normalizeAudio(inputPath: string): Promise<string> {
    const outputPath = `${inputPath}.mp3`;
    const ffmpegExecutable = ffmpegPath || "ffmpeg";

    try {
      await execFileAsync(ffmpegExecutable, ["-y", "-i", inputPath, "-ar", "16000", "-ac", "1", outputPath]);
      return outputPath;
    } catch {
      return inputPath;
    }
  }

  async transcribeFromBuffer(buffer: Buffer, extension = "ogg"): Promise<string> {
    const saved = await this.persistBufferAsAudio(buffer, extension);
    const normalized = await this.normalizeAudio(saved);

    try {
      return await this.openAIService.transcribeAudio(normalized);
    } finally {
      await Promise.allSettled([fs.unlink(saved), normalized !== saved ? fs.unlink(normalized) : Promise.resolve()]);
    }
  }
}
