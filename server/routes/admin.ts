import { Router } from "express";
import { db } from "../db";
import { marketplaceAgents, agentReviews } from "@shared/schema";
import { eq, desc, avg } from "drizzle-orm";
import { sendApprovalEmail, sendRejectionEmail } from "../lib/email";
import { generateAgentFile } from "../lib/agent-file";
import { securityLog, requestIp } from "../lib/security-log";
import { authRateLimit } from "../lib/rate-limit";

const router = Router();

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "clawdbhai-admin-2026";

function requireAdmin(req: any, res: any, next: any) {
  const secret = req.headers["x-admin-secret"] ?? req.query.secret;
  if (secret !== ADMIN_SECRET) return res.status(403).json({ error: "Forbidden" });
  next();
}

// GET /api/admin/agents — all agents (all statuses), newest first
router.get("/agents", authRateLimit, requireAdmin, async (_req, res) => {
  try {
    const agents = await db
      .select()
      .from(marketplaceAgents)
      .orderBy(desc(marketplaceAgents.createdAt));
    res.json(agents);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/admin/agents/:id — update status, featured, isNew flags
router.patch("/agents/:id", authRateLimit, requireAdmin, async (req, res) => {
  const { status, featured, isNew } = req.body as {
    status?: string;
    featured?: boolean;
    isNew?: boolean;
  };

  const patch: Record<string, any> = { updatedAt: new Date() };

  if (status !== undefined) {
    const allowed = ["pending", "live", "rejected", "archived"];
    if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid status" });
    patch.status = status;
  }
  if (featured !== undefined) patch.featured = featured;
  if (isNew !== undefined)    patch.isNew = isNew;

  try {
    const [updated] = await db
      .update(marketplaceAgents)
      .set(patch)
      .where(eq(marketplaceAgents.id, req.params.id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Not found" });

    // Audit log every admin action on agent records
    securityLog("admin.agent_status_changed", {
      ip: requestIp(req),
      resource: "agent",
      resourceId: updated.id,
      reason: status !== undefined ? `status→${status}` : `flags updated`,
    });

    // Fire email notifications on status transitions
    if (status === "live" && updated.submitterEmail) {
      sendApprovalEmail(updated.submitterEmail, updated.name, updated.slug).catch(console.warn);
    } else if (status === "rejected" && updated.submitterEmail) {
      sendRejectionEmail(updated.submitterEmail, updated.name).catch(console.warn);
    }

    // Regenerate .clawdbot file on approval
    if (status === "live") {
      generateAgentFile(updated)
        .then((fileData) =>
          db.update(marketplaceAgents)
            .set({ agentFile: JSON.stringify(fileData, null, 2) })
            .where(eq(marketplaceAgents.id, updated.id))
        )
        .catch(console.warn);
    }

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/admin/reviews/:id — remove a review, recalculate agent rating
router.delete("/reviews/:id", authRateLimit, requireAdmin, async (req, res) => {
  try {
    // Get the review first so we know which agent to recalculate
    const rows = await db
      .select()
      .from(agentReviews)
      .where(eq(agentReviews.id, req.params.id))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });
    const agentId = rows[0].agentId;

    await db.delete(agentReviews).where(eq(agentReviews.id, req.params.id));

    securityLog("admin.review_deleted", {
      ip: requestIp(req),
      resource: "review",
      resourceId: req.params.id,
      reason: `agentId:${agentId}`,
    });

    // Recalculate average rating
    if (agentId) {
      const [agg] = await db
        .select({ avg: avg(agentReviews.rating) })
        .from(agentReviews)
        .where(eq(agentReviews.agentId, agentId));
      const newRating = agg?.avg != null
        ? String(parseFloat(String(agg.avg)).toFixed(1))
        : null;
      await db.update(marketplaceAgents)
        .set({ rating: newRating, updatedAt: new Date() })
        .where(eq(marketplaceAgents.id, agentId));
    }

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/admin/reviews — all reviews across all agents, newest first
router.get("/reviews", authRateLimit, requireAdmin, async (_req, res) => {
  try {
    const reviews = await db
      .select()
      .from(agentReviews)
      .orderBy(desc(agentReviews.createdAt));
    res.json(reviews);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
