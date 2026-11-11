import { Router } from "express";
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { db } from "../db";
import { developers } from "@shared/schema";
import { eq } from "drizzle-orm";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

// ── AES-256-GCM helpers ────────────────────────────────────────────────────────

function getEncryptionKey(): Buffer {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error("ENCRYPTION_KEY must be a 64-char hex string (32 bytes)");
  }
  return Buffer.from(hex, "hex");
}

function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv  = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc  = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag  = cipher.getAuthTag();
  // Format: iv(12) + tag(16) + ciphertext — base64 encoded
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

function decrypt(encoded: string): string {
  const key = getEncryptionKey();
  const buf = Buffer.from(encoded, "base64");
  const iv  = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(enc) + decipher.final("utf8");
}

export function decryptGroqKey(encoded: string): string {
  return decrypt(encoded);
}

// ── Routes ─────────────────────────────────────────────────────────────────────

/** GET /api/settings */
router.get("/", requireAuth, async (req: any, res) => {
  try {
    const [dev] = await db
      .select({ groqApiKey: developers.groqApiKey })
      .from(developers)
      .where(eq(developers.id, req.user.id));

    const hasGroqKey = !!dev?.groqApiKey;
    let groqKeyMasked: string | null = null;
    if (hasGroqKey) {
      try {
        const plain = decrypt(dev.groqApiKey!);
        groqKeyMasked = plain.slice(0, 7) + "..." + plain.slice(-4);
      } catch {
        groqKeyMasked = "sk-...????";
      }
    }

    res.json({ hasGroqKey, groqKeyMasked });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/settings/groq-key  — save (or replace) encrypted Groq API key */
router.post("/groq-key", requireAuth, async (req: any, res) => {
  const { key } = req.body ?? {};
  if (!key?.trim()) return res.status(400).json({ error: "key is required" });
  if (!key.startsWith("gsk_") && !key.startsWith("sk-")) {
    return res.status(400).json({ error: "Invalid Groq API key format" });
  }

  try {
    const encrypted = encrypt(key.trim());
    await db
      .update(developers)
      .set({ groqApiKey: encrypted })
      .where(eq(developers.id, req.user.id));
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** DELETE /api/settings/groq-key  — remove Groq API key */
router.delete("/groq-key", requireAuth, async (req: any, res) => {
  try {
    await db
      .update(developers)
      .set({ groqApiKey: null })
      .where(eq(developers.id, req.user.id));
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
