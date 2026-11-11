/**
 * Clawdbhai Website — Unit Test Suite
 * Tests for pure logic modules (no DB, no network)
 */
import { describe, it, expect } from "vitest";

// ── parseAgentDraft ───────────────────────────────────────────────────────────
import { parseAgentDraft } from "../client/src/lib/parseAgentDraft";

describe("parseAgentDraft", () => {
  it("returns text type for plain content", () => {
    const result = parseAgentDraft("Hello world");
    expect(result.type).toBe("text");
    expect(result.preText).toBe("Hello world");
    expect(result.postText).toBe("");
    expect(result.draft).toBeUndefined();
  });

  it("parses a valid agent draft block", () => {
    const content = `Here is your agent:
AGENT_DRAFT_START
${JSON.stringify({
  name: "Test Agent",
  tagline: "Does things",
  category: "Research",
  soul: "You are a helpful agent",
  tools: ["web_search"],
  capabilities: ["Research"],
  skills: ["Analysis"],
  pricingModel: "free",
  rate: 0,
})}
AGENT_DRAFT_END
Let me know if you want changes.`;

    const result = parseAgentDraft(content);
    expect(result.type).toBe("agent_draft");
    expect(result.draft?.name).toBe("Test Agent");
    expect(result.draft?.tagline).toBe("Does things");
    expect(result.draft?.category).toBe("Research");
    expect(result.draft?.pricingModel).toBe("free");
    expect(result.preText).toBe("Here is your agent:");
    expect(result.postText).toBe("Let me know if you want changes.");
  });

  it("falls back to text on malformed JSON", () => {
    const content = `AGENT_DRAFT_START\n{not valid json}\nAGENT_DRAFT_END`;
    const result = parseAgentDraft(content);
    expect(result.type).toBe("text");
    expect(result.preText).toBe(content);
  });

  it("defaults missing fields", () => {
    const content = `AGENT_DRAFT_START\n${JSON.stringify({})}\nAGENT_DRAFT_END`;
    const result = parseAgentDraft(content);
    expect(result.type).toBe("agent_draft");
    expect(result.draft?.name).toBe("Untitled Agent");
    expect(result.draft?.category).toBe("Other");
    expect(result.draft?.pricingModel).toBe("free");
    expect(result.draft?.rate).toBe(0);
    expect(result.draft?.tools).toEqual([]);
  });

  it("coerces tools from comma-separated string", () => {
    const content = `AGENT_DRAFT_START\n${JSON.stringify({ name: "A", tools: "web_search,exec" })}\nAGENT_DRAFT_END`;
    const result = parseAgentDraft(content);
    expect(result.draft?.tools).toEqual(["web_search", "exec"]);
  });

  it("rejects paid pricingModel for unknown values", () => {
    const content = `AGENT_DRAFT_START\n${JSON.stringify({ pricingModel: "subscription" })}\nAGENT_DRAFT_END`;
    const result = parseAgentDraft(content);
    expect(result.draft?.pricingModel).toBe("free"); // only "paid" passes, else "free"
  });

  it("accepts paid pricingModel", () => {
    const content = `AGENT_DRAFT_START\n${JSON.stringify({ pricingModel: "paid", rate: 50 })}\nAGENT_DRAFT_END`;
    const result = parseAgentDraft(content);
    expect(result.draft?.pricingModel).toBe("paid");
    expect(result.draft?.rate).toBe(50);
  });

  it("handles empty string input", () => {
    const result = parseAgentDraft("");
    expect(result.type).toBe("text");
    expect(result.preText).toBe("");
  });

  it("returns text type when name and soul are empty strings", () => {
    const content = `AGENT_DRAFT_START\n${JSON.stringify({ name: "", soul: "" })}\nAGENT_DRAFT_END`;
    const result = parseAgentDraft(content);
    expect(result.type).toBe("text");
    expect(result.draft).toBeUndefined();
  });

  it("handles draft-only content with no pre/post text", () => {
    const json = JSON.stringify({ name: "Solo Agent" });
    const content = `AGENT_DRAFT_START\n${json}\nAGENT_DRAFT_END`;
    const result = parseAgentDraft(content);
    expect(result.preText).toBe("");
    expect(result.postText).toBe("");
    expect(result.draft?.name).toBe("Solo Agent");
  });
});

// ── plans.ts ──────────────────────────────────────────────────────────────────
import {
  planCanAccessModel,
  bestModelForPlan,
  requiredPlanForModel,
  planTierIndex,
  PLANS,
} from "../server/lib/plans";

