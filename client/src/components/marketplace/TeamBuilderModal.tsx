import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, AlertCircle, Users } from "lucide-react";

interface AgentSummary {
  id: string;
  name: string;
  tagline: string;
  category: string;
  avatarSeed: string | null;
  status: string;
  slug: string;
}

interface TeamBuilderModalProps {
  agents: AgentSummary[];
  onCreated: (team: any) => void;
  onClose: () => void;
}

export function TeamBuilderModal({ agents, onCreated, onClose }: TeamBuilderModalProps) {
  const [name, setName]           = useState("");
  const [tagline, setTagline]     = useState("");
  const [description, setDescription] = useState("");
  const [selectedIds, setSelected] = useState<string[]>([]);
  const [pricing, setPricing]     = useState<"free" | "paid">("free");
  const [rateInput, setRateInput] = useState("");
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState("");

  // Only show usable agents (not archived/rejected)
  const pickable = agents.filter((a) => ["draft", "pending", "live"].includes(a.status ?? ""));

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 5 ? [...prev, id] : prev
    );
  }

  async function handleCreate() {
    if (!name.trim() || !tagline.trim()) return setError("Name and tagline are required");
    if (selectedIds.length < 2) return setError("Select at least 2 agents");

    setSaving(true);
    setError("");
    try {
      const rate = pricing === "paid" ? Math.round(parseFloat(rateInput || "0") * 100) : 0;
      const res = await fetch("/api/creator/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, tagline, description, agentIds: selectedIds, pricingModel: pricing, rate }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      onCreated(await res.json());
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  }

  const selectedCount = selectedIds.length;
  const canCreate = name.trim() && tagline.trim() && selectedCount >= 2;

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
          className="w-full max-w-lg bg-[#0f0f18] border border-white/10 rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center">
                <Users className="w-4 h-4 text-indigo-400" />
              </div>
              <div>
                <h2 className="font-pixel text-sm text-white tracking-wider">Build a Team</h2>
                <p className="font-mono text-[10px] text-white/35">Bundle 2–5 agents into one listing</p>
              </div>
            </div>
            <button onClick={onClose} className="text-white/30 hover:text-white/60 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Team Name *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Legal + Compliance Pack"
                className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder-white/20 focus:outline-none focus:border-indigo-500/40 transition-colors" />
            </div>

            {/* Tagline */}
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Tagline *</label>
              <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Three-agent team for end-to-end legal coverage"
                className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder-white/20 focus:outline-none focus:border-indigo-500/40 transition-colors" />
            </div>

            {/* Description */}
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="What does this team accomplish together?"
                className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder-white/20 focus:outline-none focus:border-indigo-500/40 transition-colors resize-none leading-relaxed" />
            </div>

            {/* Agent picker */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Pick Agents *</label>
                <span className={`font-mono text-[10px] ${selectedCount >= 2 ? "text-emerald-400" : "text-white/30"}`}>
                  {selectedCount}/5 selected
                </span>
              </div>

              {pickable.length === 0 ? (
                <div className="border border-white/[0.07] rounded-xl p-4 text-center">
                  <p className="font-mono text-[11px] text-white/30">No eligible agents yet.</p>
                  <p className="font-mono text-[10px] text-white/20 mt-1">Create some agents in your chat first.</p>
                </div>
              ) : (
                <div className="border border-white/[0.07] rounded-xl overflow-hidden divide-y divide-white/[0.05]">
                  {pickable.map((agent) => {
                    const selected = selectedIds.includes(agent.id);
                    const disabled = !selected && selectedCount >= 5;
                    return (
                      <button
                        key={agent.id}
                        onClick={() => !disabled && toggle(agent.id)}
                        disabled={disabled}
                        className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left ${
                          selected
                            ? "bg-indigo-500/[0.08]"
                            : disabled
                            ? "opacity-40 cursor-not-allowed"
                            : "hover:bg-white/[0.03]"
                        }`}
                      >
                        {/* Checkbox */}
                        <div className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-colors ${
                          selected ? "bg-indigo-500 border-indigo-400" : "border-white/20"
                        }`}>
                          {selected && <span className="text-white text-[10px] font-bold">✓</span>}
                        </div>

                        {/* Avatar */}
                        <img src={`https://picsum.photos/seed/${agent.avatarSeed ?? agent.slug}/32/32`}
                          alt={agent.name} className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0" />

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className="font-mono text-xs text-white truncate">{agent.name}</p>
                          <p className="font-mono text-[10px] text-white/40 truncate">{agent.tagline}</p>
                        </div>

                        {/* Status + category */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[9px] text-white/30">{agent.category}</span>
                          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded-full ${
                            agent.status === "live" ? "bg-emerald-500/10 text-emerald-400"
                            : agent.status === "pending" ? "bg-amber-500/10 text-amber-400"
                            : "bg-indigo-500/10 text-indigo-400"
                          }`}>{agent.status}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pricing */}
            <div className="flex flex-col gap-2">
              <label className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Pricing</label>
              <div className="flex gap-3 flex-wrap">
                {(["free", "paid"] as const).map((p) => (
                  <button key={p} onClick={() => setPricing(p)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-xs transition-colors ${
                      pricing === p ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300" : "border-white/10 text-white/40 hover:text-white/60"
                    }`}>
                    <div className={`w-2 h-2 rounded-full border ${pricing === p ? "bg-indigo-400 border-indigo-400" : "border-white/30"}`} />
                    {p === "free" ? "Free" : "Paid"}
                  </button>
                ))}
                {pricing === "paid" && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs text-white/40">$</span>
                    <input type="number" min="0.01" step="0.01" placeholder="10.00" value={rateInput}
                      onChange={(e) => setRateInput(e.target.value)}
                      className="w-20 bg-white/[0.04] border border-white/10 rounded-lg px-2 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-indigo-500/40 transition-colors" />
                    <span className="font-mono text-[10px] text-white/30">/run</span>
                  </div>
                )}
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 font-mono text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex gap-2 px-5 py-4 border-t border-white/[0.07] shrink-0">
            <button onClick={handleCreate} disabled={saving || !canCreate}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600/80 hover:bg-indigo-600 border border-indigo-500/40 font-mono text-sm text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />}
              {saving ? "Creating…" : "Create Team"}
            </button>
            <button onClick={onClose} className="px-4 py-2.5 rounded-xl border border-white/10 font-mono text-sm text-white/40 hover:text-white/60 transition-colors">
              Cancel
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
