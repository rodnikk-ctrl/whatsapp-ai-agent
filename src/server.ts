import express from "express";
import { config } from "./config.js";
import { db } from "./db.js";
import { extractIncomingMessages, verifyMetaSignature } from "./whatsapp.js";

const app = express();

app.use(
  express.json({
    limit: "1mb",
    verify: (request, _response, buffer) => {
      (request as express.Request).rawBody = Buffer.from(buffer);
    }
  })
);

app.get("/health", async (_request, response) => {
  try {
    await db.query("select 1");
    response.json({ ok: true, database: "connected", mode: config.AGENT_MODE });
  } catch {
    response.status(503).json({ ok: false, database: "unavailable" });
  }
});

app.get("/webhooks/whatsapp", (request, response) => {
  const mode = request.query["hub.mode"];
  const token = request.query["hub.verify_token"];
  const challenge = request.query["hub.challenge"];

  if (mode === "subscribe" && token === config.WHATSAPP_VERIFY_TOKEN && typeof challenge === "string") {
    response.status(200).send(challenge);
    return;
  }

  response.sendStatus(403);
});

app.post("/webhooks/whatsapp", async (request, response) => {
  if (!verifyMetaSignature(request)) {
    response.sendStatus(401);
    return;
  }

  // Acknowledge quickly so Meta does not retry while processing continues.
  response.sendStatus(200);

  const messages = extractIncomingMessages(request.body);
  for (const message of messages) {
    try {
      await db.query(
        `select ingest_whatsapp_message($1, $2, $3, $4, $5, $6)`,
        [
          message.phoneNumberId,
          message.messageId,
          message.sender,
          message.type,
          message.text,
          message.receivedAt
        ]
      );
    } catch (error) {
      // Deliberately omit message content and credentials from logs.
      console.error("WhatsApp message ingestion failed", {
        messageId: message.messageId,
        error: error instanceof Error ? error.message : "unknown error"
      });
    }
  }
});

app.listen(config.PORT, () => {
  console.log(`WhatsApp AI Agent listening on port ${config.PORT} in ${config.AGENT_MODE} mode`);
});
