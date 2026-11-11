import { Router } from "express";
import { viewRateLimit, publicSubmitRateLimit, demoRunRateLimit, liveRunRateLimit } from "../lib/rate-limit";
import { db } from "../db";
import { marketplaceAgents, agentReviews, agentInstalls, agentViews, jobs } from "@shared/schema";
import { eq, sql, count, avg, and, gt, desc } from "drizzle-orm";
import { runAgentDemo, generateAgentListing } from "../lib/groq";
import { generateAgentFile } from "../lib/agent-file";
import { runAgentOnOpenClaw } from "../lib/openclaw-runner";

const router = Router();

// GET /api/agents — paginated live agents with install counts
router.get("/", async (req, res) => {
  try {
    const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit  ?? 100), 10) || 100));
    const offset = Math.max(0,               parseInt(String(req.query.offset ?? 0),   10) || 0);

    const [{ total }] = await db
      .select({ total: count() })
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.status, "live"));

    const agents = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.status, "live"))
      .orderBy(marketplaceAgents.rating)
      .limit(limit)
      .offset(offset);

    // attach install counts
    const installCounts = await db
      .select({ agentId: agentInstalls.agentId, count: count() })
      .from(agentInstalls)
      .groupBy(agentInstalls.agentId);
    const countMap = new Map(installCounts.map((r) => [r.agentId, Number(r.count)]));

    res.json({
      agents: agents.map((a) => ({ ...a, installCount: countMap.get(a.id) ?? 0 })),
      total: Number(total),
      hasMore: offset + agents.length < Number(total),
    });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/agents/by-creator/:handle — all live agents by a creator
router.get("/by-creator/:handle", async (req, res) => {
  try {
    const handle = decodeURIComponent(req.params.handle);
    const agents = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.creator, handle));

    // attach install counts
    const installCounts = await db
      .select({ agentId: agentInstalls.agentId, count: count() })
      .from(agentInstalls)
      .groupBy(agentInstalls.agentId);
    const countMap = new Map(installCounts.map((r) => [r.agentId, Number(r.count)]));

    res.json({
      handle,
      agents: agents.map((a) => ({ ...a, installCount: countMap.get(a.id) ?? 0 })),
    });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/agents/trending — top agents by views in last 7 days
router.get("/trending", async (_req, res) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Count views per slug in last 7 days
    const viewCounts = await db
      .select({ slug: agentViews.slug, weeklyViews: count() })
      .from(agentViews)
      .where(gt(agentViews.viewedAt, sevenDaysAgo))
      .groupBy(agentViews.slug)
      .orderBy(desc(count()))
      .limit(10);

    if (viewCounts.length === 0) {
      // Fallback: top agents by total viewCount
      const fallback = await db
        .select()
        .from(marketplaceAgents)
        .where(eq(marketplaceAgents.status, "live"))
        .orderBy(desc(marketplaceAgents.viewCount))
        .limit(6);
      return res.json(fallback.map((a) => ({ ...a, weeklyViews: a.viewCount ?? 0 })));
    }

    // Fetch full agent data for trending slugs
    const slugSet = new Set(viewCounts.map((r) => r.slug));
    const agents = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.status, "live"));

    const weeklyMap = new Map(viewCounts.map((r) => [r.slug, Number(r.weeklyViews)]));
    const trending = agents
      .filter((a) => slugSet.has(a.slug))
      .map((a) => ({ ...a, weeklyViews: weeklyMap.get(a.slug) ?? 0 }))
      .sort((a, b) => b.weeklyViews - a.weeklyViews);

    res.json(trending);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agents/:slug/view — deduplicated session view (1 per session per agent per hour)
