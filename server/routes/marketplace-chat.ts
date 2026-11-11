import { Router, type Request, type Response } from "express";
import { aiChatRateLimit } from "../lib/rate-limit";
import { truncate } from "../lib/sanitize";
import { extractIntent, synthesizeResponse, conversationalReply, rankAgents } from "../lib/groq";
import { getMemory, recordTurn } from "../lib/memory";
import { getHistory, appendTurn } from "../lib/conversation";
import { db } from "../db";
import { marketplaceAgents } from "@shared/schema";
import { eq } from "drizzle-orm";

const router = Router();

// ── POST /api/marketplace/chat ────────────────────────────────────────────────
router.post("/chat", aiChatRateLimit, async (req: Request, res: Response) => {
  const { message, sessionId } = req.body as {
    message: string;
    sessionId: string;
  };

  const safeMessage = truncate((message ?? "").trim(), 4000);
  const safeSessionId = truncate((sessionId ?? ""), 128);
  if (!safeMessage || !safeSessionId) {
    return res.status(400).json({ error: "message and sessionId are required" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  function send(event: string, data: unknown) {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  try {
    // ── 1. Load context ───────────────────────────────────────────────────────
    const [memory, history] = await Promise.all([
      getMemory(sessionId),
      Promise.resolve(getHistory(sessionId)),
    ]);

    // ── 2. Extract intent ─────────────────────────────────────────────────────
    send("status", { text: "Understanding your request..." });
    const intent = await extractIntent(message, memory, history);

    // ── 3a. Conversational path — no search ───────────────────────────────────
    if (intent.isConversational) {
      const reply = await conversationalReply(message, memory, history);
      send("text", { content: reply });
      appendTurn(sessionId, message, reply);
      send("done", {});
      res.end();
      return;
    }

    // ── 3b. Marketplace-only search ───────────────────────────────────────────
    send("status", { text: "Searching marketplace..." });

    const allAgents = await db.select().from(marketplaceAgents).where(eq(marketplaceAgents.status, "live"));

    const rankings = await rankAgents(message, allAgents.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      category: a.category,
      capabilities: a.capabilities ?? [],
      skills: a.skills ?? [],
    })));
    const scoreMap = new Map(rankings.map((r) => [r.id, r.score]));

    const marketplaceResults = allAgents
      .filter((a) => {
        const matchPricing =
          !intent.pricingPref ||
          intent.pricingPref === "any" ||
          (intent.pricingPref === "free" && (a.rate ?? 0) === 0) ||
          (intent.pricingPref === "open_source" && a.pricingModel === "open_source") ||
          (intent.pricingPref === "paid" && (a.rate ?? 0) > 0);
        return matchPricing && (scoreMap.get(a.id) ?? 0) >= 5;
      })
      .sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0))
      .slice(0, 4);

    // ── 4. Respond ────────────────────────────────────────────────────────────
    if (marketplaceResults.length === 0) {
      // No agents found — suggest creating one
      const noResultText = await conversationalReply(
        `The user searched for "${message}" but we found no matching agents in our marketplace. ` +
        `Tell them briefly no agents match, but offer to help them create one.`,
        memory,
        history
      );
      send("text", { content: noResultText });
      send("suggest_create", { query: message });
      appendTurn(sessionId, message, noResultText);
    } else {
      const responseText = await synthesizeResponse(message, marketplaceResults.length, memory, history);
      send("text", { content: responseText });

      for (const agent of marketplaceResults) {
        send("card_marketplace", { agent });
      }

      send("followup", {
        suggestions: [
          "Only show the cheapest",
          "Which one is best for enterprise?",
          "Tell me more about the top result",
        ],
      });

      appendTurn(sessionId, message, responseText);
      recordTurn(sessionId, message, marketplaceResults.map((a) => a.name).join(", ")).catch(console.error);
    }

    send("done", {});
    res.end();
  } catch (err) {
    console.error("[marketplace-chat] error:", err);
    send("error", { message: "Search failed. Please try again." });
    send("done", {});
    res.end();
  }
});

export default router;
