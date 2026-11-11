import { Router } from "express";
import { db } from "../db";
import { agentRequests, agentRequestVotes } from "@shared/schema";
import { eq, desc, and, count, sql } from "drizzle-orm";

const router = Router();

if (process.env.NODE_ENV === "production" && !process.env.ADMIN_SECRET) {
  throw new Error("ADMIN_SECRET environment variable must be set in production");
}
const ADMIN_SECRET = process.env.ADMIN_SECRET ?? (() => {
  console.warn("[WARN] ADMIN_SECRET not set — using insecure default. Set ADMIN_SECRET before deploying.");
  return "clawdbhai-admin-2026";
})();

function requireAdmin(req: any, res: any, next: any) {
  const secret = req.headers["x-admin-secret"] ?? req.query.secret;
  if (secret !== ADMIN_SECRET) return res.status(403).json({ error: "Forbidden" });
  next();
}

// GET /api/agent-requests — all requests, sorted by upvotes desc
router.get("/", async (_req, res) => {
  try {
    const requests = await db
      .select()
      .from(agentRequests)
      .orderBy(desc(agentRequests.upvotes), desc(agentRequests.createdAt));
    res.json(requests);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agent-requests — submit a new request
router.post("/", async (req, res) => {
  const { title, description, category, submitterEmail } = req.body as Record<string, any>;

  if (!title?.trim() || title.trim().length < 5) {
    return res.status(400).json({ error: "Title must be at least 5 characters" });
  }
  if (!description?.trim() || description.trim().length < 10) {
    return res.status(400).json({ error: "Description must be at least 10 characters" });
  }

  try {
    const [request] = await db
      .insert(agentRequests)
      .values({
        title: title.trim(),
        description: description.trim(),
        category: category?.trim() || "General",
        submitterEmail: submitterEmail?.trim() || null,
      })
      .returning();
    res.status(201).json(request);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agent-requests/:id/upvote — one vote per session
router.post("/:id/upvote", async (req, res) => {
  const { sessionId } = req.body as { sessionId?: string };
  if (!sessionId) return res.status(400).json({ error: "sessionId required" });

  try {
    // Check existing vote
    const existing = await db
      .select({ id: agentRequestVotes.id })
      .from(agentRequestVotes)
      .where(
        and(
          eq(agentRequestVotes.requestId, req.params.id),
          eq(agentRequestVotes.sessionId, sessionId)
        )
      )
      .limit(1);

    async function recalcAndRespond(voted: boolean) {
      const [agg] = await db
        .select({ total: count() })
        .from(agentRequestVotes)
        .where(eq(agentRequestVotes.requestId, req.params.id));
      const total = Number(agg?.total ?? 0);
      await db
        .update(agentRequests)
        .set({ upvotes: total })
        .where(eq(agentRequests.id, req.params.id));
      return res.json({ voted, upvotes: total });
    }

    if (existing.length > 0) {
      // Toggle off — remove vote
      await db.delete(agentRequestVotes).where(eq(agentRequestVotes.id, existing[0].id));
      return recalcAndRespond(false);
    }

    // Add vote
    await db.insert(agentRequestVotes).values({ requestId: req.params.id, sessionId });
    return recalcAndRespond(true);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/agent-requests/:id/voted?sessionId=xxx — check vote status
router.get("/:id/voted", async (req, res) => {
  const { sessionId } = req.query as { sessionId?: string };
  if (!sessionId) return res.json({ voted: false });

  try {
    const existing = await db
      .select({ id: agentRequestVotes.id })
      .from(agentRequestVotes)
      .where(
        and(
          eq(agentRequestVotes.requestId, req.params.id),
          eq(agentRequestVotes.sessionId, sessionId)
        )
      )
      .limit(1);
    res.json({ voted: existing.length > 0 });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/agent-requests/:id — admin: update status / built_slug
router.patch("/:id", requireAdmin, async (req, res) => {
  const { status, builtSlug } = req.body as { status?: string; builtSlug?: string };

  const allowed = ["open", "in_review", "built"];
  if (status && !allowed.includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const patch: Record<string, any> = {};
  if (status !== undefined)    patch.status = status;
  if (builtSlug !== undefined) patch.builtSlug = builtSlug || null;

  if (Object.keys(patch).length === 0) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  try {
    const [updated] = await db
      .update(agentRequests)
      .set(patch)
      .where(eq(agentRequests.id, req.params.id))
      .returning();
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/agent-requests/:id — admin: remove spam
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    await db.delete(agentRequests).where(eq(agentRequests.id, req.params.id));
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
