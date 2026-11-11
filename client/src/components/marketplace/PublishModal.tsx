import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

interface PublishModalProps {
  type: "agent" | "team";
  id: string;
  name: string;
  tagline: string;
  category?: string;
  avatarSeed?: string;
  currentPricingModel: string;
  currentRate: number;
  currentTags?: string[];
  onSuccess: (updated: any) => void;
  onClose: () => void;
}

export function PublishModal({
  type, id, name, tagline, category, avatarSeed,
  currentPricingModel, currentRate, currentTags = [],
  onSuccess, onClose,
}: PublishModalProps) {
  const [pricing, setPricing] = useState<"free" | "paid">(
    currentPricingModel === "paid" ? "paid" : "free"
  );
  const [rateInput, setRateInput] = useState(
    currentRate > 0 ? String(currentRate / 100) : ""
  );
  const [tags, setTags]         = useState<string[]>(currentTags);
  const [tagInput, setTagInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]       = useState("");

  const endpoint = type === "agent"
    ? `/api/creator/agents/${id}/publish`
    : `/api/creator/teams/${id}/publish`;

  function addTag() {
    const t = tagInput.trim().toLowerCase().replace(/\s+/g, "-");
    if (t && !tags.includes(t)) setTags((prev) => [...prev, t]);
    setTagInput("");
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError("");
    try {
      const rate = pricing === "paid" ? Math.round(parseFloat(rateInput || "0") * 100) : 0;
      const body: Record<string, any> = { pricingModel: pricing, rate };
      if (type === "agent") body.tags = tags;

      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      const updated = await res.json();
      onSuccess(updated);
    } catch (e: any) {
      setError(e.message);
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="w-full max-w-md bg-[#0f0f18] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
            <div>
              <h2 className="font-pixel text-sm text-white tracking-wider">Publish to Marketplace</h2>
              <p className="font-mono text-[10px] text-white/35 mt-0.5">Review before submitting for approval</p>
            </div>
            <button onClick={onClose} className="text-white/30 hover:text-white/60 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 flex flex-col gap-5">
            {/* Preview card */}
            <div className="border border-white/[0.07] bg-white/[0.02] rounded-xl p-3 flex gap-3 items-start">
              <img
                src={`https://picsum.photos/seed/${avatarSeed ?? name}/48/48`}
                alt={name}
                className="w-10 h-10 rounded-lg object-cover border border-white/10 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-pixel text-xs text-white tracking-wide">{name}</span>
                  {type === "team" && (
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300">TEAM</span>
                  )}
                  {category && (
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-full border border-white/10 text-white/35">{category}</span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-white/45 mt-1 leading-relaxed line-clamp-2">{tagline}</p>
              </div>
            </div>

            {/* Pricing */}
            <div className="flex flex-col gap-2">
              <label className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Pricing</label>
              <div className="flex gap-3 flex-wrap">
                {(["free", "paid"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPricing(p)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border font-mono text-xs transition-colors ${
                      pricing === p
                        ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                        : "border-white/10 text-white/40 hover:text-white/60"
                    }`}
                  >
                    <div className={`w-2 h-2 rounded-full border ${pricing === p ? "bg-indigo-400 border-indigo-400" : "border-white/30"}`} />
                    {p === "free" ? "Free" : "Paid"}
                  </button>
                ))}
                {pricing === "paid" && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs text-white/40">$</span>
                    <input
                      type="number" min="0.01" step="0.01" placeholder="5.00"
                      value={rateInput} onChange={(e) => setRateInput(e.target.value)}
                      className="w-20 bg-white/[0.04] border border-white/10 rounded-lg px-2 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-indigo-500/40 transition-colors"
                    />
                    <span className="font-mono text-[10px] text-white/30">/run</span>
                  </div>
                )}
              </div>
            </div>

            {/* Tags (agents only) */}
            {type === "agent" && (
              <div className="flex flex-col gap-2">
                <label className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Tags — helps buyers find you</label>
                <div className="flex flex-wrap gap-1.5 min-h-[24px]">
                  {tags.map((tag) => (
                    <span key={tag} className="flex items-center gap-1 font-mono text-[10px] px-2 py-1 rounded-full bg-white/[0.04] border border-white/10 text-white/55">
                      {tag}
                      <button onClick={() => setTags((t) => t.filter((x) => x !== tag))} className="text-white/30 hover:text-white/60 transition-colors leading-none">×</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
                    placeholder="Add a tag..."
                    className="flex-1 bg-white/[0.04] border border-white/10 rounded-lg px-3 py-1.5 font-mono text-xs text-white placeholder-white/20 focus:outline-none focus:border-indigo-500/40 transition-colors"
                  />
                  <button onClick={addTag} className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 font-mono text-xs text-white/50 hover:text-white/70 transition-colors">
                    Add
                  </button>
                </div>
              </div>
            )}

            {/* Review note */}
            <p className="font-mono text-[10px] text-white/25 leading-relaxed">
              ⓘ We review all submissions before they go live on the marketplace. Usually under 24 hours.
            </p>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 font-mono text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2">
              <button
                onClick={handleSubmit}
                disabled={submitting || (pricing === "paid" && !parseFloat(rateInput || "0"))}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600/80 hover:bg-emerald-600 border border-emerald-500/40 font-mono text-sm text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {submitting ? "Submitting…" : "Submit for Review"}
              </button>
              <button onClick={onClose} className="px-4 py-2.5 rounded-xl border border-white/10 font-mono text-sm text-white/40 hover:text-white/60 transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
