import { Router } from "express";
import { db } from "../db";
import { chatMessages, marketplaceAgents, usageEvents, developers } from "@shared/schema";
import { eq, desc, asc, isNull, and } from "drizzle-orm";
import { validateChatRequest, getUserPlan } from "../lib/entitlements";
import { decryptGroqKey } from "./settings";
import { chatCompletion } from "../lib/llm-router";
import { PLANS, CHAT_MODELS, bestModelForPlan, planCanAccessModel, type ModelId } from "../lib/plans";
import { dashboardChatRateLimit } from "../lib/rate-limit";
import { wrapUntrusted, truncate } from "../lib/sanitize";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

const HISTORY_LIMIT = 20;
const DEFAULT_MODEL: ModelId = "llama-3.1-8b-instant";

// ── Chat system prompt (injected for all models) ──────────────────────────────
function buildSystemPrompt(userName: string, agentContext: string): string {
  const safeName = wrapUntrusted(truncate(userName, 100));
  return `You are Clawdbot — the personal AI assistant for ${safeName} on the Clawdbhai platform.

Clawdbhai is a marketplace where people create, run, and sell AI agents.

Your job is to help ${safeName} with:
- Any question, task, or research
- Creating AI agents (see AGENT CREATION PROTOCOL below)
- Recommending marketplace agents for their needs
- Anything else they need

Be conversational, concise, and direct.

${agentContext}

═══════════════════════════════════════
AGENT CREATION PROTOCOL — follow exactly
═══════════════════════════════════════
When the user asks you to create, build, or make an agent:

1. Write one brief sentence confirming what you're building.
2. Output the following block EXACTLY as shown — no markdown fences, no extra keys, valid JSON:

AGENT_DRAFT_START
{
  "name": "Short punchy agent name",
  "tagline": "One sentence — what it does and for whom",
  "category": "one of: Legal, Financial Modeling, Engineering, Marketing, Research, Creative Production, E-commerce, HR, Sales, Customer Support, Data, Other",
  "soul": "3-5 sentences describing the agent's expertise, approach, and tone",
  "tools": ["web_search", "web_fetch"],
  "capabilities": ["Does X", "Does Y", "Does Z"],
  "skills": ["Skill One", "Skill Two"],
  "pricingModel": "free",
  "rate": 0,
  "avatarSeed": "oneword"
}
AGENT_DRAFT_END

3. Write one follow-up sentence: "Confirm below to save it to your My Agents, or edit any detail first."

Rules:
- tools must be a subset of: ["web_search", "web_fetch", "exec"]
- capabilities: 3-6 items, each starting with a verb
- skills: 2-4 short labels
- pricingModel: "free" unless the user explicitly says paid
- rate: always 0 unless pricingModel is "paid"
- NEVER wrap the JSON block in markdown code fences
- The JSON must be parseable by JSON.parse()
═══════════════════════════════════════`;
}

// GET /api/dashboard/history
router.get("/history", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const messages = await db
      .select()
      .from(chatMessages)
      .where(and(eq(chatMessages.userId, user.id), isNull(chatMessages.source)))
      .orderBy(asc(chatMessages.createdAt))
      .limit(200);
    res.json(messages);
  } catch {
    res.status(500).json({ error: "An unexpected error occurred. Please try again." });
  }
});

