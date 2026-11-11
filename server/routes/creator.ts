import { Router } from "express";
import { db } from "../db";
import { marketplaceAgents, agentReviews, agentInstalls, agentViews, agentTeams } from "@shared/schema";
import { eq, and, desc, count, avg, gt, inArray } from "drizzle-orm";
import { agentCreateRateLimit } from "../lib/rate-limit";
import { securityLog, requestIp } from "../lib/security-log";
import { truncate, sanitizeTextArray, sanitizeGithubRepo, sanitizeRate } from "../lib/sanitize";

const ALLOWED_CATEGORIES = new Set([
  "Legal", "Financial Modeling", "Creative Production",
  "Engineering", "Marketing", "Research",
  "E-commerce", "HR", "Sales", "Customer Support", "Data", "Other",
]);

const ALLOWED_PRICING_MODELS = new Set(["free", "open_source", "paid"]);
const ALLOWED_DEPLOYMENT_TYPES = new Set(["api", "self_hosted", "both"]);

const router = Router();

// ── Auth guard ────────────────────────────────────────────────────────────────
function requireAuth(req: any, res: any, next: any) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

// GET /api/creator/agents — logged-in user's agents with stats
router.get("/agents", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const agents = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.developerId, user.id))
      .orderBy(desc(marketplaceAgents.createdAt));

    // Attach weekly views + install counts per agent
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const enriched = await Promise.all(
      agents.map(async (agent) => {
        const [viewAgg] = await db
          .select({ weeklyViews: count() })
          .from(agentViews)
          .where(and(eq(agentViews.slug, agent.slug), gt(agentViews.viewedAt, sevenDaysAgo)));

        const [installAgg] = await db
          .select({ total: count() })
          .from(agentInstalls)
          .where(eq(agentInstalls.agentId, agent.id));

        const [reviewAgg] = await db
          .select({ total: count(), avgRating: avg(agentReviews.rating) })
          .from(agentReviews)
          .where(eq(agentReviews.agentId, agent.id));

        return {
          ...agent,
          weeklyViews: Number(viewAgg?.weeklyViews ?? 0),
          installCount: Number(installAgg?.total ?? 0),
          reviewCount: Number(reviewAgg?.total ?? 0),
        };
      })
    );

    res.json(enriched);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/creator/agents — create a new agent (authenticated + rate-limited)
router.post("/agents", requireAuth, agentCreateRateLimit, async (req: any, res) => {
  const user = req.user as any;
  const {
    name, tagline, description, fullDescription, category,
    pricingModel, rate, capabilities, skills, integrations,
    deploymentType, githubRepo, avatarSeed, tags, status,
  } = req.body as Record<string, any>;

  if (!name?.trim() || !tagline?.trim() || !description?.trim() || !category?.trim()) {
    return res.status(400).json({ error: "name, tagline, description, and category are required" });
  }

  // Validate enum fields — reject unknown values rather than silently accepting them
  const resolvedCategory = ALLOWED_CATEGORIES.has(category.trim()) ? category.trim() : null;
  if (!resolvedCategory) {
    return res.status(400).json({ error: "Invalid category" });
  }
  const resolvedPricing = ALLOWED_PRICING_MODELS.has(pricingModel) ? pricingModel : "free";
  const resolvedDeployment = ALLOWED_DEPLOYMENT_TYPES.has(deploymentType) ? deploymentType : "api";
  const allowedStatuses = ["draft", "pending"];
  const resolvedStatus = allowedStatuses.includes(status) ? status : "pending";

  try {
    const safeName = truncate(name.trim(), 100);
    const baseSlug = safeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const slug = `${baseSlug}-${Date.now()}`;

    const [agent] = await db.insert(marketplaceAgents).values({
      developerId: user.id,
      slug,
      name: safeName,
      tagline: truncate(tagline.trim(), 200),
      description: truncate(description.trim(), 2000),
      fullDescription: fullDescription ? truncate(fullDescription.trim(), 10_000) : null,
      category: resolvedCategory,
      pricingModel: resolvedPricing,
      rate: sanitizeRate(rate, 10_000),
      capabilities: sanitizeTextArray(capabilities, 20, 100),
      skills: sanitizeTextArray(skills, 20, 100),
      integrations: sanitizeTextArray(integrations, 20, 100),
      tags: sanitizeTextArray(tags, 30, 50),
      deploymentType: resolvedDeployment,
      githubRepo: sanitizeGithubRepo(githubRepo),
      avatarSeed: avatarSeed ? truncate(avatarSeed.trim(), 100) : baseSlug,
      creator: `by ${truncate(user.name ?? user.email ?? "Creator", 100)}`,
      status: resolvedStatus,
    }).returning();

    securityLog("agent.created", {
      userId: user.id,
      ip: requestIp(req),
      resourceId: agent.id,
      resource: slug,
    });

    res.status(201).json(agent);
  } catch {
    res.status(500).json({ error: "Failed to create agent" });
  }
});

