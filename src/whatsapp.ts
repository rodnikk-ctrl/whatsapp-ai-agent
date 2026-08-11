import crypto from "node:crypto";
import type { Request } from "express";
import { config } from "./config.js";

export function verifyMetaSignature(request: Request): boolean {
  const signature = request.header("x-hub-signature-256");
  const rawBody = request.rawBody;

  if (!signature || !rawBody) return false;

  const expected = `sha256=${crypto
    .createHmac("sha256", config.META_APP_SECRET)
    .update(rawBody)
    .digest("hex")}`;

  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  return (
    actualBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(actualBuffer, expectedBuffer)
  );
}

export type IncomingMessage = {
  messageId: string;
  phoneNumberId: string;
  sender: string;
  type: string;
  text: string | null;
  receivedAt: Date;
};

export function extractIncomingMessages(payload: unknown): IncomingMessage[] {
  const output: IncomingMessage[] = [];
  const root = payload as Record<string, unknown>;
  const entries = Array.isArray(root?.entry) ? root.entry : [];

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      const messages = Array.isArray(value?.messages) ? value.messages : [];

      if (typeof phoneNumberId !== "string") continue;

      for (const message of messages) {
        if (typeof message?.id !== "string" || typeof message?.from !== "string") continue;

        output.push({
          messageId: message.id,
          phoneNumberId,
          sender: message.from,
          type: typeof message.type === "string" ? message.type : "unknown",
          text: typeof message?.text?.body === "string" ? message.text.body : null,
          receivedAt: new Date(Number(message.timestamp ?? 0) * 1000)
        });
      }
    }
  }

  return output;
}

