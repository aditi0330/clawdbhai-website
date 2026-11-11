import type { Express, NextFunction, Request, Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { callGatewayRpc } from "./gateway-rpc";
import { cachedFetch } from "./metrics-cache";
import { fetchOpenAIUsage } from "./openai-usage";

const METRICS_TOKEN =
  process.env.METRICS_TOKEN ||
  process.env.LOCAL_AUTH_TOKEN ||
  "<MC_LOCAL_AUTH_TOKEN>";

function metricsAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const token = header.slice(7);
  const expected = Buffer.from(METRICS_TOKEN);
  const given = Buffer.from(token);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// Type definitions matching gateway RPC responses
interface DailyCost {
  date: string;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  totalTokens: number;
  totalCost: number;
  inputCost: number;
  outputCost: number;
  cacheReadCost: number;
  cacheWriteCost: number;
}

interface CostTotals extends Omit<DailyCost, "date"> {
  missingCostEntries: number;
}

interface UsageCostResponse {
  updatedAt: number;
  days: number;
  daily: DailyCost[];
  totals: CostTotals;
}

interface ModelUsage {
  provider: string;
  model: string;
  count: number;
  totals: CostTotals;
}

interface ProviderUsage {
  provider: string;
  count: number;
  totals: CostTotals;
}

interface AgentUsage {
  agentId: string;
  totals: CostTotals;
}

interface DailyAggregate {
  date: string;
  tokens: number;
  cost: number;
  messages: number;
  toolCalls: number;
  errors: number;
}

interface DailyLatency {
  date: string;
  count: number;
  avgMs: number;
  p95Ms: number;
  minMs: number;
  maxMs: number;
}

interface ModelDaily {
  date: string;
  provider: string;
  model: string;
  tokens: number;
  cost: number;
  count: number;
}

interface SessionsUsageResponse {
  updatedAt: number;
  startDate: string;
  endDate: string;
  sessions: unknown[];
  totals: CostTotals;
  aggregates: {
    messages: {
      total: number;
      user: number;
      assistant: number;
      toolCalls: number;
      toolResults: number;
      errors: number;
    };
    tools: {
      totalCalls: number;
      uniqueTools: number;
      tools: { name: string; count: number }[];
    };
    byModel: ModelUsage[];
    byProvider: ProviderUsage[];
    byAgent: AgentUsage[];
    byChannel: { channel: string; totals: CostTotals }[];
    latency: {
      count: number;
      avgMs: number;
      minMs: number;
      maxMs: number;
      p95Ms: number;
    };
    dailyLatency: DailyLatency[];
    modelDaily: ModelDaily[];
    daily: DailyAggregate[];
  };
}

interface CronRunEntry {
  ts: number;
  jobId: string;
  jobName?: string;
  action: string;
  status: "ok" | "error" | "skipped";
  summary?: string;
  error?: string;
  durationMs: number;
  model?: string;
  provider?: string;
  delivered: boolean;
  deliveryStatus: string;
  sessionId?: string;
  usage?: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
}

interface CronRunsResponse {
  entries: CronRunEntry[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

interface CronJob {
  id: string;
  name: string;
  enabled: boolean;
  agentId?: string;
  schedule: { kind: string; expr: string; tz: string };
  state?: {
    lastStatus: string;
    lastDurationMs: number;
    consecutiveErrors: number;
    lastDeliveryStatus: string;
  };
}

interface CronListResponse {
  jobs: CronJob[];
}

function parseDays(req: Request): number {
  const d = parseInt(req.query.days as string, 10);
  if (isNaN(d) || d < 1) return 30;
  if (d > 365) return 365;
  return d;
}

export function registerMetricsRoutes(app: Express) {
  // Auth gate for all metrics endpoints
  app.use("/api/metrics", metricsAuth);

  // Page 1: Token consumption data
  app.get("/api/metrics/tokens", async (req: Request, res: Response) => {
    try {
      const days = parseDays(req);
      const cacheKey = `tokens:${days}`;

      const data = await cachedFetch(
        cacheKey,
        async () => {
          // Convert days to startDate/endDate for sessions.usage (it doesn't accept days)
          const endDate = new Date().toISOString().split("T")[0];
          const startDate = new Date(Date.now() - days * 86_400_000).toISOString().split("T")[0];

          const [costData, sessionsData, cronRuns, openaiUsage] = await Promise.all([
            callGatewayRpc("usage.cost", { days }) as Promise<UsageCostResponse>,
            callGatewayRpc("sessions.usage", { startDate, endDate, limit: 200 }) as Promise<SessionsUsageResponse>,
            callGatewayRpc("cron.runs", { limit: 200 }) as Promise<CronRunsResponse>,
            fetchOpenAIUsage(days),
          ]);

          // Count cron runs in the period
          const cutoff = Date.now() - days * 86_400_000;
          const claudeMaxRuns = cronRuns.entries.filter(
            (r) => r.ts >= cutoff && r.provider === "claude-cli",
          ).length;

          // Per-agent breakdown for Claude Max tile
          const claudeMaxModels = (sessionsData.aggregates.byAgent || [])
            .filter((a: AgentUsage) => a.totals.totalTokens > 0)
            .map((a: AgentUsage) => ({
              model: a.agentId,
              provider: "claude-max",
              input: a.totals.input,
              output: a.totals.output,
              totalTokens: a.totals.totalTokens,
              runs: 0,
              estimatedCost: Number(a.totals.totalCost.toFixed(2)),
            }));

          return {
            updatedAt: Date.now(),
            cost: {
              daily: costData.daily,
              totals: costData.totals,
            },
            openai: openaiUsage,
            sessions: {
              byModel: sessionsData.aggregates.byModel,
              byProvider: sessionsData.aggregates.byProvider,
              byAgent: sessionsData.aggregates.byAgent,
              daily: sessionsData.aggregates.daily,
              modelDaily: sessionsData.aggregates.modelDaily,
              messages: sessionsData.aggregates.messages,
              tools: sessionsData.aggregates.tools,
              totals: sessionsData.totals,
              sessionCount: sessionsData.sessions.length,
            },
            claudeMax: {
              subscription: "Claude Max",
              totalInput: sessionsData.totals.input,
              totalOutput: sessionsData.totals.output,
              totalTokens: sessionsData.totals.totalTokens,
              totalRuns: claudeMaxRuns,
              estimatedApiCost: Number(sessionsData.totals.totalCost.toFixed(2)),
              byModel: claudeMaxModels,
              note: "All Claude Max usage including interactive Discord sessions and cron jobs.",
            },
          };
        },
        60_000,
      );

      res.json(data);
    } catch (err) {
      console.error("[metrics/tokens] Error:", err);
      res.status(500).json({ error: "Failed to fetch token metrics" });
    }
  });

  // Page 1: Provider quota status
  app.get("/api/metrics/providers", async (_req: Request, res: Response) => {
    try {
      const data = await cachedFetch(
        "providers",
        async () => {
          return await callGatewayRpc("usage.status");
        },
        30_000,
      );

      res.json(data);
    } catch (err) {
      console.error("[metrics/providers] Error:", err);
      res.status(500).json({ error: "Failed to fetch provider status" });
    }
  });

  // Page 2: Bot performance data
  app.get("/api/metrics/perf", async (req: Request, res: Response) => {
    try {
      const days = parseDays(req);
      const cacheKey = `perf:${days}`;

      const data = await cachedFetch(
        cacheKey,
        async () => {
          const [sessionsData, cronRuns, cronJobs] = await Promise.all([
            callGatewayRpc("sessions.usage", { limit: 200 }) as Promise<SessionsUsageResponse>,
            callGatewayRpc("cron.runs", { limit: 200 }) as Promise<CronRunsResponse>,
            callGatewayRpc("cron.list") as Promise<CronListResponse>,
          ]);

          // Filter cron runs to requested day range
          const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
          const filteredRuns = cronRuns.entries.filter((r) => r.ts >= cutoff);

          // Compute cron stats
          const ok = filteredRuns.filter((r) => r.status === "ok").length;
          const error = filteredRuns.filter((r) => r.status === "error").length;
          const skipped = filteredRuns.filter((r) => r.status === "skipped").length;
          const total = filteredRuns.length;
          const durations = filteredRuns
            .map((r) => r.durationMs)
            .filter((d) => d > 0);
          const avgDurationMs =
            durations.length > 0
              ? durations.reduce((a, b) => a + b, 0) / durations.length
              : 0;

          // Compute delivery stats
          const delivered = filteredRuns.filter((r) => r.delivered).length;
          const deliveryFailed = filteredRuns.filter(
            (r) => r.deliveryStatus === "not-delivered",
          ).length;

          // Per-job breakdown
          const jobMap = new Map<string, { ok: number; error: number; skipped: number; name: string }>();
          for (const run of filteredRuns) {
            const name = run.jobName || run.jobId;
            if (!jobMap.has(run.jobId)) {
              jobMap.set(run.jobId, { ok: 0, error: 0, skipped: 0, name });
            }
            const entry = jobMap.get(run.jobId)!;
            if (run.status === "ok") entry.ok++;
            else if (run.status === "error") entry.error++;
            else entry.skipped++;
          }

          return {
            updatedAt: Date.now(),
            sessions: {
              byAgent: sessionsData.aggregates.byAgent,
              daily: sessionsData.aggregates.daily,
              latency: sessionsData.aggregates.latency,
              dailyLatency: sessionsData.aggregates.dailyLatency,
              messages: sessionsData.aggregates.messages,
              tools: sessionsData.aggregates.tools,
              sessionCount: sessionsData.sessions.length,
            },
            crons: {
              jobs: cronJobs.jobs.map((j) => ({
                id: j.id,
                name: j.name,
                enabled: j.enabled,
                agentId: j.agentId,
                schedule: j.schedule,
                lastStatus: j.state?.lastStatus,
                consecutiveErrors: j.state?.consecutiveErrors || 0,
              })),
              recentRuns: filteredRuns.slice(0, 50),
              stats: {
                total,
                ok,
                error,
                skipped,
                successRate: total > 0 ? (ok / total) * 100 : 0,
                avgDurationMs: Math.round(avgDurationMs),
                delivered,
                deliveryFailed,
              },
              byJob: Array.from(jobMap.entries()).map(([id, stats]) => ({
                jobId: id,
                name: stats.name,
                ok: stats.ok,
                error: stats.error,
                skipped: stats.skipped,
                total: stats.ok + stats.error + stats.skipped,
                successRate:
                  stats.ok + stats.error + stats.skipped > 0
                    ? (stats.ok / (stats.ok + stats.error + stats.skipped)) * 100
                    : 0,
              })),
            },
          };
        },
        60_000,
      );

      res.json(data);
    } catch (err) {
      console.error("[metrics/perf] Error:", err);
      res.status(500).json({ error: "Failed to fetch performance metrics" });
    }
  });

  // Page 2: Paginated cron runs
  app.get("/api/metrics/cron-runs", async (req: Request, res: Response) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string, 10) || 50, 200);
      const offset = parseInt(req.query.offset as string, 10) || 0;
      const cacheKey = `cron-runs:${limit}:${offset}`;

      const data = await cachedFetch(
        cacheKey,
        async () => {
          return await callGatewayRpc("cron.runs", { limit, offset });
        },
        30_000,
      );

      res.json(data);
    } catch (err) {
      console.error("[metrics/cron-runs] Error:", err);
      res.status(500).json({ error: "Failed to fetch cron runs" });
    }
  });
}