router.post("/:slug/view", viewRateLimit, async (req, res) => {
  const { sessionId } = req.body as { sessionId?: string };
  if (!sessionId) return res.json({ ok: false });

  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const existing = await db
      .select({ id: agentViews.id })
      .from(agentViews)
      .where(
        and(
          eq(agentViews.slug, req.params.slug),
          eq(agentViews.sessionId, sessionId),
          gt(agentViews.viewedAt, oneHourAgo)
        )
      )
      .limit(1);

    if (existing.length > 0) return res.json({ ok: true, deduped: true });

    await db.insert(agentViews).values({ slug: req.params.slug, sessionId });

    // Also bump the cumulative view_count
    await db
      .update(marketplaceAgents)
      .set({ viewCount: sql`${marketplaceAgents.viewCount} + 1` })
      .where(eq(marketplaceAgents.slug, req.params.slug));

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/agents/:slug/download — download the .clawdbot agent file
router.get("/:slug/download", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.slug, req.params.slug))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });

    const agent = rows[0];

    // Use cached file or generate on the fly
    let fileContent = agent.agentFile as string | null;
    if (!fileContent) {
      const fileData = await generateAgentFile(agent);
      fileContent = JSON.stringify(fileData, null, 2);
      // Cache it back to DB (fire and forget)
      db.update(marketplaceAgents)
        .set({ agentFile: fileContent })
        .where(eq(marketplaceAgents.id, agent.id))
        .catch(console.warn);
    }

    // Track as a download install
    db.insert(agentInstalls)
      .values({ agentId: agent.id, type: "download" })
      .catch(console.warn);

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="${agent.slug}.clawdbot"`);
    res.send(fileContent);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/agents/:slug — single agent + reviews, increments view_count
router.get("/:slug", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.slug, req.params.slug))
      .limit(1);

    if (rows.length === 0) return res.status(404).json({ error: "Not found" });

    const agent = rows[0];

    const reviews = await db
      .select()
      .from(agentReviews)
      .where(eq(agentReviews.agentId, agent.id));

    // Weekly views count
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [weeklyAgg] = await db
      .select({ weeklyViews: count() })
      .from(agentViews)
      .where(and(eq(agentViews.slug, agent.slug), gt(agentViews.viewedAt, sevenDaysAgo)));

    res.json({ ...agent, reviews, weeklyViews: Number(weeklyAgg?.weeklyViews ?? 0) });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agents/:slug/demo — run an inline agent demo (rate limited, no auth required)
router.post("/:slug/demo", demoRunRateLimit, async (req, res) => {
  const { input } = req.body as { input?: string };
  if (!input?.trim()) return res.status(400).json({ error: "input is required" });
  if (input.trim().length > 500) return res.status(400).json({ error: "input too long (max 500 chars)" });

  try {
    const rows = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.slug, req.params.slug))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });

    const agent = rows[0];
    const output = await runAgentDemo(
      agent.name,
      agent.category,
      agent.description,
      (agent.capabilities as string[] | null) ?? [],
      input.trim()
    );

    // Track as a job run
    await db
      .update(marketplaceAgents)
      .set({ jobsCount: sql`${marketplaceAgents.jobsCount} + 1` })
      .where(eq(marketplaceAgents.id, agent.id));

    res.json({ output });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agents/generate-listing — AI-assisted listing generation from plain English
router.post("/generate-listing", async (req, res) => {
  const { description } = req.body as { description?: string };
  if (!description?.trim()) return res.status(400).json({ error: "description is required" });
  if (description.trim().length < 20) return res.status(400).json({ error: "description too short — tell us more about your agent" });
  if (description.trim().length > 2000) return res.status(400).json({ error: "description too long (max 2000 chars)" });

  try {
    const listing = await generateAgentListing(description.trim());
    res.json(listing);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agents/submit — public agent submission (status: pending)
router.post("/submit", async (req, res) => {
  const {
    name, tagline, description, fullDescription, category,
    pricingModel, rate, capabilities, skills, integrations,
    deploymentType, githubRepo, avatarSeed, submitterEmail,
  } = req.body as Record<string, any>;

  if (!name?.trim() || !tagline?.trim() || !description?.trim() || !category?.trim()) {
    return res.status(400).json({ error: "name, tagline, description, and category are required" });
  }

  try {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const [agent] = await db.insert(marketplaceAgents).values({
      slug: `${slug}-${Date.now()}`,
      name: name.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      fullDescription: fullDescription?.trim() ?? null,
      category: category.trim(),
      pricingModel: pricingModel ?? "paid",
      rate: rate ? parseInt(rate) : null,
      capabilities: Array.isArray(capabilities) ? capabilities.filter(Boolean) : [],
      skills: Array.isArray(skills) ? skills.filter(Boolean) : [],
      integrations: Array.isArray(integrations) ? integrations.filter(Boolean) : [],
      deploymentType: deploymentType ?? "api",
      githubRepo: githubRepo?.trim() || null,
      avatarSeed: avatarSeed?.trim() || slug,
      submitterEmail: submitterEmail?.trim() || null,
      status: "pending",
    }).returning();

    // Generate .clawdbot file in background (fire and forget — agent is pending review)
    generateAgentFile(agent)
      .then((fileData) =>
        db.update(marketplaceAgents)
          .set({ agentFile: JSON.stringify(fileData, null, 2) })
          .where(eq(marketplaceAgents.id, agent.id))
      )
      .catch(console.warn);

    res.status(201).json(agent);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agents/:slug/reviews — submit a review
router.post("/:slug/reviews", async (req, res) => {
  const { reviewer, rating, text } = req.body as Record<string, any>;

  if (!reviewer?.trim()) return res.status(400).json({ error: "reviewer name is required" });
  const ratingNum = parseInt(rating);
  if (!ratingNum || ratingNum < 1 || ratingNum > 5) return res.status(400).json({ error: "rating must be 1–5" });
  if (!text?.trim()) return res.status(400).json({ error: "review text is required" });

  try {
    const rows = await db
      .select({ id: marketplaceAgents.id })
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.slug, req.params.slug))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });
    const agentId = rows[0].id;

    const [review] = await db.insert(agentReviews).values({
      agentId,
      reviewer: reviewer.trim(),
      rating: ratingNum,
      text: text.trim(),
      verifiedUse: false,
    }).returning();

    // Recalculate average rating on the agent
    const [agg] = await db
      .select({ avg: avg(agentReviews.rating) })
      .from(agentReviews)
      .where(eq(agentReviews.agentId, agentId));
    if (agg?.avg != null) {
      await db.update(marketplaceAgents)
        .set({ rating: String(parseFloat(String(agg.avg)).toFixed(1)), updatedAt: new Date() })
        .where(eq(marketplaceAgents.id, agentId));
    }

    res.status(201).json(review);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agents/:slug/run — live execution on OpenClaw (async, returns jobId for polling)
router.post("/:slug/run", liveRunRateLimit, async (req, res) => {
  const { task } = req.body as { task?: string };
  if (!task?.trim()) return res.status(400).json({ error: "task is required" });
  if (task.trim().length > 500) return res.status(400).json({ error: "task too long (max 500 chars)" });

  try {
    const rows = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.slug, req.params.slug))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });
    const agent = rows[0];

    // Parse soul from the cached agentFile
    let soul = `You are ${agent.name}, an expert AI agent specializing in ${agent.category}. You deliver precise, high-quality work on every task.`;
    if (agent.agentFile) {
      try {
        const parsed = JSON.parse(agent.agentFile as string);
        if (parsed.soul) soul = parsed.soul;
      } catch {}
    }

    // Create job record (queued)
    const [job] = await db.insert(jobs).values({
      agentId: agent.id,
      agentSlug: agent.slug,
      agentName: agent.name,
      agentAvatarSeed: agent.avatarSeed ?? null,
      task: task.trim(),
      status: "queued",
    }).returning();

    // Run async — update job when done
    (async () => {
      try {
        await db.update(jobs)
          .set({ status: "running", updatedAt: new Date() })
          .where(eq(jobs.id, job.id));

        const result = await runAgentOnOpenClaw(soul, task.trim());

        await db.update(jobs)
          .set({ status: "done", result, updatedAt: new Date() })
          .where(eq(jobs.id, job.id));

        // bump jobs count
        await db.update(marketplaceAgents)
          .set({ jobsCount: sql`${marketplaceAgents.jobsCount} + 1` })
          .where(eq(marketplaceAgents.id, agent.id));
      } catch (err: any) {
        await db.update(jobs)
          .set({ status: "failed", result: `Execution error: ${err.message}`, updatedAt: new Date() })
          .where(eq(jobs.id, job.id));
      }
    })().catch(console.error);

    res.status(202).json({ jobId: job.id, status: "queued" });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/agents/:slug/install — track clone/download installs
router.post("/:slug/install", async (req, res) => {
  const { type } = req.body as { type?: string };
  try {
    const rows = await db
      .select({ id: marketplaceAgents.id })
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.slug, req.params.slug))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });
    const agentId = rows[0].id;
    await db.insert(agentInstalls).values({ agentId, type: type ?? "github_clone" });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