// PATCH /api/creator/agents/:id — edit own agent
router.patch("/agents/:id", requireAuth, async (req: any, res) => {
  const user = req.user as any;
  const {
    name, tagline, description, fullDescription, category,
    pricingModel, rate, capabilities, skills, integrations,
    deploymentType, githubRepo, avatarSeed, tags,
  } = req.body as Record<string, any>;

  try {
    // Verify ownership first
    const [existing] = await db
      .select({ id: marketplaceAgents.id, developerId: marketplaceAgents.developerId })
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.id, req.params.id))
      .limit(1);

    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) {
      securityLog("policy.denied", {
        userId: user.id, ip: requestIp(req),
        reason: "agent_edit_not_owner", resourceId: req.params.id,
      });
      return res.status(403).json({ error: "Not your agent" });
    }

    const patch: Record<string, any> = { updatedAt: new Date() };
    if (name !== undefined)            patch.name = truncate(name.trim(), 100);
    if (tagline !== undefined)         patch.tagline = truncate(tagline.trim(), 200);
    if (description !== undefined)     patch.description = truncate(description.trim(), 2000);
    if (fullDescription !== undefined) patch.fullDescription = fullDescription ? truncate(fullDescription.trim(), 10_000) : null;
    if (category !== undefined)        patch.category = ALLOWED_CATEGORIES.has(category.trim()) ? category.trim() : existing.developerId; // falls back to no-op if invalid
    if (pricingModel !== undefined)    patch.pricingModel = ALLOWED_PRICING_MODELS.has(pricingModel) ? pricingModel : "free";
    if (rate !== undefined)            patch.rate = sanitizeRate(rate, 10_000);
    if (capabilities !== undefined)    patch.capabilities = sanitizeTextArray(capabilities, 20, 100);
    if (skills !== undefined)          patch.skills = sanitizeTextArray(skills, 20, 100);
    if (integrations !== undefined)    patch.integrations = sanitizeTextArray(integrations, 20, 100);
    if (tags !== undefined)            patch.tags = sanitizeTextArray(tags, 30, 50);
    if (deploymentType !== undefined)  patch.deploymentType = ALLOWED_DEPLOYMENT_TYPES.has(deploymentType) ? deploymentType : "api";
    if (githubRepo !== undefined)      patch.githubRepo = sanitizeGithubRepo(githubRepo);
    if (avatarSeed !== undefined)      patch.avatarSeed = avatarSeed ? truncate(avatarSeed.trim(), 100) : null;

    const [updated] = await db
      .update(marketplaceAgents)
      .set(patch)
      .where(eq(marketplaceAgents.id, req.params.id))
      .returning();

    securityLog("agent.updated", { userId: user.id, ip: requestIp(req), resourceId: req.params.id });

    res.json(updated);
  } catch {
    res.status(500).json({ error: "Failed to update agent" });
  }
});

