// ── SINGLE SOURCE OF TRUTH for all plan/model config ─────────────────────────
// Update prices and quotas here only — nothing else needs to change.

export type PlanId = "free" | "plus" | "pro";
export type ModelId = "llama-3.1-8b-instant" | "openai/gpt-oss-20b" | "qwen3-32b";

// Groq API model IDs (update if Groq changes their model catalog)
export const GROQ_MODEL_IDS: Record<ModelId, string> = {
  "llama-3.1-8b-instant": "llama-3.1-8b-instant",
  "openai/gpt-oss-20b":   "openai/gpt-oss-20b",
  "qwen3-32b":            "qwen/qwen3-32b",
};

// Extra model IDs used outside the plan system (e.g. workspace chat)
export const GROQ_EXTRA_MODEL_IDS: Record<string, string> = {
  "meta-llama/llama-4-scout-17b-16e-instruct": "meta-llama/llama-4-scout-17b-16e-instruct",
};

export const CHAT_MODELS: Record<ModelId, {
  id: ModelId;
  displayName: string;
  provider: string;
  description: string;
  speed: "fast" | "medium" | "powerful";
  minPlan: PlanId;
}> = {
  "llama-3.1-8b-instant": {
    id: "llama-3.1-8b-instant",
    displayName: "Llama 3.1 8B",
    provider: "Meta",
    description: "Fast and efficient — great for most tasks",
    speed: "fast",
    minPlan: "free",
  },
  "openai/gpt-oss-20b": {
    id: "openai/gpt-oss-20b",
    displayName: "GPT-OSS 20B",
    provider: "OpenAI",
    description: "More capable, better reasoning",
    speed: "medium",
    minPlan: "plus",
  },
  "qwen3-32b": {
    id: "qwen3-32b",
    displayName: "Qwen3 32B",
    provider: "Alibaba",
    description: "Most powerful, best for complex tasks",
    speed: "powerful",
    minPlan: "pro",
  },
};

const PLAN_TIER_ORDER: PlanId[] = ["free", "plus", "pro"];

export function planTierIndex(plan: PlanId): number {
  return PLAN_TIER_ORDER.indexOf(plan);
}

export const PLANS: Record<PlanId, {
  id: PlanId;
  name: string;
  priceCents: number;           // monthly price in USD cents
  priceDisplay: string;
  models: ModelId[];
  limits: {
    // free uses daily, plus/pro use monthly
    periodType: "day" | "month";
    messages: number;
    inputTokensPerMessage: number;
    outputTokensPerMessage: number;
  };
  badge?: string;                // display badge text
}> = {
  free: {
    id: "free",
    name: "Free",
    priceCents: 0,
    priceDisplay: "$0/mo",
    models: ["llama-3.1-8b-instant"],
    limits: {
      periodType: "day",
      messages: 20,
      inputTokensPerMessage: 300,
      outputTokensPerMessage: 300,
    },
  },
  plus: {
    id: "plus",
    name: "Plus",
    priceCents: 999,
    priceDisplay: "$9.99/mo",
    models: ["llama-3.1-8b-instant", "openai/gpt-oss-20b"],
    limits: {
      periodType: "month",
      messages: 1000,
      inputTokensPerMessage: 2000,
      outputTokensPerMessage: 1500,
    },
    badge: "PLUS",
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceCents: 1999,
    priceDisplay: "$19.99/mo",
    models: ["llama-3.1-8b-instant", "openai/gpt-oss-20b", "qwen3-32b"],
    limits: {
      periodType: "month",
      messages: 5000,
      inputTokensPerMessage: 4000,
      outputTokensPerMessage: 3000,
    },
    badge: "PRO",
  },
};

/** Returns the best model available for a given plan */
export function bestModelForPlan(planId: PlanId): ModelId {
  const plan = PLANS[planId];
  return plan.models[plan.models.length - 1];
}

/** Returns true if planId can access modelId */
export function planCanAccessModel(planId: PlanId, modelId: ModelId): boolean {
  return PLANS[planId].models.includes(modelId as ModelId);
}

/** Returns the minimum plan required to access a model */
export function requiredPlanForModel(modelId: string): PlanId | null {
  const model = CHAT_MODELS[modelId as ModelId];
  return model?.minPlan ?? null;
}
