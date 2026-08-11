import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  WHATSAPP_VERIFY_TOKEN: z.string().min(24),
  META_APP_SECRET: z.string().min(16),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  AGENT_MODE: z.enum(["approval", "automatic"]).default("approval")
});

export const config = schema.parse(process.env);