// POST /api/dashboard/chat — SSE: tier-enforced chat with model selection
router.post("/chat", requireAuth, dashboardChatRateLimit, async (req, res) => {
  const user = req.user as any;
  const { message, model: requestedModel } = req.body as {
    message?: string;
    model?: string;
  };

  if (!message?.trim()) {
    return res.status(400).json({ error: "message is required" });
  }

  // Resolve model: validate the requested model, fall back to plan default
  const planId = await getUserPlan(user.id);
  let modelId: ModelId = DEFAULT_MODEL;
  if (requestedModel && planCanAccessModel(planId, requestedModel as ModelId)) {
    modelId = requestedModel as ModelId;
  } else if (requestedModel) {
    // Requested model not allowed — silently fall back to best available
    modelId = bestModelForPlan(planId);
  }

  // ── Skip quota check if user has their own Groq API key ───────────────────
  const [devRow] = await db
    .select({ groqApiKey: developers.groqApiKey })
    .from(developers)
    .where(eq(developers.id, user.id));
  const userHasGroqKey = !!devRow?.groqApiKey;

  // ── Entitlement validation (returns HTTP error before SSE starts) ──────────
  let outputTokenLimit = 8192; // default for bring-your-own-key users
  if (!userHasGroqKey) {
    const check = await validateChatRequest(user.id, modelId, message.trim());
    if (!check.ok) {
      return res.status(check.httpStatus).json({
        error: check.message,
        code: check.code,
        details: check.details,
      });
    }
    outputTokenLimit = check.outputTokenLimit;
  }

  // ── SSE setup ──────────────────────────────────────────────────────────────
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (event: string, data: object) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 15_000);
  const finish = () => { clearInterval(heartbeat); res.end(); };
  res.on("close", finish);

  try {
    // 1. Store user message
    const [userMsg] = await db
      .insert(chatMessages)
      .values({ userId: user.id, role: "user", content: message.trim(), model: null })
      .returning();

    send("user_message", { id: userMsg.id, content: userMsg.content, createdAt: userMsg.createdAt });
    send("thinking", {});

    // 2. Build conversation context
    const history = await db
      .select()
      .from(chatMessages)
      .where(and(eq(chatMessages.userId, user.id), isNull(chatMessages.source)))
      .orderBy(desc(chatMessages.createdAt))
      .limit(HISTORY_LIMIT + 1);

    const contextMessages = history
      .filter((m) => m.id !== userMsg.id)
      .reverse()
      .slice(-HISTORY_LIMIT);

    const userAgents = await db
      .select({ name: marketplaceAgents.name, tagline: marketplaceAgents.tagline })
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.developerId, user.id))
      .limit(10);

    const agentContext = userAgents.length > 0
      ? `${user.name || "This user"}'s existing agents:\n${userAgents.map((a) => `- ${a.name}: ${a.tagline}`).join("\n")}`
      : `${user.name || "This user"} has no agents yet.`;

    // 3. Build messages array for LLM
    const llmMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: buildSystemPrompt(user.name || "User", agentContext) },
      ...contextMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user", content: message.trim() },
    ];

    // 4. Call LLM via router
    let userGroqKey: string | undefined;
    if (userHasGroqKey && devRow?.groqApiKey) {
      try { userGroqKey = decryptGroqKey(devRow.groqApiKey); } catch {}
    }
    const result = await chatCompletion(modelId, llmMessages, outputTokenLimit, userGroqKey);

    // Strip <think>...</think> reasoning blocks (emitted by Qwen3 and similar models)
    result.content = result.content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

    // 5+6. Store assistant message and record usage atomically
    const [assistantMsg] = await db.transaction(async (tx) => {
      const [msg] = await tx
        .insert(chatMessages)
        .values({ userId: user.id, role: "assistant", content: result.content, model: modelId })
        .returning();
      await tx.insert(usageEvents).values({
        userId: user.id,
        model: modelId,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        messageId: msg.id,
      });
      return [msg];
    });

    send("done", {
      id: assistantMsg.id,
      content: assistantMsg.content,
      createdAt: assistantMsg.createdAt,
      model: modelId,
      usage: {
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
      },
    });
  } catch (err: any) {
    send("error", { message: err.message ?? "Something went wrong", code: "SERVER_ERROR" });
  } finally {
    finish();
  }
});

// DELETE /api/dashboard/history
router.delete("/history", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    await db.delete(chatMessages).where(and(eq(chatMessages.userId, user.id), isNull(chatMessages.source)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "An unexpected error occurred. Please try again." });
  }
});

export default router;