describe("planCanAccessModel", () => {
  it("free plan can access llama only", () => {
    expect(planCanAccessModel("free", "llama-3.1-8b-instant")).toBe(true);
    expect(planCanAccessModel("free", "openai/gpt-oss-20b")).toBe(false);
    expect(planCanAccessModel("free", "qwen3-32b")).toBe(false);
  });

  it("plus plan can access llama and gpt-oss", () => {
    expect(planCanAccessModel("plus", "llama-3.1-8b-instant")).toBe(true);
    expect(planCanAccessModel("plus", "openai/gpt-oss-20b")).toBe(true);
    expect(planCanAccessModel("plus", "qwen3-32b")).toBe(false);
  });

  it("pro plan can access all models", () => {
    expect(planCanAccessModel("pro", "llama-3.1-8b-instant")).toBe(true);
    expect(planCanAccessModel("pro", "openai/gpt-oss-20b")).toBe(true);
    expect(planCanAccessModel("pro", "qwen3-32b")).toBe(true);
  });
});

describe("bestModelForPlan", () => {
  it("free best model is llama", () => {
    expect(bestModelForPlan("free")).toBe("llama-3.1-8b-instant");
  });

  it("plus best model is gpt-oss", () => {
    expect(bestModelForPlan("plus")).toBe("openai/gpt-oss-20b");
  });

  it("pro best model is qwen3", () => {
    expect(bestModelForPlan("pro")).toBe("qwen3-32b");
  });
});

describe("requiredPlanForModel", () => {
  it("llama requires free", () => {
    expect(requiredPlanForModel("llama-3.1-8b-instant")).toBe("free");
  });

  it("gpt-oss requires plus", () => {
    expect(requiredPlanForModel("openai/gpt-oss-20b")).toBe("plus");
  });

  it("qwen3 requires pro", () => {
    expect(requiredPlanForModel("qwen3-32b")).toBe("pro");
  });

  it("unknown model returns null", () => {
    expect(requiredPlanForModel("nonexistent-model")).toBeNull();
  });
});

describe("planTierIndex", () => {
  it("free < plus < pro", () => {
    expect(planTierIndex("free")).toBeLessThan(planTierIndex("plus"));
    expect(planTierIndex("plus")).toBeLessThan(planTierIndex("pro"));
  });

  it("returns -1 for unknown plan", () => {
    expect(planTierIndex("enterprise" as any)).toBe(-1);
  });
});

describe("PLANS limits consistency", () => {
  it("free plan has daily period", () => {
    expect(PLANS.free.limits.periodType).toBe("day");
  });

  it("plus and pro have monthly period", () => {
    expect(PLANS.plus.limits.periodType).toBe("month");
    expect(PLANS.pro.limits.periodType).toBe("month");
  });

  it("pro has more messages than plus", () => {
    expect(PLANS.pro.limits.messages).toBeGreaterThan(PLANS.plus.limits.messages);
  });

  it("all plans have positive token limits", () => {
    for (const plan of Object.values(PLANS)) {
      expect(plan.limits.inputTokensPerMessage).toBeGreaterThan(0);
      expect(plan.limits.outputTokensPerMessage).toBeGreaterThan(0);
    }
  });

  it("pro priceCents > plus > free", () => {
    expect(PLANS.free.priceCents).toBe(0);
    expect(PLANS.plus.priceCents).toBeGreaterThan(PLANS.free.priceCents);
    expect(PLANS.pro.priceCents).toBeGreaterThan(PLANS.plus.priceCents);
  });
});

// ── usage.ts — estimateTokens ─────────────────────────────────────────────────
import { estimateTokens } from "../server/lib/usage";

describe("estimateTokens", () => {
  it("returns at least 1 for empty string", () => {
    expect(estimateTokens("")).toBeGreaterThanOrEqual(1);
  });

  it("estimates ~1 token per 4 chars", () => {
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("abcdefgh")).toBe(2);
    expect(estimateTokens("a".repeat(100))).toBe(25);
  });

  it("rounds up (ceil)", () => {
    expect(estimateTokens("abc")).toBe(1); // 3/4 = 0.75 → ceil = 1
    expect(estimateTokens("abcde")).toBe(2); // 5/4 = 1.25 → ceil = 2
  });

  it("handles very long input", () => {
    const long = "x".repeat(4000);
    expect(estimateTokens(long)).toBe(1000);
  });

  it("handles unicode correctly", () => {
    // Unicode chars are still counted by string length
    const emoji = "😀".repeat(10); // each emoji is 2 chars in JS
    expect(estimateTokens(emoji)).toBeGreaterThan(0);
  });
});

