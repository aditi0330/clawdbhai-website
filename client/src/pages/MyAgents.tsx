import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Eye, Star, Download,
  MessageSquare, Edit3, Trash2, Archive, Send, Loader2,
  CheckCircle2, XCircle, Clock, AlertCircle,
  ExternalLink, Users, Heart, ChevronUp, Cpu, Bot,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { CATEGORIES } from "@/data/agents";
import { PublishModal } from "@/components/marketplace/PublishModal";
import { TeamBuilderModal } from "@/components/marketplace/TeamBuilderModal";
import { RequestsBoard } from "@/components/marketplace/RequestsBoard";
import { TopNav } from "@/components/TopNav";
import { useSavedAgents } from "@/hooks/useSavedAgents";
import type { Agent } from "@/data/agents";

// ── Types ──────────────────────────────────────────────────────────────────────
interface CreatorAgent {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  status: string;
  pricingModel: string;
  rate: number | null;
  rating: string | null;
  jobsCount: number | null;
  viewCount: number | null;
  weeklyViews: number;
  installCount: number;
  reviewCount: number;
  avatarSeed: string | null;
  capabilities: string[] | null;
  skills: string[] | null;
  description: string | null;
  fullDescription: string | null;
  integrations: string[] | null;
  tags: string[] | null;
  deploymentType: string | null;
  githubRepo: string | null;
  createdAt: string | null;
}

interface TeamMember {
  id: string; slug: string; name: string; tagline: string;
  category: string; avatarSeed: string | null; status: string;
}

interface CreatorTeam {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string | null;
  agentIds: string[];
  pricingModel: string;
  rate: number;
  status: string;
  avatarSeed: string | null;
  members: TeamMember[];
  createdAt: string | null;
}

// ── Constants ──────────────────────────────────────────────────────────────────
const STATUS_META: Record<string, { label: string; icon: React.ReactNode; cls: string; dot: string }> = {
  draft:    { label: "Draft",          icon: <Edit3 className="w-3 h-3" />,        cls: "text-indigo-600 bg-indigo-50 border-indigo-200",  dot: "bg-indigo-400" },
  pending:  { label: "Pending Review", icon: <Clock className="w-3 h-3" />,        cls: "text-amber-300 bg-amber-500/10 border-amber-500/25",     dot: "bg-amber-400" },
  live:     { label: "Live",           icon: <CheckCircle2 className="w-3 h-3" />, cls: "text-emerald-300 bg-emerald-500/10 border-emerald-500/25", dot: "bg-emerald-400 animate-pulse" },
  rejected: { label: "Rejected",       icon: <XCircle className="w-3 h-3" />,      cls: "text-rose-300 bg-rose-500/10 border-rose-500/25",        dot: "bg-rose-400" },
  archived: { label: "Archived",       icon: <Archive className="w-3 h-3" />,      cls: "text-slate-500 bg-slate-100 border-slate-200",               dot: "bg-white/20" },
};

const AGENT_TABS = ["All", "Draft", "Pending Review", "Live", "Rejected", "Archived"];
const TEAM_TABS  = ["All", "Draft", "Pending Review", "Live", "Archived"];

const STATUS_FOR_TAB: Record<string, string | null> = {
  "All": null,
  "Draft": "draft",
  "Pending Review": "pending",
  "Live": "live",
  "Rejected": "rejected",
  "Archived": "archived",
};

const cats = CATEGORIES.filter((c) => c !== "All");

// ── Helpers ───────────────────────────────────────────────────────────────────

