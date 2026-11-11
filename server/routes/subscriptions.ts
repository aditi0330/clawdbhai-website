import { Router } from "express";
import Stripe from "stripe";
import { getUserPlan, upgradePlan } from "../lib/entitlements";
import { getUsageSummary, getQuotaStatus } from "../lib/usage";
import { PLANS, CHAT_MODELS, type PlanId } from "../lib/plans";
import { db } from "../db";
import { userSubscriptions, developers } from "@shared/schema";
import { eq } from "drizzle-orm";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

// ── Stripe client (lazy — only initialised when keys are present) ──────────────

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured");
  return new Stripe(key, { apiVersion: "2025-03-31.basil" });
}

// Price IDs — set these in .env after creating products in Stripe dashboard
// STRIPE_PRICE_PLUS=price_xxx
// STRIPE_PRICE_PRO=price_xxx
const PRICE_IDS: Record<string, string | undefined> = {
  plus: process.env.STRIPE_PRICE_PLUS,
  pro:  process.env.STRIPE_PRICE_PRO,
};

// ── Helper: ensure Stripe customer exists for user ────────────────────────────

async function ensureStripeCustomer(stripe: Stripe, userId: string, email: string): Promise<string> {
  const [sub] = await db
    .select({ stripeCustomerId: userSubscriptions.stripeCustomerId })
    .from(userSubscriptions)
    .where(eq(userSubscriptions.userId, userId));

  if (sub?.stripeCustomerId) return sub.stripeCustomerId;

  const customer = await stripe.customers.create({ email, metadata: { userId } });

  await db
    .update(userSubscriptions)
    .set({ stripeCustomerId: customer.id })
    .where(eq(userSubscriptions.userId, userId));

  return customer.id;
}

// ── Routes ─────────────────────────────────────────────────────────────────────