// DELETE /api/creator/agents/:id — only allowed if pending or draft
router.delete("/agents/:id", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const [existing] = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.id, req.params.id))
      .limit(1);

    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) return res.status(403).json({ error: "Not your agent" });
    if (!["pending", "draft"].includes(existing.status ?? "")) return res.status(400).json({ error: "Can only delete draft or pending agents" });

    await db.delete(marketplaceAgents).where(eq(marketplaceAgents.id, req.params.id));
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/creator/agents/:id/publish — submit draft for marketplace review
// Accepts optional { pricingModel, rate, tags } applied atomically before status flip
router.patch("/agents/:id/publish", requireAuth, async (req, res) => {
  const user = req.user as any;
  const { pricingModel, rate, tags } = req.body as Record<string, any>;
  try {
    const [existing] = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.id, req.params.id))
      .limit(1);

    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) return res.status(403).json({ error: "Not your agent" });
    if (!["draft", "rejected"].includes(existing.status ?? "")) {
      return res.status(400).json({ error: "Only draft or rejected agents can be submitted" });
    }

    const patch: Record<string, any> = { status: "pending", updatedAt: new Date() };
    if (pricingModel !== undefined) patch.pricingModel = pricingModel;
    if (rate !== undefined)         patch.rate = typeof rate === "number" ? rate : parseInt(rate);
    if (Array.isArray(tags))        patch.tags = tags.filter(Boolean);

    const [updated] = await db
      .update(marketplaceAgents)
      .set(patch)
      .where(eq(marketplaceAgents.id, req.params.id))
      .returning();

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/creator/agents/:id/archive — archive a live agent
router.patch("/agents/:id/archive", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const [existing] = await db
      .select()
      .from(marketplaceAgents)
      .where(eq(marketplaceAgents.id, req.params.id))
      .limit(1);

    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) return res.status(403).json({ error: "Not your agent" });
    if (existing.status !== "live") {
      return res.status(400).json({ error: "Only live agents can be archived" });
    }

    const [updated] = await db
      .update(marketplaceAgents)
      .set({ status: "archived", updatedAt: new Date() })
      .where(eq(marketplaceAgents.id, req.params.id))
      .returning();

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Team routes ───────────────────────────────────────────────────────────────

async function resolveTeamMembers(agentIds: string[]) {
  if (!agentIds.length) return [];
  const members = await db
    .select({ id: marketplaceAgents.id, slug: marketplaceAgents.slug, name: marketplaceAgents.name,
              tagline: marketplaceAgents.tagline, category: marketplaceAgents.category,
              avatarSeed: marketplaceAgents.avatarSeed, status: marketplaceAgents.status })
    .from(marketplaceAgents)
    .where(inArray(marketplaceAgents.id, agentIds));
  const byId = Object.fromEntries(members.map((m) => [m.id, m]));
  return agentIds.map((id) => byId[id]).filter(Boolean);
}

