import { useState } from "react";
import { X, Zap, Brain, Cpu, Lock, CheckCircle2, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { SubscriptionData } from "@/hooks/useSubscription";

type PaywallReason = "usage" | "model";

interface PaywallModalProps {
  open: boolean;
  reason: PaywallReason;
  subscription: SubscriptionData | null;
  targetModel?: string | null;   // model the user tried to access (for "model" reason)
  onClose: () => void;
  onUpgrade: (planId: string) => Promise<boolean>;
}

const PLAN_DETAILS = {
  plus: {
    id: "plus",
    name: "Plus",
    price: "$9.99/mo",
    color: "indigo",
    models: ["Llama 3.1 8B", "GPT-OSS 20B"],
    limits: "1,000 msgs/month · 2,000 input tokens",
    icon: <Cpu className="w-4 h-4 text-indigo-400" />,
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: "$19.99/mo",
    color: "purple",
    models: ["Llama 3.1 8B", "GPT-OSS 20B", "Qwen3 32B"],
    limits: "5,000 msgs/month · 4,000 input tokens",
    icon: <Brain className="w-4 h-4 text-purple-400" />,
  },
};

export function PaywallModal({ open, reason, subscription, targetModel, onClose, onUpgrade }: PaywallModalProps) {
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const currentPlan = subscription?.planId ?? "free";
  // Show only plans above current
  const plansToShow = currentPlan === "free"
    ? ["plus", "pro"] as const
    : currentPlan === "plus"
    ? ["pro"] as const
    : [] as const;

  const handleUpgrade = async (planId: string) => {
    setUpgrading(planId);
    const ok = await onUpgrade(planId);
    if (ok) {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1200);
    }
    setUpgrading(null);
  };

  const title = reason === "usage"
    ? "You've hit your message limit"
    : "This model requires an upgrade";

  const subtitle = reason === "usage"
    ? `You've used all ${subscription?.usage.messagesLimit ?? ""} messages for this ${subscription?.usage.periodType ?? "period"}.`
    : `${targetModel ?? "This model"} is available on higher plans.`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18 }}
            className="bg-[#0f0f17] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-4 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <h2 className="font-pixel text-sm text-white tracking-wider">{title}</h2>
                </div>
                <p className="font-mono text-xs text-white/40 leading-relaxed">{subtitle}</p>
              </div>
              <button
                onClick={onClose}
                className="text-white/20 hover:text-white/50 transition-colors ml-4 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current usage summary */}
            {subscription && (
              <div className="mx-6 mb-4 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-white/30">Current plan</span>
                  <span className="text-white/60 capitalize">{subscription.plan.name}</span>
                </div>
                <div className="flex items-center justify-between font-mono text-xs mt-1">
                  <span className="text-white/30">Messages used</span>
                  <span className={`${subscription.usage.messagesRemaining === 0 ? "text-rose-400" : "text-white/60"}`}>
                    {subscription.usage.messagesUsed} / {subscription.usage.messagesLimit}
                  </span>
                </div>
              </div>
            )}

            {/* Plan upgrade options */}
            {plansToShow.length > 0 ? (
              <div className="px-6 pb-6 flex flex-col gap-3">
                <p className="font-mono text-[10px] text-white/25 uppercase tracking-widest mb-1">Upgrade to</p>
                {plansToShow.map((planKey) => {
                  const plan = PLAN_DETAILS[planKey];
                  const isUpgrading = upgrading === plan.id;
                  const borderColor = plan.color === "purple" ? "border-purple-500/20 hover:border-purple-500/40" : "border-indigo-500/20 hover:border-indigo-500/40";
                  const bgColor = plan.color === "purple" ? "bg-purple-500/5 hover:bg-purple-500/10" : "bg-indigo-500/5 hover:bg-indigo-500/10";
                  const btnColor = plan.color === "purple" ? "bg-purple-600/80 hover:bg-purple-600" : "bg-indigo-600/80 hover:bg-indigo-600";

                  return (
                    <div key={plan.id} className={`rounded-xl border ${borderColor} ${bgColor} p-4 transition-all`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {plan.icon}
                          <span className="font-pixel text-sm text-white tracking-wider">{plan.name}</span>
                          <span className="font-mono text-xs text-white/40">{plan.price}</span>
                        </div>
                        <button
                          onClick={() => handleUpgrade(plan.id)}
                          disabled={isUpgrading || success}
                          className={`${btnColor} text-white font-mono text-xs px-4 py-1.5 rounded-lg transition-all disabled:opacity-50 flex items-center gap-1.5`}
                        >
                          {isUpgrading ? (
                            <><Loader2 className="w-3 h-3 animate-spin" /> Upgrading…</>
                          ) : success ? (
                            <><CheckCircle2 className="w-3 h-3" /> Done!</>
                          ) : (
                            "Upgrade"
                          )}
                        </button>
                      </div>
                      <div className="space-y-1">
                        <p className="font-mono text-[10px] text-white/30">{plan.limits}</p>
                        <div className="flex gap-1 flex-wrap mt-1.5">
                          {plan.models.map((m) => (
                            <span key={m} className="font-mono text-[9px] bg-white/[0.04] border border-white/[0.08] text-white/40 px-2 py-0.5 rounded">
                              {m}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-6 pb-6">
                <p className="font-mono text-xs text-white/30">You're already on the highest plan. Usage resets {subscription?.usage.periodType === "day" ? "daily" : "monthly"}.</p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