/** GET /api/subscriptions/me — current plan + usage */
router.get("/me", requireAuth, async (req, res) => {
  const user = req.user as any;
  try {
    const planId = await getUserPlan(user.id);
    const plan = PLANS[planId];
    const summary = await getUsageSummary(user.id, planId);
    const quota = await getQuotaStatus(user.id, planId);

    res.json({
      planId,
      plan: {
        id: plan.id,
        name: plan.name,
        priceDisplay: plan.priceDisplay,
        badge: plan.badge ?? null,
        models: plan.models,
        limits: plan.limits,
      },
      usage: {
        messagesUsed: summary.messagesUsed,
        messagesLimit: quota.messagesLimit,
        messagesRemaining: quota.messagesRemaining,
        inputTokensTotal: summary.inputTokensTotal,
        outputTokensTotal: summary.outputTokensTotal,
        periodType: plan.limits.periodType,
        periodStart: summary.periodStart,
        byModel: summary.byModel,
      },
      allModels: Object.values(CHAT_MODELS).map((m) => ({
        id: m.id,
        displayName: m.displayName,
        provider: m.provider,
        description: m.description,
        speed: m.speed,
        minPlan: m.minPlan,
        locked: !plan.models.includes(m.id),
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/subscriptions/checkout — create Stripe Checkout Session */
router.post("/checkout", requireAuth, async (req: any, res) => {
  const { planId } = req.body as { planId?: string };
  if (!planId || !["plus", "pro"].includes(planId)) {
    return res.status(400).json({ error: "planId must be plus or pro" });
  }

  const priceId = PRICE_IDS[planId];
  if (!priceId) {
    return res.status(503).json({
      error: `Stripe price not configured for plan "${planId}". Set STRIPE_PRICE_${planId.toUpperCase()} in .env`,
    });
  }

  try {
    const stripe = getStripe();
    const origin = process.env.APP_URL ?? `https://${req.hostname}`;
    const customerId = await ensureStripeCustomer(stripe, req.user.id, req.user.email ?? "");

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/dashboard?checkout=success&plan=${planId}`,
      cancel_url: `${origin}/dashboard?checkout=cancelled`,
      metadata: { userId: req.user.id, planId },
      subscription_data: { metadata: { userId: req.user.id, planId } },
    });

    res.json({ url: session.url });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/subscriptions/portal — Stripe Customer Portal */
router.post("/portal", requireAuth, async (req: any, res) => {
  try {
    const stripe = getStripe();
    const origin = process.env.APP_URL ?? `https://${req.hostname}`;
    const customerId = await ensureStripeCustomer(stripe, req.user.id, req.user.email ?? "");

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/dashboard`,
    });

    res.json({ url: session.url });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/subscriptions/upgrade — keep for free↔free downgrade; paid plans go through Stripe */
router.post("/upgrade", requireAuth, async (req: any, res) => {
  const { planId } = req.body as { planId?: string };
  if (!planId || !["free", "plus", "pro"].includes(planId)) {
    return res.status(400).json({ error: "Invalid planId" });
  }

  // Downgrade to free is always allowed directly
  if (planId === "free") {
    await upgradePlan(req.user.id, "free");
    return res.json({ ok: true, planId: "free" });
  }

  // Paid upgrades must go through Stripe Checkout
  return res.status(400).json({
    error: "Use /api/subscriptions/checkout to upgrade to a paid plan",
    checkoutRequired: true,
    planId,
  });
});

// ── Stripe webhook (raw body required — registered before json middleware) ──────

/** POST /api/webhooks/stripe */
router.post("/webhooks/stripe", async (req: any, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.warn("[stripe-webhook] STRIPE_WEBHOOK_SECRET not set — skipping signature check");
    return res.status(200).json({ received: true });
  }

  const sig = req.headers["stripe-signature"] as string;
  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(req.rawBody as Buffer, sig, webhookSecret);
  } catch (e: any) {
    console.error("[stripe-webhook] Signature verification failed:", e.message);
    return res.status(400).json({ error: "Webhook signature invalid" });
  }

  try {
    await handleStripeEvent(event);
    res.json({ received: true });
  } catch (e: any) {
    console.error("[stripe-webhook] Handler error:", e.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

async function handleStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const planId = session.metadata?.planId as PlanId | undefined;
      if (!userId || !planId) break;

      await upgradePlan(userId, planId);
      await db
        .update(userSubscriptions)
        .set({
          stripeCustomerId:     session.customer as string,
          stripeSubscriptionId: session.subscription as string,
          status: "active",
          updatedAt: new Date(),
        })
        .where(eq(userSubscriptions.userId, userId));

      console.log(`[stripe-webhook] checkout.session.completed → user ${userId} upgraded to ${planId}`);
      break;
    }

    case "invoice.payment_succeeded": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;
      await db
        .update(userSubscriptions)
        .set({ status: "active", updatedAt: new Date() })
        .where(eq(userSubscriptions.stripeCustomerId, customerId));
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;
      await db
        .update(userSubscriptions)
        .set({ status: "past_due", updatedAt: new Date() })
        .where(eq(userSubscriptions.stripeCustomerId, customerId));
      console.log(`[stripe-webhook] payment failed for customer ${customerId}`);
      break;
    }

    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = sub.customer as string;
      const status = sub.status === "active" ? "active"
        : sub.status === "past_due" ? "past_due"
        : "cancelled";

      // Resolve planId from price metadata if present
      const priceId = sub.items.data[0]?.price.id;
      const planId = Object.entries(PRICE_IDS).find(([, pid]) => pid === priceId)?.[0] as PlanId | undefined;

      const update: any = { status, updatedAt: new Date() };
      if (planId) update.planId = planId;

      await db
        .update(userSubscriptions)
        .set(update)
        .where(eq(userSubscriptions.stripeCustomerId, customerId));
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = sub.customer as string;

      // Look up userId to downgrade
      const [row] = await db
        .select({ userId: userSubscriptions.userId })
        .from(userSubscriptions)
        .where(eq(userSubscriptions.stripeCustomerId, customerId));

      if (row?.userId) {
        await upgradePlan(row.userId, "free");
        await db
          .update(userSubscriptions)
          .set({ status: "cancelled", stripeSubscriptionId: null, updatedAt: new Date() })
          .where(eq(userSubscriptions.userId, row.userId));
        console.log(`[stripe-webhook] subscription deleted → user ${row.userId} downgraded to free`);
      }
      break;
    }

    default:
      // Ignore unhandled event types
      break;
  }
}

export default router;