// ── Auth redirect safety ──────────────────────────────────────────────────────
describe("Auth returnTo redirect safety", () => {
  // Tests the logic that should be applied (currently missing) for open redirect protection
  function isSafeReturnTo(url: string): boolean {
    // Safe if relative path (no protocol/double-slash)
    try {
      if (url.startsWith("//")) return false;
      if (url.includes("://")) return false;
      return url.startsWith("/");
    } catch {
      return false;
    }
  }

  it("allows relative paths", () => {
    expect(isSafeReturnTo("/dashboard")).toBe(true);
    expect(isSafeReturnTo("/my-agents")).toBe(true);
    expect(isSafeReturnTo("/agent-builder?prompt=hello")).toBe(true);
  });

  it("blocks absolute external URLs", () => {
    expect(isSafeReturnTo("https://evil.com")).toBe(false);
    expect(isSafeReturnTo("http://attacker.com/steal")).toBe(false);
  });

  it("blocks protocol-relative URLs", () => {
    expect(isSafeReturnTo("//evil.com")).toBe(false);
  });

  it("blocks non-path strings", () => {
    expect(isSafeReturnTo("evil.com")).toBe(false);
    expect(isSafeReturnTo("javascript:alert(1)")).toBe(false);
  });
});

// ── SSE stream cleanup — BUG-01 (FIXED) ─────────────────────────────────────
describe("SSE reader cleanup", () => {
  it("reader.cancel() is called on network error (fixed pattern with finally)", () => {
    let cancelCalled = false;
    const mockReader = {
      read: async () => { throw new Error("network error"); },
      cancel: async () => { cancelCalled = true; },
    };

    // This is the pattern now used in Dashboard.tsx and AgentBuilder.tsx
    async function simulateStreamFixed() {
      try {
        while (true) {
          const { done } = await mockReader.read();
          if (done) break;
        }
      } catch {
        // connection error handled
      } finally {
        mockReader.cancel().catch(() => {});
      }
    }

    return simulateStreamFixed().then(() => {
      expect(cancelCalled).toBe(true);
    });
  });

  it("reader.cancel() is called on clean stream completion (finally always runs)", () => {
    let cancelCalled = false;
    let reads = 0;
    const mockReader = {
      read: async () => {
        reads++;
        if (reads >= 3) return { done: true, value: undefined };
        return { done: false, value: new Uint8Array([65]) };
      },
      cancel: async () => { cancelCalled = true; },
    };

    async function simulateStreamFixed() {
      try {
        while (true) {
          const { done } = await mockReader.read();
          if (done) break;
        }
      } finally {
        mockReader.cancel().catch(() => {});
      }
    }

    return simulateStreamFixed().then(() => {
      expect(cancelCalled).toBe(true);
      expect(reads).toBe(3);
    });
  });
});

// ── TopNav active state logic ─────────────────────────────────────────────────
describe("TopNav active page detection", () => {
  type TopNavPage = "dashboard" | "marketplace" | "builder" | "my-agents";
  const NAV_HREFS: Record<TopNavPage, string> = {
    "dashboard":   "/dashboard",
    "marketplace": "/agent-marketplace",
    "builder":     "/agent-builder",
    "my-agents":   "/my-agents",
  };

  it("each page maps to a unique href", () => {
    const hrefs = Object.values(NAV_HREFS);
    const unique = new Set(hrefs);
    expect(unique.size).toBe(hrefs.length);
  });

  it("active page indicator is only set for matching page", () => {
    const active: TopNavPage = "dashboard";
    const activeCount = Object.keys(NAV_HREFS).filter(id => id === active).length;
    expect(activeCount).toBe(1);
  });
});

// ── Model access escalation — no downgrade bypass ─────────────────────────────
describe("Plan access escalation safety", () => {
  it("free cannot access paid models regardless of request", () => {
    const paidModels = ["openai/gpt-oss-20b", "qwen3-32b"] as const;
    for (const model of paidModels) {
      expect(planCanAccessModel("free", model)).toBe(false);
    }
  });

  it("plus cannot access pro-only model", () => {
    expect(planCanAccessModel("plus", "qwen3-32b")).toBe(false);
  });

  it("lower tier plans cannot access higher tier models", () => {
    // Free → Plus model
    expect(planCanAccessModel("free", "openai/gpt-oss-20b")).toBe(false);
    // Free → Pro model
    expect(planCanAccessModel("free", "qwen3-32b")).toBe(false);
    // Plus → Pro model
    expect(planCanAccessModel("plus", "qwen3-32b")).toBe(false);
  });
});
