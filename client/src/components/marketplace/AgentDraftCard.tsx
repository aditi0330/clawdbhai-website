import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, ChevronDown, ChevronUp, Loader2,
  Cpu, Wrench, ExternalLink, AlertCircle,
} from "lucide-react";
import { Link } from "wouter";
import { type AgentDraft } from "@/lib/parseAgentDraft";
import { CATEGORIES } from "@/data/agents";

// ── Types ─────────────────────────────────────────────────────────────────────
type CardState = "idle" | "editing" | "creating" | "created" | "error";

interface CreatedAgent {
  id: string;
  slug: string;
  name: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const TOOL_COLORS: Record<string, string> = {
  web_search: "bg-blue-500/15 text-blue-300 border-blue-500/25",
  web_fetch:  "bg-violet-500/15 text-violet-300 border-violet-500/25",
  exec:       "bg-amber-500/15 text-amber-300 border-amber-500/25",
};

function ToolChip({ tool }: { tool: string }) {
  const cls = TOOL_COLORS[tool] ?? "bg-white/10 text-white/50 border-white/15";
  return (
    <span className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${cls}`}>
      {tool}
    </span>
  );
}

function SkillChip({ label }: { label: string }) {
  return (
    <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-white/10 bg-white/[0.04] text-white/50">
      {label}
    </span>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export function AgentDraftCard({ draft: initialDraft }: { draft: AgentDraft }) {
  const [draft, setDraft]     = useState<AgentDraft>(initialDraft);
  const [state, setState]     = useState<CardState>("idle");
  const [editing, setEditing] = useState(false);
  const [soulExpanded, setSoulExpanded] = useState(false);
  const [created, setCreated] = useState<CreatedAgent | null>(null);
  const [error, setError]     = useState("");

  // Pricing edit state
  const [editPricing, setEditPricing] = useState<"free" | "paid">(
    initialDraft.pricingModel === "paid" ? "paid" : "free"
  );
  const [editRate, setEditRate] = useState(
    initialDraft.rate > 0 ? String(initialDraft.rate / 100) : ""
  );

  const cats = CATEGORIES.filter((c) => c !== "All");

  async function handleConfirm() {
    setState("creating");
    setError("");
    try {
      const res = await fetch("/api/creator/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name:         draft.name,
          tagline:      draft.tagline,
          description:  draft.soul,
          category:     draft.category,
          capabilities: draft.capabilities,
          skills:       draft.skills,
          tags:         draft.tools,
          pricingModel: draft.pricingModel,
          rate:         draft.rate,
          avatarSeed:   draft.avatarSeed,
          status:       "draft",
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }

      const agent = await res.json();
      setCreated({ id: agent.id, slug: agent.slug, name: agent.name });
      setState("created");
    } catch (err: any) {
      setError(err.message ?? "Something went wrong");
      setState("error");
    }
  }

  function handleSaveEdit() {
    const rate = editPricing === "paid"
      ? Math.round(parseFloat(editRate || "0") * 100)
      : 0;
    setDraft((d) => ({ ...d, pricingModel: editPricing, rate }));
    setEditing(false);
  }

  // ── Created state ─────────────────────────────────────────────────────────
  if (state === "created" && created) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5 flex flex-col gap-3"
      >
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div>
            <p className="font-pixel text-sm text-emerald-300 tracking-wider">
              {created.name} created
            </p>
            <p className="font-mono text-[11px] text-white/40 mt-0.5">
              Saved as a draft in your My Agents.
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link href="/my-agents">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30 font-mono text-xs text-emerald-300 hover:bg-emerald-500/30 transition-colors cursor-pointer">
              View in My Agents
              <ExternalLink className="w-3 h-3" />
            </div>
          </Link>
          <Link href={`/agent-marketplace/${created.slug}`}>
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 font-mono text-xs text-white/50 hover:text-white/70 hover:bg-white/[0.06] transition-colors cursor-pointer">
              Preview agent page
            </div>
          </Link>
        </div>
      </motion.div>
    );
  }

  const soulPreview = draft.soul.length > 140 && !soulExpanded
    ? draft.soul.slice(0, 140) + "…"
    : draft.soul;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.04] overflow-hidden"
    >
      {/* Header bar */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-indigo-500/15 bg-indigo-500/[0.06]">
        <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
        <span className="font-mono text-[10px] text-indigo-300/80 tracking-widest uppercase flex-1">
          Agent ready to create
        </span>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300">
          {draft.category}
        </span>
        <span className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
          draft.pricingModel === "paid"
            ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
            : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
        }`}>
          {draft.pricingModel === "paid"
            ? `$${(draft.rate / 100).toFixed(2)}/run`
            : "FREE"}
        </span>
      </div>

      {/* Body */}
      <div className="p-4 flex gap-4">
        {/* Avatar */}
        <div className="shrink-0">
          <img
            src={`https://picsum.photos/seed/${draft.avatarSeed}/64/64`}
            alt={draft.name}
            className="w-14 h-14 rounded-xl object-cover border border-white/10"
          />
        </div>

        {/* Main info */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          {/* Name + tagline */}
          <div>
            <h3 className="font-pixel text-base text-white tracking-wide leading-tight">
              {draft.name}
            </h3>
            <p className="font-mono text-xs text-white/50 mt-1 leading-relaxed">
              {draft.tagline}
            </p>
          </div>

          {/* Soul */}
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-3 py-2.5">
            <p className="font-mono text-[10px] text-white/30 mb-1 tracking-widest uppercase">
              Soul / System Prompt
            </p>
            <p className="font-mono text-[11px] text-white/60 leading-relaxed">
              {soulPreview}
            </p>
            {draft.soul.length > 140 && (
              <button
                onClick={() => setSoulExpanded((v) => !v)}
                className="font-mono text-[10px] text-indigo-400/70 hover:text-indigo-400 transition-colors mt-1 flex items-center gap-1"
              >
                {soulExpanded ? (
                  <><ChevronUp className="w-3 h-3" /> show less</>
                ) : (
                  <><ChevronDown className="w-3 h-3" /> show more</>
                )}
              </button>
            )}
          </div>

          {/* Tools + Skills */}
          <div className="flex flex-col gap-2">
            {draft.tools.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Wrench className="w-3 h-3 text-white/25 shrink-0" />
                {draft.tools.map((t) => <ToolChip key={t} tool={t} />)}
              </div>
            )}
            {draft.skills.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Cpu className="w-3 h-3 text-white/25 shrink-0" />
                {draft.skills.map((s) => <SkillChip key={s} label={s} />)}
              </div>
            )}
          </div>

