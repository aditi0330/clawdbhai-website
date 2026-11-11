/**
 * Centralized rate-limit configurations.
 *
 * Uses Redis (via rate-limit-redis + ioredis) when REDIS_URL or REDIS_HOST is
 * set, so limits are shared across all worker processes. Falls back silently to
 * the in-process MemoryStore if Redis is unavailable (single-process dev mode).
 *
 * Thresholds are intentionally conservative for auth/expensive routes and
 * generous for read-only public browsing so legitimate users are unaffected.
 */

import rateLimit, { type Options, type Store } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { Redis } from "ioredis";

function buildRedisStore(prefix: string): Store | undefined {
  // Only use Redis when explicitly configured — avoids crash-on-startup if Redis
  // isn't reachable. Set REDIS_URL (e.g. redis://127.0.0.1:6379) to enable.
  const url = process.env.REDIS_URL;
  if (!url) return undefined;
  try {
    const client = new Redis(url);
    client.on("error", (err: Error) => {
      console.warn(`[rate-limit] Redis error (${prefix}): ${err.message}`);
    });
    return new RedisStore({ sendCommand: (...args: string[]) => client.call(...args) as any, prefix: `rl:${prefix}:` });
  } catch (err: any) {
    console.warn(`[rate-limit] Could not create Redis store for ${prefix}, using MemoryStore: ${err.message}`);
    return undefined;
  }
}

// Safe defaults shared across all limiters
const base: Partial<Options> = {
  standardHeaders: "draft-7",
  legacyHeaders: false,
  // Return JSON (not HTML) for API routes
  handler: (_req, res, _next, options) => {
    res.status(options.statusCode).json({ error: "Too many requests. Please try again later." });
  },
};

function limiter(prefix: string, opts: Partial<Options>) {
  const store = buildRedisStore(prefix);
  return rateLimit({ ...base, ...(store ? { store } : {}), ...opts });
}

/**
 * AUTH — covers demo login. Tight limit: 10 attempts per IP per 15 minutes.
 * Stops credential stuffing and brute-force against the demo account.
 */
export const authRateLimit = limiter("auth", {
  windowMs: 15 * 60 * 1000, // 15 min
  limit: 10,
  message: { error: "Too many login attempts. Please wait 15 minutes and try again." },
});

/**
 * OAUTH INITIATION — GitHub / Google start-flow endpoints.
 * Looser than demo: 30 per 15 min per IP.
 */
export const oauthRateLimit = limiter("oauth", {
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: { error: "Too many OAuth requests. Please try again later." },
});

/**
 * MARKETPLACE CHAT — expensive SSE endpoint backed by Groq.
 * 30 initiations per minute per IP. Legitimate users rarely exceed 1–2/min.
 */
export const aiChatRateLimit = limiter("ai-chat", {
  windowMs: 60 * 1000, // 1 min
  limit: 30,
  message: { error: "Too many chat requests. Please slow down." },
});

/**
 * DASHBOARD CHAT — same cost as marketplace chat but authenticated.
 * Key by user ID when available, fall back to IP.
 * 60 per minute: enough for fast back-and-forth but limits scripted abuse.
 */
export const dashboardChatRateLimit = limiter("dash-chat", {
  windowMs: 60 * 1000,
  limit: 60,
  keyGenerator: (req) => (req as any).user?.id ?? req.ip ?? "unknown",
  message: { error: "Too many messages. Please slow down." },
});

/**
 * AGENT CREATION — per authenticated user per hour.
 * 20 agents/hour is generous for real use; blocks bulk-creation scripts.
 */
export const agentCreateRateLimit = limiter("agent-create", {
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 20,
  keyGenerator: (req) => (req as any).user?.id ?? req.ip ?? "unknown",
  message: { error: "Too many agents created. Please try again in an hour." },
});

/**
 * JOB CREATION — per IP per minute.
 * Without this, unauthenticated abuse could pump agent jobsCount artificially
 * and bloat the jobs table.
 */
export const jobCreateRateLimit = limiter("job-create", {
  windowMs: 60 * 1000,
  limit: 20,
  message: { error: "Too many job requests. Please slow down." },
});

/**
 * PUBLIC SUBMISSIONS — agent submit form, agent requests, newsletter.
 * 5 per 15 min per IP.
 */
export const publicSubmitRateLimit = limiter("public-submit", {
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { error: "Too many submissions. Please wait a few minutes." },
});

/**
 * AGENT VIEW TRACKING — high-volume but lightweight POST.
 * 120 per minute per IP.
 */
export const viewRateLimit = limiter("view", {
  windowMs: 60 * 1000,
  limit: 120,
  message: { error: "Rate limit exceeded." },
});

/**
 * AGENT DEMO RUNS — Groq inference per IP per hour.
 */
export const demoRunRateLimit = limiter("demo-run", {
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: { error: "Too many demo runs — try again in an hour." },
});

/**
 * LIVE AGENT RUNS — OpenClaw execution per IP per hour.
 */
export const liveRunRateLimit = limiter("live-run", {
  windowMs: 60 * 60 * 1000,
  limit: 3,
  message: { error: "Too many live runs — try again in an hour." },
});
