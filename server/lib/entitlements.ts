import { db } from "../db";
import { userSubscriptions } from "@shared/schema";
import { eq } from "drizzle-orm";
import {
  type PlanId, type ModelId,
  PLANS, planCanAccessModel, requiredPlanForModel,
} from "./plans";
import { estimateTokens, getQuotaStatus } from "./usage";

// ── Error codes ───────────────────────────────────────────────────────────────

export type EntitlementErrorCode =
  | "UPGRADE_REQUIRED"
  | "USAGE_EXHAUSTED"
  | "MODEL_UNAVAILABLE"
  | "TOKEN_LIMIT_EXCEEDED"
  | "UNAUTHORIZED";

export interface EntitlementError {
  ok: false;
  code: EntitlementErrorCode;
  message: string;
  httpStatus: number;
  details: Record<string, any>;
}

export interface EntitlementOk {
  ok: true;
  planId: PlanId;
  estimatedInputTokens: number;
  outputTokenLimit: number;
}

export type EntitlementResult = EntitlementOk | EntitlementError;

// ── Get user's active plan ────────────────────────────────────────────────────

export async function getUserPlan(userId: string): Promise<PlanId> {
  const [sub] = await db
    .select({ planId: userSubscriptions.planId, status: userSubscriptions.status })
    .from(userSubscriptions)
    .where(eq(userSubscriptions.userId, userId))
    .limit(1);

  // No subscription = free tier
  if (!sub) return "free";
  // Cancelled / past_due = free tier
  if (sub.status !== "active") return "free";
  return (sub.planId as PlanId) ?? "free";
}

// ── Full request validation ───────────────────────────────────────────────────

export async function validateChatRequest(
  userId: string,
  modelId: string,
  messageText: string,
): Promise<EntitlementResult> {
  const planId = await getUserPlan(userId);
  const plan = PLANS[planId];

  // 1. Model access check
  if (!planCanAccessModel(planId, modelId as ModelId)) {
    const requiredPlan = requiredPlanForModel(modelId);
    return {
      ok: false,
      code: "UPGRADE_REQUIRED",
      message: `${modelId} requires the ${requiredPlan ?? "a higher"} plan.`,
      httpStatus: 403,
      details: { currentPlan: planId, requiredPlan, modelId },
    };
  }

  // 2. Usage quota check
  const quota = await getQuotaStatus(userId, planId);
  if (!quota.allowed) {
    return {
      ok: false,
      code: "USAGE_EXHAUSTED",
      message: `You've used all ${quota.messagesLimit} messages in this ${quota.periodType}. Upgrade for more.`,
      httpStatus: 429,
      details: {
        currentPlan: planId,
        messagesUsed: quota.messagesUsed,
        messagesLimit: quota.messagesLimit,
        periodType: quota.periodType,
      },
    };
  }

  // 3. Input token limit check
  const estimatedTokens = estimateTokens(messageText);
  if (estimatedTokens > plan.limits.inputTokensPerMessage) {
    return {
      ok: false,
      code: "TOKEN_LIMIT_EXCEEDED",
      message: `Your message is too long. ${plan.name} plan allows ${plan.limits.inputTokensPerMessage} input tokens (~${plan.limits.inputTokensPerMessage * 4} characters).`,
      httpStatus: 400,
      details: {
        currentPlan: planId,
        tokenLimit: plan.limits.inputTokensPerMessage,
        estimatedTokens,
      },
    };
  }

  return {
    ok: true,
    planId,
    estimatedInputTokens: estimatedTokens,
    outputTokenLimit: plan.limits.outputTokensPerMessage,
  };
}

// ── Upgrade a user's plan (mock — no Stripe yet) ──────────────────────────────

export async function upgradePlan(userId: string, newPlanId: PlanId): Promise<void> {
  const now = new Date();
  // Billing cycle: 30 days from now
  const cycleEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [existing] = await db
    .select({ id: userSubscriptions.id })
    .from(userSubscriptions)
    .where(eq(userSubscriptions.userId, userId))
    .limit(1);

  if (existing) {
    await db
      .update(userSubscriptions)
      .set({
        planId: newPlanId,
        status: "active",
        billingCycleStart: now,
        billingCycleEnd: cycleEnd,
        updatedAt: now,
      })
      .where(eq(userSubscriptions.userId, userId));
  } else {
    await db.insert(userSubscriptions).values({
      userId,
      planId: newPlanId,
      status: "active",
      billingCycleStart: now,
      billingCycleEnd: cycleEnd,
    });
  }
}
