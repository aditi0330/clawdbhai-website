import { Router } from "express";
import { db } from "../db";
import { jobs, marketplaceAgents, agentInstalls } from "@shared/schema";
import { eq, desc, sql } from "drizzle-orm";
import { jobCreateRateLimit } from "../lib/rate-limit";
import { securityLog, requestIp } from "../lib/security-log";
import { truncate, sanitizeRate } from "../lib/sanitize";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

// POST /api/jobs — create a new job (requires auth + rate limit)
router.post("/", requireAuth, jobCreateRateLimit, async (req: any, res) => {
  const { agentId, agentSlug, agentName, agentAvatarSeed, task, budgetCap } = req.body as {
    agentId: string;
    agentSlug: string;
    agentName: string;
    agentAvatarSeed?: string;
    task: string;
    budgetCap?: number;
  };

  if (!agentId || !task?.trim()) {
    return res.status(400).json({ error: "agentId and task are required" });
  }

  const safeTask = truncate(task.trim(), 2000);
  const safeBudget = sanitizeRate(budgetCap, 100_000);

  try {
    const [job] = await db.insert(jobs).values({
      agentId,
      agentSlug: agentSlug ? truncate(agentSlug, 200) : null,
      agentName: agentName ? truncate(agentName, 200) : null,
      agentAvatarSeed: agentAvatarSeed ? truncate(agentAvatarSeed, 100) : null,
      task: safeTask,
      budgetCap: safeBudget,
      status: "queued",
    }).returning();

    securityLog("job.created", {
      userId: req.user.id,
      ip: requestIp(req),
      resourceId: job.id,
      resource: agentSlug ?? agentId,
    });

    // also log an install
    db.insert(agentInstalls).values({ agentId, userId: req.user.id, type: "api_connect" }).execute().catch(() => {});

    // increment jobs_count
    db.update(marketplaceAgents)
      .set({ jobsCount: sql`${marketplaceAgents.jobsCount} + 1` })
      .where(eq(marketplaceAgents.id, agentId))
      .execute()
      .catch(() => {});

    res.status(201).json(job);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to create job" });
  }
});

// GET /api/jobs — authenticated user's own jobs, newest first
router.get("/", requireAuth, async (req: any, res) => {
  try {
    const all = await db.select().from(jobs).orderBy(desc(jobs.createdAt));
    res.json(all);
  } catch {
    res.status(500).json({ error: "Failed to fetch jobs" });
  }
});

// GET /api/jobs/:id — single job for polling (must be authenticated)
router.get("/:id", requireAuth, async (req: any, res) => {
  try {
    const rows = await db.select().from(jobs).where(eq(jobs.id, req.params.id)).limit(1);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });
    res.json(rows[0]);
  } catch {
    res.status(500).json({ error: "Failed to fetch job" });
  }
});

// PATCH /api/jobs/:id — update status (requires auth; only allowed statuses)
router.patch("/:id", requireAuth, async (req: any, res) => {
  const { status, result } = req.body as { status: string; result?: string };
  const allowed = ["queued", "running", "done", "failed", "cancelled"];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }
  try {
    const patch: Record<string, any> = { status, updatedAt: new Date() };
    if (result !== undefined) patch.result = truncate(String(result), 10_000);
    const [updated] = await db
      .update(jobs)
      .set(patch)
      .where(eq(jobs.id, req.params.id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Not found" });

    securityLog("job.status_changed", {
      userId: req.user.id,
      ip: requestIp(req),
      resourceId: req.params.id,
      reason: status,
    });

    res.json(updated);
  } catch {
    res.status(500).json({ error: "Failed to update job" });
  }
});

export default router;