// ── Edit form ──────────────────────────────────────────────────────────────────
function TagEditor({ label, items, onChange }: { label: string; items: string[]; onChange: (v: string[]) => void }) {
  const [input, setInput] = useState("");
  function add() {
    const t = input.trim();
    if (t && !items.includes(t)) onChange([...items, t]);
    setInput("");
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">{label}</label>
      <div className="flex flex-wrap gap-1.5 min-h-[28px]">
        {items.map((item) => (
          <span key={item} className="flex items-center gap-1 font-mono text-[10px] px-2 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-600">
            {item}
            <button onClick={() => onChange(items.filter((i) => i !== item))} className="text-slate-400 hover:text-slate-600 transition-colors leading-none">×</button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={`Add ${label.toLowerCase()}...`}
          className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 transition-colors"
        />
        <button onClick={add} className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-500 hover:text-slate-700 transition-colors">Add</button>
      </div>
    </div>
  );
}

// ── Agent card ─────────────────────────────────────────────────────────────────
function AgentCard({
  agent, onUpdated, onDeleted,
}: {
  agent: CreatorAgent;
  onUpdated: (updated: CreatorAgent) => void;
  onDeleted: (id: string) => void;
}) {
  const [editing, setEditing]           = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [showPublish, setShowPublish]   = useState(false);
  const [archiving, setArchiving]       = useState(false);
  const [deleting, setDeleting]         = useState(false);
  const [saving, setSaving]             = useState(false);
  const [error, setError]               = useState("");

  const [form, setForm] = useState({
    name:         agent.name,
    tagline:      agent.tagline,
    description:  agent.description ?? "",
    category:     agent.category,
    pricingModel: agent.pricingModel,
    rate:         agent.rate ? String(agent.rate / 100) : "",
    capabilities: agent.capabilities ?? [],
    skills:       agent.skills ?? [],
  });

  const meta = STATUS_META[agent.status ?? "draft"] ?? STATUS_META.draft;

  async function handleArchive() {
    setArchiving(true);
    setError("");
    try {
      const res = await fetch(`/api/creator/agents/${agent.id}/archive`, { method: "PATCH" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      onUpdated({ ...agent, status: "archived" });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setArchiving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/creator/agents/${agent.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      onDeleted(agent.id);
    } catch (e: any) {
      setError(e.message);
      setDeleting(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      const rate = form.pricingModel === "paid" ? Math.round(parseFloat(form.rate || "0") * 100) : 0;
      const res = await fetch(`/api/creator/agents/${agent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, rate }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      const updated = await res.json();
      onUpdated({ ...agent, ...updated });
      setEditing(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <motion.div
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        className="border border-slate-100 bg-white rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
      >
        {/* Card header */}
        <div className="flex items-start gap-3 p-4">
          <img
            src={`https://picsum.photos/seed/${agent.avatarSeed ?? agent.slug}/56/56`}
            alt={agent.name}
            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-pixel text-sm text-slate-900 tracking-wide truncate">{agent.name}</h3>
                <p className="font-mono text-[11px] text-slate-500 mt-0.5 leading-relaxed line-clamp-2">{agent.tagline}</p>
              </div>
              <span className={`flex items-center gap-1.5 shrink-0 font-mono text-[10px] px-2 py-1 rounded-full border ${meta.cls}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>
            </div>

            {/* Stats row */}
            <div className="flex items-center gap-4 mt-3 flex-wrap">
              <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                <Eye className="w-3 h-3" /> {agent.viewCount ?? 0}
              </span>
              <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                <Star className="w-3 h-3" /> {agent.rating ?? "—"}
              </span>
              <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                <Download className="w-3 h-3" /> {agent.installCount}
              </span>
              <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                <MessageSquare className="w-3 h-3" /> {agent.reviewCount}
              </span>
              <span className="font-mono text-[10px] text-slate-400">{agent.category}</span>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mb-2 flex items-center gap-2 font-mono text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
          </div>
        )}

        {/* Edit form */}
        <AnimatePresence>
          {editing && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-slate-100"
            >
              <div className="p-4 flex flex-col gap-4">
                <p className="font-mono text-[10px] text-slate-400 tracking-widest uppercase">Edit agent</p>

                <div className="flex flex-col gap-1.5">
                  <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Name</label>
                  <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Tagline</label>
                  <input value={form.tagline} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Description / Soul</label>
                  <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={4}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors resize-none leading-relaxed" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Category</label>
                  <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors">
                    {cats.map((c) => <option key={c} value={c}>{c}</option>)}
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Pricing</label>
                  <div className="flex gap-3 flex-wrap">
                    {(["free", "paid"] as const).map((p) => (
                      <button key={p} onClick={() => setForm((f) => ({ ...f, pricingModel: p }))}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-xs transition-colors ${
                          form.pricingModel === p ? "border-indigo-300 bg-indigo-50 text-indigo-600" : "border-slate-200 text-slate-500 hover:text-slate-600"
                        }`}>
                        <div className={`w-2 h-2 rounded-full border ${form.pricingModel === p ? "bg-indigo-400 border-indigo-400" : "border-white/30"}`} />
                        {p === "free" ? "Free" : "Paid"}
                      </button>
                    ))}
                    {form.pricingModel === "paid" && (
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs text-slate-500">$</span>
                        <input type="number" min="0.01" step="0.01" placeholder="5.00" value={form.rate}
                          onChange={(e) => setForm((f) => ({ ...f, rate: e.target.value }))}
                          className="w-20 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors" />
                        <span className="font-mono text-[10px] text-slate-400">/run</span>
                      </div>
                    )}
                  </div>
                </div>

                <TagEditor label="Capabilities" items={form.capabilities}
                  onChange={(v) => setForm((f) => ({ ...f, capabilities: v }))} />

                <TagEditor label="Skills" items={form.skills}
                  onChange={(v) => setForm((f) => ({ ...f, skills: v }))} />

                <div className="flex gap-2 pt-1">
                  <button onClick={handleSave} disabled={saving}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 font-mono text-xs text-white transition-colors disabled:opacity-50">
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    Save changes
                  </button>
                  <button onClick={() => { setEditing(false); setError(""); }}
                    className="px-4 py-2 rounded-lg border border-slate-200 font-mono text-xs text-slate-500 hover:text-slate-600 transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Actions bar */}
        <div className="flex items-center gap-2 px-4 py-3 border-t border-slate-100 flex-wrap">
          <button onClick={() => { setEditing((v) => !v); setError(""); setDeleteConfirm(false); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-500 hover:text-slate-700 transition-colors">
            <Edit3 className="w-3 h-3" />
            {editing ? "Close edit" : "Edit"}
          </button>

          {agent.status === "live" && (
            <Link href={`/agent-marketplace/${agent.slug}`}>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-500 hover:text-slate-700 transition-colors cursor-pointer">
                <ExternalLink className="w-3 h-3" />
                View live
              </div>
            </Link>
          )}

          {["draft", "rejected"].includes(agent.status ?? "") && (
            <button onClick={() => setShowPublish(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 font-mono text-[11px] text-emerald-300 transition-colors">
              <Send className="w-3 h-3" />
              Publish to Marketplace
            </button>
          )}

          {agent.status === "live" && (
            <button onClick={handleArchive} disabled={archiving}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-500 hover:text-slate-600 transition-colors disabled:opacity-50">
              {archiving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Archive className="w-3 h-3" />}
              Archive
            </button>
          )}

          {["draft", "pending"].includes(agent.status ?? "") && (
            deleteConfirm ? (
              <div className="flex items-center gap-2 ml-auto">
                <span className="font-mono text-[10px] text-slate-500">Delete {agent.name}?</span>
                <button onClick={handleDelete} disabled={deleting}
                  className="font-mono text-[10px] text-rose-400 hover:text-rose-300 transition-colors disabled:opacity-50">
                  {deleting ? "Deleting…" : "Yes, delete"}
                </button>
                <button onClick={() => setDeleteConfirm(false)} className="font-mono text-[10px] text-slate-400 hover:text-slate-500 transition-colors">
                  Cancel
                </button>
              </div>
            ) : (
              <button onClick={() => { setDeleteConfirm(true); setError(""); }} className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-rose-500/30 hover:bg-rose-500/[0.06] font-mono text-[11px] text-slate-400 hover:text-rose-400 transition-colors">
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            )
          )}
        </div>
      </motion.div>

      {showPublish && (
        <PublishModal
          type="agent"
          id={agent.id}
          name={agent.name}
          tagline={agent.tagline}
          category={agent.category}
          avatarSeed={agent.avatarSeed ?? undefined}
          currentPricingModel={agent.pricingModel}
          currentRate={agent.rate ?? 0}
          currentTags={agent.tags ?? []}
          onSuccess={(updated) => { onUpdated({ ...agent, ...updated }); setShowPublish(false); }}
          onClose={() => setShowPublish(false)}
        />
      )}
    </>
  );
}

// ── Team card ──────────────────────────────────────────────────────────────────
function TeamCard({
  team, onUpdated, onDeleted, onPublish,
}: {
  team: CreatorTeam;
  onUpdated: (updated: CreatorTeam) => void;
  onDeleted: (id: string) => void;
  onPublish: (team: CreatorTeam) => void;
}) {
  const [editing, setEditing]           = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [archiving, setArchiving]       = useState(false);
  const [deleting, setDeleting]         = useState(false);
  const [saving, setSaving]             = useState(false);
  const [error, setError]               = useState("");

  const [form, setForm] = useState({
    name:         team.name,
    tagline:      team.tagline,
    description:  team.description ?? "",
    pricingModel: team.pricingModel,
    rate:         team.rate > 0 ? String(team.rate / 100) : "",
  });

  const meta = STATUS_META[team.status ?? "draft"] ?? STATUS_META.draft;

  async function handleArchive() {
    setArchiving(true);
    setError("");
    try {
      const res = await fetch(`/api/creator/teams/${team.id}/archive`, { method: "PATCH" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      onUpdated({ ...team, status: "archived" });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setArchiving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/creator/teams/${team.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      onDeleted(team.id);
    } catch (e: any) {
      setError(e.message);
      setDeleting(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      const rate = form.pricingModel === "paid" ? Math.round(parseFloat(form.rate || "0") * 100) : 0;
      const res = await fetch(`/api/creator/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, rate }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      const updated = await res.json();
      onUpdated({ ...team, ...updated });
      setEditing(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="border border-slate-100 bg-white rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
    >
      {/* Card header */}
      <div className="flex items-start gap-3 p-4">
        {/* Team avatar collage */}
        <div className="relative w-12 h-12 shrink-0">
          {team.members.slice(0, 3).map((m, i) => (
            <img
              key={m.id}
              src={`https://picsum.photos/seed/${m.avatarSeed ?? m.slug}/32/32`}
              alt={m.name}
              className="absolute rounded-lg object-cover border border-black"
              style={{
                width: i === 0 ? 32 : 24,
                height: i === 0 ? 32 : 24,
                top: i === 0 ? 0 : i === 1 ? 20 : 8,
                left: i === 0 ? 0 : i === 1 ? 20 : 28,
                zIndex: 3 - i,
              }}
            />
          ))}
          {team.members.length === 0 && (
            <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center">
              <Users className="w-5 h-5 text-indigo-400" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-pixel text-sm text-slate-900 tracking-wide truncate">{team.name}</h3>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-600 shrink-0">TEAM</span>
              </div>
              <p className="font-mono text-[11px] text-slate-500 mt-0.5 leading-relaxed line-clamp-2">{team.tagline}</p>
            </div>
            <span className={`flex items-center gap-1.5 shrink-0 font-mono text-[10px] px-2 py-1 rounded-full border ${meta.cls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
              {meta.label}
            </span>
          </div>

          {/* Members preview */}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Users className="w-3 h-3 text-slate-400" />
            <span className="font-mono text-[10px] text-slate-400">{team.members.length} agent{team.members.length !== 1 ? "s" : ""}</span>
            {team.members.slice(0, 3).map((m) => (
              <span key={m.id} className="font-mono text-[10px] text-slate-400 truncate max-w-[80px]">{m.name}</span>
            ))}
            {team.members.length > 3 && (
              <span className="font-mono text-[10px] text-slate-400">+{team.members.length - 3} more</span>
            )}
            <span className="ml-2 font-mono text-[10px] text-slate-400">
              {team.pricingModel === "free" ? "Free" : `$${(team.rate / 100).toFixed(2)}/run`}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mx-4 mb-2 flex items-center gap-2 font-mono text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
        </div>
      )}

      {/* Inline edit */}
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-slate-100"
          >
            <div className="p-4 flex flex-col gap-4">
              <p className="font-mono text-[10px] text-slate-400 tracking-widest uppercase">Edit team</p>

              <div className="flex flex-col gap-1.5">
                <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Name</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors" />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Tagline</label>
                <input value={form.tagline} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors" />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Description</label>
                <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors resize-none leading-relaxed" />
              </div>

              <div className="flex flex-col gap-2">
                <label className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">Pricing</label>
                <div className="flex gap-3 flex-wrap">
                  {(["free", "paid"] as const).map((p) => (
                    <button key={p} onClick={() => setForm((f) => ({ ...f, pricingModel: p }))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-xs transition-colors ${
                        form.pricingModel === p ? "border-indigo-300 bg-indigo-50 text-indigo-600" : "border-slate-200 text-slate-500 hover:text-slate-600"
                      }`}>
                      <div className={`w-2 h-2 rounded-full border ${form.pricingModel === p ? "bg-indigo-400 border-indigo-400" : "border-white/30"}`} />
                      {p === "free" ? "Free" : "Paid"}
                    </button>
                  ))}
                  {form.pricingModel === "paid" && (
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs text-slate-500">$</span>
                      <input type="number" min="0.01" step="0.01" placeholder="10.00" value={form.rate}
                        onChange={(e) => setForm((f) => ({ ...f, rate: e.target.value }))}
                        className="w-20 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-300 transition-colors" />
                      <span className="font-mono text-[10px] text-slate-400">/run</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button onClick={handleSave} disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 font-mono text-xs text-white transition-colors disabled:opacity-50">
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  Save changes
                </button>
                <button onClick={() => { setEditing(false); setError(""); }}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-mono text-xs text-slate-500 hover:text-slate-600 transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions bar */}
      <div className="flex items-center gap-2 px-4 py-3 border-t border-slate-100 flex-wrap">
        <button onClick={() => { setEditing((v) => !v); setError(""); setDeleteConfirm(false); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-500 hover:text-slate-700 transition-colors">
          <Edit3 className="w-3 h-3" />
          {editing ? "Close edit" : "Edit"}
        </button>

        {team.status === "live" && (
          <Link href={`/teams/${team.slug}`}>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-500 hover:text-slate-700 transition-colors cursor-pointer">
              <ExternalLink className="w-3 h-3" />
              View live
            </div>
          </Link>
        )}

        {["draft", "rejected"].includes(team.status ?? "") && (
          <button onClick={() => onPublish(team)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 font-mono text-[11px] text-emerald-300 transition-colors">
            <Send className="w-3 h-3" />
            Publish to Marketplace
          </button>
        )}

        {team.status === "live" && (
          <button onClick={handleArchive} disabled={archiving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-500 hover:text-slate-600 transition-colors disabled:opacity-50">
            {archiving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Archive className="w-3 h-3" />}
            Archive
          </button>
        )}

        {["draft", "pending"].includes(team.status ?? "") && (
          deleteConfirm ? (
            <div className="flex items-center gap-2 ml-auto">
              <span className="font-mono text-[10px] text-slate-500">Delete {team.name}?</span>
              <button onClick={handleDelete} disabled={deleting}
                className="font-mono text-[10px] text-rose-400 hover:text-rose-300 transition-colors disabled:opacity-50">
                {deleting ? "Deleting…" : "Yes, delete"}
              </button>
              <button onClick={() => setDeleteConfirm(false)} className="font-mono text-[10px] text-slate-400 hover:text-slate-500 transition-colors">
                Cancel
              </button>
            </div>
          ) : (
            <button onClick={() => { setDeleteConfirm(true); setError(""); }} className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-rose-500/30 hover:bg-rose-500/[0.06] font-mono text-[11px] text-slate-400 hover:text-rose-400 transition-colors">
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          )
        )}
      </div>
    </motion.div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function MyAgents() {
  usePageMeta("My Workspace — Clawdbhai", "Manage your AI agents and teams", { noindex: true });

  const { user, logout, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();

  const [agents, setAgents]         = useState<CreatorAgent[]>([]);
  const [teams, setTeams]           = useState<CreatorTeam[]>([]);
  const [loading, setLoading]       = useState(true);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [activeAgentTab, setActiveAgentTab] = useState("All");
  const [activeTeamTab, setActiveTeamTab]   = useState("All");
  const [view, setView]             = useState<"agents" | "teams" | "saved" | "requests">("agents");
  const [showTeamBuilder, setShowTeamBuilder] = useState(false);
  const [publishTeam, setPublishTeam] = useState<CreatorTeam | null>(null);
  const { saved } = useSavedAgents();
  const [savedAgents, setSavedAgents]     = useState<Agent[]>([]);
  const [savedLoading, setSavedLoading]   = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate("/landing");
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/creator/agents")
      .then((r) => r.json())
      .then((data) => { setAgents(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/creator/teams")
      .then((r) => r.json())
      .then((data) => { setTeams(Array.isArray(data) ? data : []); setTeamsLoading(false); })
      .catch(() => setTeamsLoading(false));
  }, [user]);

  // Fetch saved agents from marketplace when saved view is active
  useEffect(() => {
    if (view !== "saved" || saved.size === 0) { setSavedAgents([]); return; }
    setSavedLoading(true);
    fetch("/api/agents")
      .then((r) => r.json())
      .then((data) => {
        const list: Agent[] = Array.isArray(data) ? data : data.agents ?? [];
        setSavedAgents(list.filter((a) => saved.has(a.slug)));
      })
      .catch(() => {})
      .finally(() => setSavedLoading(false));
  }, [view, saved]);

  const onUpdated = useCallback((updated: CreatorAgent) => {
    setAgents((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
  }, []);

  const onDeleted = useCallback((id: string) => {
    setAgents((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const onTeamUpdated = useCallback((updated: CreatorTeam) => {
    setTeams((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
  }, []);

  const onTeamDeleted = useCallback((id: string) => {
    setTeams((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Filtered lists
  const agentStatusFilter = STATUS_FOR_TAB[activeAgentTab];
  const filteredAgents = agentStatusFilter ? agents.filter((a) => a.status === agentStatusFilter) : agents;

  const teamStatusFilter = STATUS_FOR_TAB[activeTeamTab];
  const filteredTeams = teamStatusFilter ? teams.filter((t) => t.status === teamStatusFilter) : teams;

  const agentCountFor = (tab: string) => {
    const s = STATUS_FOR_TAB[tab];
    return s ? agents.filter((a) => a.status === s).length : agents.length;
  };
  const teamCountFor = (tab: string) => {
    const s = STATUS_FOR_TAB[tab];
    return s ? teams.filter((t) => t.status === s).length : teams.length;
  };

  // Agents eligible for team picker
  const pickableAgents = agents.map((a) => ({
    id: a.id, name: a.name, tagline: a.tagline, category: a.category,
    avatarSeed: a.avatarSeed, status: a.status, slug: a.slug,
  }));

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-white flex flex-col">

      <TopNav active="my-agents" />

      {/* ── Main ─────────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">

        {/* Header */}
        <div className="border-b border-slate-100 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 flex-wrap max-w-6xl mx-auto w-full">
          <h1 className="font-pixel text-lg text-slate-900 tracking-wider">MY WORKSPACE</h1>

          <div className="flex items-center gap-3">
            {/* View toggle */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5 gap-0.5">
              {([
                { id: "agents",   label: "Agents",   count: agents.length },
                { id: "teams",    label: "Teams",    count: teams.length },
                { id: "saved",    label: "Saved",    count: saved.size },
                { id: "requests", label: "Requests", count: null },
              ] as const).map(({ id, label, count }) => (
                <button key={id} onClick={() => setView(id)}
                  className={`px-3 py-1.5 rounded-md font-mono text-[11px] transition-colors ${
                    view === id ? "bg-white text-indigo-600 border border-indigo-200 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}>
                  {label}{count !== null && count > 0 ? ` (${count})` : ""}
                </button>
              ))}
            </div>

            {/* CTA */}
            {view === "agents" ? (
              <Link href="/agent-builder">
                <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-600 font-mono text-xs text-white transition-colors cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  New Agent
                </div>
              </Link>
            ) : view === "teams" ? (
              <button
                onClick={() => setShowTeamBuilder(true)}
                disabled={agents.length < 2}
                title={agents.length < 2 ? "You need at least 2 agents to create a team" : undefined}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-600 font-mono text-xs text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                New Team
              </button>
            ) : null}
          </div>
        </div>

        {/* ── Agents view ──────────────────────────────────────────────────── */}
        {view === "agents" && (
          <>
            {/* Tabs */}
            <div className="border-b border-slate-100 px-4 sm:px-6 flex gap-1 overflow-x-auto max-w-6xl mx-auto w-full">
              {AGENT_TABS.map((tab) => {
                const count = agentCountFor(tab);
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveAgentTab(tab)}
                    className={`flex items-center gap-1.5 px-3 py-3 font-mono text-[11px] border-b-2 transition-colors whitespace-nowrap ${
                      activeAgentTab === tab
                        ? "border-indigo-500 text-indigo-600"
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {tab}
                    {count > 0 && (
                      <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded-full ${
                        activeAgentTab === tab ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-500"
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Agent content */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {loading && (
                <div className="flex justify-center pt-20">
                  <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
                </div>
              )}

              {!loading && agents.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center justify-center py-24 gap-6 text-center"
                >
                  <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                    <Cpu className="w-7 h-7 text-indigo-400" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="font-pixel text-xl text-slate-900 tracking-wider">No agents yet</h2>
                    <p className="font-mono text-sm text-slate-400 max-w-xs leading-relaxed">
                      Chat with Clawdbot to create your first agent — no forms, no config.
                    </p>
                  </div>
                  <Link href="/dashboard?prompt=Create%20an%20agent%20that%20">
                    <div className="flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 font-mono text-sm text-white transition-colors cursor-pointer">
                      <Bot className="w-4 h-4" />
                      Go to Chat
                    </div>
                  </Link>
                </motion.div>
              )}

              {!loading && agents.length > 0 && filteredAgents.length === 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center py-20 gap-3 text-center"
                >
                  <p className="font-mono text-sm text-slate-400">No {activeAgentTab.toLowerCase()} agents.</p>
                  <button onClick={() => setActiveAgentTab("All")} className="font-mono text-[11px] text-indigo-500 hover:text-indigo-700 transition-colors">
                    Show all agents
                  </button>
                </motion.div>
              )}

              <AnimatePresence mode="popLayout">
                {!loading && filteredAgents.length > 0 && (
                  <motion.div className="flex flex-col gap-3 max-w-2xl">
                    {filteredAgents.map((agent) => (
                      <AgentCard
                        key={agent.id}
                        agent={agent}
                        onUpdated={onUpdated}
                        onDeleted={onDeleted}
                      />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        )}

        {/* ── Teams view ───────────────────────────────────────────────────── */}
        {view === "teams" && (
          <>
            {/* Tabs */}
            <div className="border-b border-slate-100 px-4 sm:px-6 flex gap-1 overflow-x-auto max-w-6xl mx-auto w-full">
              {TEAM_TABS.map((tab) => {
                const count = teamCountFor(tab);
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTeamTab(tab)}
                    className={`flex items-center gap-1.5 px-3 py-3 font-mono text-[11px] border-b-2 transition-colors whitespace-nowrap ${
                      activeTeamTab === tab
                        ? "border-indigo-500 text-indigo-600"
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {tab}
                    {count > 0 && (
                      <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded-full ${
                        activeTeamTab === tab ? "bg-indigo-500/20 text-indigo-300" : "bg-white/[0.06] text-slate-400"
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Teams content */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {teamsLoading && (
                <div className="flex justify-center pt-20">
                  <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
                </div>
              )}

              {!teamsLoading && teams.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center justify-center py-24 gap-6 text-center"
                >
                  <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                    <Users className="w-7 h-7 text-indigo-400" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="font-pixel text-xl text-slate-900 tracking-wider">No teams yet</h2>
                    <p className="font-mono text-sm text-slate-400 max-w-xs leading-relaxed">
                      Bundle 2–5 of your agents into a team listing for the marketplace.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowTeamBuilder(true)}
                    disabled={agents.length < 2}
                    title={agents.length < 2 ? "Create at least 2 agents first" : undefined}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 font-mono text-sm text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    Build a Team
                  </button>
                  {agents.length < 2 && (
                    <p className="font-mono text-[10px] text-slate-400">You need at least 2 agents first.</p>
                  )}
                </motion.div>
              )}

              {!teamsLoading && teams.length > 0 && filteredTeams.length === 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center py-20 gap-3 text-center"
                >
                  <p className="font-mono text-sm text-slate-400">No {activeTeamTab.toLowerCase()} teams.</p>
                  <button onClick={() => setActiveTeamTab("All")} className="font-mono text-[11px] text-indigo-500 hover:text-indigo-700 transition-colors">
                    Show all teams
                  </button>
                </motion.div>
              )}

              <AnimatePresence mode="popLayout">
                {!teamsLoading && filteredTeams.length > 0 && (
                  <motion.div className="flex flex-col gap-3 max-w-2xl">
                    {filteredTeams.map((team) => (
                      <TeamCard
                        key={team.id}
                        team={team}
                        onUpdated={onTeamUpdated}
                        onDeleted={onTeamDeleted}
                        onPublish={setPublishTeam}
                      />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        )}

        {/* ── Saved view ───────────────────────────────────────────────────── */}
        {view === "saved" && (
          <div className="flex-1 overflow-y-auto px-6 py-6">
            {savedLoading && (
              <div className="flex justify-center pt-20"><Loader2 className="w-5 h-5 text-slate-400 animate-spin" /></div>
            )}

            {!savedLoading && saved.size === 0 && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center justify-center py-24 gap-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                  <Heart className="w-7 h-7 text-rose-400" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-pixel text-xl text-slate-900 tracking-wider">No saved agents</h2>
                  <p className="font-mono text-sm text-slate-400 max-w-xs leading-relaxed">
                    Heart agents on the marketplace to save them here.
                  </p>
                </div>
                <Link href="/">
                  <div className="flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 font-mono text-sm text-white transition-colors cursor-pointer">
                    Browse Marketplace
                  </div>
                </Link>
              </motion.div>
            )}

            {!savedLoading && savedAgents.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl">
                {savedAgents.map((agent) => (
                  <Link href={`/agent-marketplace/${agent.slug}`} key={agent.slug}>
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                      className="border border-slate-100 bg-white rounded-xl p-4 hover:border-white/[0.14] hover:bg-slate-50 transition-all cursor-pointer">
                      <div className="flex items-start gap-3">
                        <img src={`https://picsum.photos/seed/${agent.avatarSeed ?? agent.slug}/48/48`}
                          alt={agent.name} className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-pixel text-sm text-slate-900 tracking-wide truncate">{agent.name}</p>
                          <p className="font-mono text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">{agent.tagline}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="font-mono text-[9px] text-slate-400 bg-slate-50 border border-slate-100 px-1.5 py-0.5 rounded-full">{agent.category}</span>
                            {agent.pricingModel === "free" || !agent.rate
                              ? <span className="font-mono text-[9px] text-emerald-400">FREE</span>
                              : <span className="font-mono text-[9px] text-indigo-400">${agent.rate}/hr</span>}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Requests view ────────────────────────────────────────────────── */}
        {view === "requests" && (
          <div className="flex-1 overflow-y-auto">
            <RequestsBoard onGoToMarketplace={() => {}} />
          </div>
        )}
      </main>

      {/* ── Modals ───────────────────────────────────────────────────────────── */}
      {showTeamBuilder && (
        <TeamBuilderModal
          agents={pickableAgents}
          onCreated={(team) => {
            setTeams((prev) => [team, ...prev]);
            setShowTeamBuilder(false);
            setView("teams");
          }}
          onClose={() => setShowTeamBuilder(false)}
        />
      )}

      {publishTeam && (
        <PublishModal
          type="team"
          id={publishTeam.id}
          name={publishTeam.name}
          tagline={publishTeam.tagline}
          avatarSeed={publishTeam.avatarSeed ?? undefined}
          currentPricingModel={publishTeam.pricingModel}
          currentRate={publishTeam.rate}
          onSuccess={(updated) => {
            onTeamUpdated({ ...publishTeam, ...updated });
            setPublishTeam(null);
          }}
          onClose={() => setPublishTeam(null)}
        />
      )}
    </div>
  );
}
