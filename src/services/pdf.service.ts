import { PDFParse } from "pdf-parse";
import { AppError } from "../utils/app-error";

export class PDFService {
  async extractText(buffer: Buffer): Promise<string> {
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy();

    const text = result.text?.trim();

    if (!text) {
      throw new AppError("Nao foi possivel extrair texto do PDF", 422);
    }

    return text;
  }
}