          {/* Capabilities */}
          {draft.capabilities.length > 0 && (
            <div className="flex flex-col gap-1">
              {draft.capabilities.map((cap) => (
                <div key={cap} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3 h-3 text-indigo-400/60 shrink-0 mt-0.5" />
                  <span className="font-mono text-[11px] text-white/55 leading-relaxed">{cap}</span>
                </div>
              ))}
            </div>
          )}

          {/* Edit panel */}
          <AnimatePresence>
            {editing && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="border border-white/10 bg-white/[0.03] rounded-lg p-3 flex flex-col gap-3 mt-1">
                  <p className="font-mono text-[10px] text-white/30 tracking-widest uppercase">
                    Edit details
                  </p>

                  {/* Name */}
                  <div className="flex flex-col gap-1">
                    <label className="font-mono text-[10px] text-white/40">Name</label>
                    <input
                      value={draft.name}
                      onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                      className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-indigo-500/40 transition-colors"
                    />
                  </div>

                  {/* Tagline */}
                  <div className="flex flex-col gap-1">
                    <label className="font-mono text-[10px] text-white/40">Tagline</label>
                    <input
                      value={draft.tagline}
                      onChange={(e) => setDraft((d) => ({ ...d, tagline: e.target.value }))}
                      className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-indigo-500/40 transition-colors"
                    />
                  </div>

                  {/* Category */}
                  <div className="flex flex-col gap-1">
                    <label className="font-mono text-[10px] text-white/40">Category</label>
                    <select
                      value={draft.category}
                      onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                      className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-indigo-500/40 transition-colors"
                    >
                      {cats.map((c) => <option key={c} value={c}>{c}</option>)}
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {/* Pricing */}
                  <div className="flex flex-col gap-2">
                    <label className="font-mono text-[10px] text-white/40">Pricing</label>
                    <div className="flex gap-3">
                      {(["free", "paid"] as const).map((p) => (
                        <button
                          key={p}
                          onClick={() => setEditPricing(p)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-xs transition-colors ${
                            editPricing === p
                              ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                              : "border-white/10 text-white/40 hover:text-white/60"
                          }`}
                        >
                          <div className={`w-2 h-2 rounded-full border ${
                            editPricing === p ? "bg-indigo-400 border-indigo-400" : "border-white/30"
                          }`} />
                          {p === "free" ? "Free" : "Paid"}
                        </button>
                      ))}
                      {editPricing === "paid" && (
                        <div className="flex items-center gap-1.5 flex-1">
                          <span className="font-mono text-xs text-white/40">$</span>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            placeholder="5.00"
                            value={editRate}
                            onChange={(e) => setEditRate(e.target.value)}
                            className="w-full bg-white/[0.04] border border-white/10 rounded-lg px-2 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-indigo-500/40 transition-colors"
                          />
                          <span className="font-mono text-[10px] text-white/30 whitespace-nowrap">/run</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={handleSaveEdit}
                    className="self-start px-4 py-2 rounded-lg bg-indigo-600/70 hover:bg-indigo-600 border border-indigo-500/40 font-mono text-xs text-white transition-colors"
                  >
                    Save changes
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error */}
          {state === "error" && error && (
            <div className="flex items-center gap-2 font-mono text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 flex-wrap pt-1">
            <button
              onClick={handleConfirm}
              disabled={state === "creating"}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/80 hover:bg-emerald-600 border border-emerald-500/40 font-mono text-xs text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {state === "creating" ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating…</>
              ) : (
                <><CheckCircle2 className="w-3.5 h-3.5" /> Confirm & Create</>
              )}
            </button>

            <button
              onClick={() => setEditing((v) => !v)}
              disabled={state === "creating"}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] font-mono text-xs text-white/50 hover:text-white/70 transition-colors disabled:opacity-50"
            >
              {editing ? "Cancel edit" : "Edit details"}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
