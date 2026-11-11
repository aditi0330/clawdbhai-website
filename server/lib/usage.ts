import { db } from "../db";
import { usageEvents, userSubscriptions } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import type { PlanId } from "./plans";
import { PLANS } from "./plans";

/** Rough token estimate: 1 token ≈ 4 characters */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Record a usage event after a successful (or attempted) LLM call.
 * Always write this — even on errors — so counters stay accurate.
 */
export async function recordUsage(opts: {
  userId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  messageId?: string;
}): Promise<void> {
  await db.insert(usageEvents).values({
    userId: opts.userId,
    model: opts.model,
    inputTokens: opts.inputTokens,
    outputTokens: opts.outputTokens,
    messageId: opts.messageId ?? null,
  });
}

/** Returns start of billing period for a user based on their subscription */
export async function getBillingPeriodStart(userId: string, planId: PlanId): Promise<Date> {
  const plan = PLANS[planId];
  if (plan.limits.periodType === "day") {
    // Daily reset: midnight UTC
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  // Monthly: use billing cycle start from subscription, or 1st of current month
  const [sub] = await db
    .select({ billingCycleStart: userSubscriptions.billingCycleStart })
    .from(userSubscriptions)
    .where(eq(userSubscriptions.userId, userId))
    .limit(1);
  if (sub?.billingCycleStart) return new Date(sub.billingCycleStart);
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export interface UsageSummary {
  messagesUsed: number;
  inputTokensTotal: number;
  outputTokensTotal: number;
  byModel: Record<string, { messages: number; inputTokens: number; outputTokens: number }>;
  periodStart: Date;
}

/** Aggregate usage for current billing period */
export async function getUsageSummary(userId: string, planId: PlanId): Promise<UsageSummary> {
  const periodStart = await getBillingPeriodStart(userId, planId);

  const rows = await db
    .select({
      model: usageEvents.model,
      messages: sql<number>`count(*)::int`,
      inputTokens: sql<number>`coalesce(sum(${usageEvents.inputTokens}), 0)::int`,
      outputTokens: sql<number>`coalesce(sum(${usageEvents.outputTokens}), 0)::int`,
    })
    .from(usageEvents)
    .where(
      sql`${usageEvents.userId} = ${userId} AND ${usageEvents.createdAt} >= ${periodStart.toISOString()}`
    )
    .groupBy(usageEvents.model);

  const byModel: UsageSummary["byModel"] = {};
  let totalMessages = 0;
  let totalInput = 0;
  let totalOutput = 0;

  for (const row of rows) {
    byModel[row.model] = {
      messages: row.messages,
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
    };
    totalMessages += row.messages;
    totalInput += row.inputTokens;
    totalOutput += row.outputTokens;
  }

  return {
    messagesUsed: totalMessages,
    inputTokensTotal: totalInput,
    outputTokensTotal: totalOutput,
    byModel,
    periodStart,
  };
}

export interface QuotaStatus {
  allowed: boolean;
  messagesUsed: number;
  messagesLimit: number;
  messagesRemaining: number;
  periodType: "day" | "month";
}

export async function getQuotaStatus(userId: string, planId: PlanId): Promise<QuotaStatus> {
  const plan = PLANS[planId];
  const summary = await getUsageSummary(userId, planId);
  const remaining = Math.max(0, plan.limits.messages - summary.messagesUsed);
  return {
    allowed: remaining > 0,
    messagesUsed: summary.messagesUsed,
    messagesLimit: plan.limits.messages,
    messagesRemaining: remaining,
    periodType: plan.limits.periodType,
  };
}
