import pino from "pino";
import { env } from "./env";

export const logger = pino({
  level: env.WHATSAPP_LOG_LEVEL,
  transport:
    env.NODE_ENV === "development"
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard"
          }
        }
      : undefined,
  redact: {
    paths: ["req.headers.authorization", "OPENAI_API_KEY"],
    remove: true
  }
});