// GET /api/creator/teams
router.get("/teams", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const teams = await db.select().from(agentTeams)
      .where(eq(agentTeams.developerId, user.id))
      .orderBy(desc(agentTeams.createdAt));

    const enriched = await Promise.all(
      teams.map(async (t) => ({ ...t, members: await resolveTeamMembers(t.agentIds ?? []) }))
    );
    res.json(enriched);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/creator/teams
router.post("/teams", requireAuth, async (req, res) => {
  const user = req.user as any;
  const { name, tagline, description, agentIds, pricingModel, rate } = req.body as Record<string, any>;

  if (!name?.trim() || !tagline?.trim()) {
    return res.status(400).json({ error: "name and tagline are required" });
  }
  const ids: string[] = Array.isArray(agentIds) ? agentIds.filter(Boolean) : [];
  if (ids.length < 2 || ids.length > 5) {
    return res.status(400).json({ error: "A team must have 2–5 agents" });
  }

  try {
    // Verify all agents exist and belong to this user
    const owned = await db.select({ id: marketplaceAgents.id })
      .from(marketplaceAgents)
      .where(and(inArray(marketplaceAgents.id, ids), eq(marketplaceAgents.developerId, user.id)));
    if (owned.length !== ids.length) {
      return res.status(400).json({ error: "One or more agents not found or not yours" });
    }

    const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const slug = `${baseSlug}-team-${Date.now()}`;

    const [team] = await db.insert(agentTeams).values({
      developerId:  user.id,
      slug,
      name:         name.trim(),
      tagline:      tagline.trim(),
      description:  description?.trim() || null,
      agentIds:     ids,
      pricingModel: pricingModel ?? "free",
      rate:         rate ? parseInt(rate) : 0,
      avatarSeed:   baseSlug,
      status:       "draft",
    }).returning();

    const members = await resolveTeamMembers(ids);
    res.status(201).json({ ...team, members });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/creator/teams/:id
router.patch("/teams/:id", requireAuth, async (req, res) => {
  const user = req.user as any;
  const { name, tagline, description, agentIds, pricingModel, rate } = req.body as Record<string, any>;
  try {
    const [existing] = await db.select().from(agentTeams).where(eq(agentTeams.id, req.params.id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) return res.status(403).json({ error: "Not your team" });

    const patch: Record<string, any> = { updatedAt: new Date() };
    if (name !== undefined)         patch.name = name.trim();
    if (tagline !== undefined)      patch.tagline = tagline.trim();
    if (description !== undefined)  patch.description = description?.trim() || null;
    if (pricingModel !== undefined) patch.pricingModel = pricingModel;
    if (rate !== undefined)         patch.rate = typeof rate === "number" ? rate : parseInt(rate);

    if (Array.isArray(agentIds)) {
      const ids = agentIds.filter(Boolean);
      if (ids.length < 2 || ids.length > 5) {
        return res.status(400).json({ error: "A team must have 2–5 agents" });
      }
      const owned = await db.select({ id: marketplaceAgents.id })
        .from(marketplaceAgents)
        .where(and(inArray(marketplaceAgents.id, ids), eq(marketplaceAgents.developerId, user.id)));
      if (owned.length !== ids.length) {
        return res.status(400).json({ error: "One or more agents not found or not yours" });
      }
      patch.agentIds = ids;
    }

    const [updated] = await db.update(agentTeams).set(patch).where(eq(agentTeams.id, req.params.id)).returning();
    const members = await resolveTeamMembers(updated.agentIds ?? []);
    res.json({ ...updated, members });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/creator/teams/:id
router.delete("/teams/:id", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const [existing] = await db.select().from(agentTeams).where(eq(agentTeams.id, req.params.id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) return res.status(403).json({ error: "Not your team" });
    if (!["draft", "pending"].includes(existing.status)) {
      return res.status(400).json({ error: "Can only delete draft or pending teams" });
    }
    await db.delete(agentTeams).where(eq(agentTeams.id, req.params.id));
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/creator/teams/:id/publish
router.patch("/teams/:id/publish", requireAuth, async (req, res) => {
  const user = req.user as any;
  const { pricingModel, rate } = req.body as Record<string, any>;
  try {
    const [existing] = await db.select().from(agentTeams).where(eq(agentTeams.id, req.params.id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) return res.status(403).json({ error: "Not your team" });
    if (!["draft", "rejected"].includes(existing.status)) {
      return res.status(400).json({ error: "Only draft or rejected teams can be submitted" });
    }

    const ids = existing.agentIds ?? [];
    if (ids.length < 2) return res.status(400).json({ error: "Team needs at least 2 agents" });

    const patch: Record<string, any> = { status: "pending", updatedAt: new Date() };
    if (pricingModel !== undefined) patch.pricingModel = pricingModel;
    if (rate !== undefined)         patch.rate = typeof rate === "number" ? rate : parseInt(rate);

    const [updated] = await db.update(agentTeams).set(patch).where(eq(agentTeams.id, req.params.id)).returning();
    const members = await resolveTeamMembers(updated.agentIds ?? []);
    res.json({ ...updated, members });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/creator/teams/:id/archive
router.patch("/teams/:id/archive", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const [existing] = await db.select().from(agentTeams).where(eq(agentTeams.id, req.params.id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.developerId !== user.id) return res.status(403).json({ error: "Not your team" });
    if (existing.status !== "live") return res.status(400).json({ error: "Only live teams can be archived" });

    const [updated] = await db.update(agentTeams).set({ status: "archived", updatedAt: new Date() })
      .where(eq(agentTeams.id, req.params.id)).returning();
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
