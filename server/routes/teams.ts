import { Router } from "express";
import { db } from "../db";
import { agentTeams, marketplaceAgents } from "@shared/schema";
import { eq, inArray } from "drizzle-orm";

const router = Router();

// Resolve member agents for a list of agentId strings
async function resolveMembers(agentIds: string[]) {
  if (!agentIds.length) return [];
  const members = await db
    .select({
      id:          marketplaceAgents.id,
      slug:        marketplaceAgents.slug,
      name:        marketplaceAgents.name,
      tagline:     marketplaceAgents.tagline,
      category:    marketplaceAgents.category,
      avatarSeed:  marketplaceAgents.avatarSeed,
      status:      marketplaceAgents.status,
      rating:      marketplaceAgents.rating,
      jobsCount:   marketplaceAgents.jobsCount,
      pricingModel: marketplaceAgents.pricingModel,
      rate:        marketplaceAgents.rate,
    })
    .from(marketplaceAgents)
    .where(inArray(marketplaceAgents.id, agentIds));

  // Preserve the order from agentIds
  const byId = Object.fromEntries(members.map((m) => [m.id, m]));
  return agentIds.map((id) => byId[id]).filter(Boolean);
}

// GET /api/teams — all live teams with resolved members
router.get("/", async (_req, res) => {
  try {
    const teams = await db
      .select()
      .from(agentTeams)
      .where(eq(agentTeams.status, "live"));

    const enriched = await Promise.all(
      teams.map(async (team) => ({
        ...team,
        members: await resolveMembers(team.agentIds ?? []),
      }))
    );

    res.json(enriched);
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/teams/:slug — single live team with full member objects
router.get("/:slug", async (req, res) => {
  try {
    const [team] = await db
      .select()
      .from(agentTeams)
      .where(eq(agentTeams.slug, req.params.slug))
      .limit(1);

    if (!team) return res.status(404).json({ error: "Team not found" });
    if (team.status !== "live") return res.status(404).json({ error: "Team not found" });

    const members = await resolveMembers(team.agentIds ?? []);
    res.json({ ...team, members });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
