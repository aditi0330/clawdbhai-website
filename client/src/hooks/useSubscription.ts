import { useState, useEffect, useCallback } from "react";

export interface ModelInfo {
  id: string;
  displayName: string;
  provider: string;
  description: string;
  speed: string;
  minPlan: string;
  locked: boolean;
}

export interface SubscriptionData {
  planId: string;
  plan: {
    id: string;
    name: string;
    priceDisplay: string;
    badge: string | null;
    models: string[];
    limits: {
      periodType: string;
      messages: number;
      inputTokensPerMessage: number;
      outputTokensPerMessage: number;
    };
  };
  usage: {
    messagesUsed: number;
    messagesLimit: number;
    messagesRemaining: number;
    inputTokensTotal: number;
    outputTokensTotal: number;
    periodType: string;
    periodStart: string;
    byModel: Record<string, { messages: number; inputTokens: number; outputTokens: number }>;
  };
  allModels: ModelInfo[];
}

export function useSubscription() {
  const [data, setData] = useState<SubscriptionData | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/subscriptions/me");
      if (res.ok) setData(await res.json());
    } catch (e) {
      console.error("[useSubscription] Failed to fetch subscription data", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // For paid plans: redirect to Stripe Checkout. For free (downgrade): direct API call.
  const upgrade = useCallback(async (planId: string): Promise<boolean> => {
    try {
      if (planId === "free") {
        const res = await fetch("/api/subscriptions/upgrade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planId }),
        });
        if (res.ok) { await refresh(); return true; }
        return false;
      }

      // Paid plan — get Stripe Checkout URL and redirect
      const res = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Checkout failed");
      if (d.url) window.location.href = d.url;
      return true;
    } catch (e) {
      console.error("[useSubscription] upgrade failed:", e);
      return false;
    }
  }, [refresh]);

  const openPortal = useCallback(async (): Promise<void> => {
    const res = await fetch("/api/subscriptions/portal", { method: "POST" });
    const d = await res.json();
    if (d.url) window.location.href = d.url;
  }, []);

  return { data, loading, refresh, upgrade, openPortal };
}
