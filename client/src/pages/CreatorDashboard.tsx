import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useLocation } from "wouter";
import {
  Plus, Eye, Star, Briefcase, Download, Edit3, Trash2,
  CheckCircle2, Clock, XCircle, Archive, ChevronDown, ChevronUp,
  X, Loader2, ArrowLeft, Github, Package, Cpu,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { CATEGORIES } from "@/data/agents";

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
  featured: boolean | null;
  isNew: boolean | null;
  createdAt: string | null;
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const STATUS_META: Record<string, { label: string; icon: React.ReactNode; cls: string }> = {
  pending:  { label: "Pending Review", icon: <Clock className="w-3 h-3" />,       cls: "text-amber-600 bg-amber-50 border-amber-200" },
  live:     { label: "Live",           icon: <CheckCircle2 className="w-3 h-3" />, cls: "text-emerald-600 bg-emerald-50 border-emerald-200" },
  rejected: { label: "Rejected",       icon: <XCircle className="w-3 h-3" />,      cls: "text-rose-600 bg-rose-50 border-rose-200" },
  archived: { label: "Archived",       icon: <Archive className="w-3 h-3" />,      cls: "text-slate-600 bg-slate-50 border-slate-200" },
};

function StatPill({ icon, value, label }: { icon: React.ReactNode; value: string | number; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-slate-500">{icon}</span>
      <span className="font-pixel text-base text-slate-800">{value}</span>
      <span className="font-mono text-[10px] text-slate-500">{label}</span>
    </div>
  );
}

// ── Agent form (create / edit) ─────────────────────────────────────────────────
const DEPLOYMENT_TYPES = [
  { value: "api",         label: "API" },
  { value: "self_hosted", label: "Self-Hosted" },
];
const PRICING_MODELS = [
  { value: "paid",        label: "Paid ($/hr)" },
  { value: "open_source", label: "Open Source" },
];
const INTEGRATION_OPTIONS = [
  "github","gitlab","slack","notion","google-docs","google-sheets",
  "jira","linear","figma","airtable","hubspot","docusign","excel","discord",
];

function TagEditor({
  label, items, onChange, placeholder, suggestions,
}: {
  label: string; items: string[]; onChange: (v: string[]) => void;
  placeholder?: string; suggestions?: string[];
}) {
  const [input, setInput] = useState("");
  function add(v: string) {
    const t = v.trim();
    if (t && !items.includes(t)) onChange([...items, t]);
    setInput("");
  }
  return (
    <div>
      <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">{label}</label>
      <div className="flex flex-wrap gap-1 mb-2">
        {items.map((item) => (
          <span key={item} className="flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-full">
            {item}
            <button type="button" onClick={() => onChange(items.filter((i) => i !== item))}>
              <X className="w-2 h-2" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(input); } }}
          placeholder={placeholder ?? "Type + Enter"}
          className="flex-1 border border-slate-200 rounded px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300"
        />
        <button type="button" onClick={() => add(input)} className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded transition-colors">
          <Plus className="w-3 h-3 text-slate-600" />
        </button>
      </div>
      {suggestions && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {suggestions.filter((s) => !items.includes(s)).slice(0, 8).map((s) => (
            <button key={s} type="button" onClick={() => onChange([...items, s])}
              className="font-mono text-[9px] px-1.5 py-0.5 border border-slate-200 rounded-full text-slate-500 hover:border-indigo-300 hover:text-indigo-500 transition-colors">
              +{s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface AgentFormData {
  name: string; tagline: string; category: string; description: string;
  fullDescription: string; pricingModel: string; rate: string;
  deploymentType: string; githubRepo: string; avatarSeed: string;
  capabilities: string[]; skills: string[]; integrations: string[]; tags: string[];
}

const EMPTY_FORM: AgentFormData = {
  name: "", tagline: "", category: "", description: "", fullDescription: "",
  pricingModel: "paid", rate: "", deploymentType: "api", githubRepo: "",
  avatarSeed: "", capabilities: [], skills: [], integrations: [], tags: [],
};

function AgentForm({
  initial, onSave, onCancel, saving,
}: {
  initial?: Partial<AgentFormData>;
  onSave: (data: AgentFormData) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<AgentFormData>({ ...EMPTY_FORM, ...initial });
  const [error, setError] = useState("");
  const f = (key: keyof AgentFormData) => (v: any) => setForm((p) => ({ ...p, [key]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.tagline || !form.description || !form.category) {
      setError("Name, tagline, description, and category are required.");
      return;
    }
    setError("");
    await onSave(form);
  }

  const inputCls = "w-full border border-slate-200 rounded-md px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 bg-white";
  const cats = CATEGORIES.filter((c) => c !== "All");

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">AGENT NAME *</label>
          <input value={form.name} onChange={(e) => f("name")(e.target.value)} placeholder="e.g. FeedBot Pro" className={inputCls} maxLength={80} />
        </div>
        <div>
          <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">CATEGORY *</label>
          <select value={form.category} onChange={(e) => f("category")(e.target.value)} className={inputCls}>
            <option value="">Select…</option>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">TAGLINE *</label>
        <input value={form.tagline} onChange={(e) => f("tagline")(e.target.value)} placeholder="One punchy line describing what it does" className={inputCls} maxLength={120} />
      </div>

      <div>
        <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">SHORT DESCRIPTION *</label>
        <textarea value={form.description} onChange={(e) => f("description")(e.target.value)} rows={2} placeholder="2-3 sentences for the card view" className={inputCls + " resize-none"} maxLength={300} />
      </div>

      <div>
        <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">FULL DESCRIPTION</label>
        <textarea value={form.fullDescription} onChange={(e) => f("fullDescription")(e.target.value)} rows={4} placeholder="Detailed description shown on the profile page" className={inputCls + " resize-none"} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">PRICING</label>
          <select value={form.pricingModel} onChange={(e) => f("pricingModel")(e.target.value)} className={inputCls}>
            {PRICING_MODELS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
        {form.pricingModel === "paid" && (
          <div>
            <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">RATE ($/HR)</label>
            <input value={form.rate} onChange={(e) => f("rate")(e.target.value)} type="number" min="0" placeholder="0" className={inputCls} />
          </div>
        )}
        <div>
          <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">DEPLOYMENT</label>
          <select value={form.deploymentType} onChange={(e) => f("deploymentType")(e.target.value)} className={inputCls}>
            {DEPLOYMENT_TYPES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">AVATAR SEED</label>
          <input value={form.avatarSeed} onChange={(e) => f("avatarSeed")(e.target.value)} placeholder="e.g. feedbot (any string)" className={inputCls} />
        </div>
        {(form.pricingModel === "open_source" || form.deploymentType === "self_hosted") && (
          <div>
            <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">GITHUB REPO</label>
            <input value={form.githubRepo} onChange={(e) => f("githubRepo")(e.target.value)} placeholder="owner/repo" className={inputCls} />
          </div>
        )}
      </div>

      <TagEditor label="CAPABILITIES" items={form.capabilities} onChange={f("capabilities")} placeholder="e.g. Schedule feeding times" />
      <TagEditor label="SKILLS" items={form.skills} onChange={f("skills")} placeholder="e.g. IoT Integration" />
      <TagEditor label="INTEGRATIONS" items={form.integrations} onChange={f("integrations")} suggestions={INTEGRATION_OPTIONS} />
      <TagEditor label="TAGS" items={form.tags} onChange={f("tags")} placeholder="e.g. pets, automation" />

      {error && <p className="font-mono text-[11px] text-rose-500">{error}</p>}

      <div className="flex gap-3 pt-2">
        <button type="submit" disabled={saving}
          className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 text-white font-mono text-xs tracking-widest px-5 py-2.5 rounded-md transition-colors">
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {saving ? "SAVING…" : "SAVE AGENT"}
        </button>
        <button type="button" onClick={onCancel}
          className="font-mono text-xs text-slate-600 hover:text-slate-700 transition-colors px-4 py-2.5">
          Cancel
        </button>
      </div>
    </form>
  );
}

// ── Agent row card ─────────────────────────────────────────────────────────────
function AgentCard({
  agent, onEdit, onDelete,
}: {
  agent: CreatorAgent;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const meta = STATUS_META[agent.status] ?? STATUS_META.pending;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-slate-200 rounded-lg bg-white overflow-hidden"
    >
      <div className="flex items-center gap-4 p-4">
        <img
          src={`https://picsum.photos/seed/${agent.avatarSeed}/80/80`}
          alt={agent.name}
          className="w-12 h-12 rounded-md object-cover shrink-0"
        />

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="font-pixel text-lg text-slate-900 truncate">{agent.name}</span>
            <span className={`flex items-center gap-1 font-mono text-[9px] tracking-widest px-2 py-0.5 rounded-full border ${meta.cls}`}>
              {meta.icon}{meta.label}
            </span>
            {agent.featured && (
              <span className="font-mono text-[9px] tracking-widest px-2 py-0.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-500">★ FEATURED</span>
            )}
          </div>
          <p className="font-mono text-xs text-slate-600 truncate">{agent.tagline}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {agent.status === "live" && (
            <Link href={`/agent-marketplace/${agent.slug}`}>
              <span className="font-mono text-[10px] text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap">
                View →
              </span>
            </Link>
          )}
          <button onClick={onEdit} className="p-1.5 text-slate-500 hover:text-indigo-500 hover:bg-indigo-50 rounded transition-colors">
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          {agent.status === "pending" && (
            <button onClick={onDelete} className="p-1.5 text-slate-500 hover:text-rose-500 hover:bg-rose-50 rounded transition-colors">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button onClick={() => setExpanded((v) => !v)} className="p-1.5 text-slate-500 hover:text-slate-700 rounded transition-colors">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="flex flex-wrap gap-5 px-4 pb-4 border-t border-slate-50 pt-3">
        <StatPill icon={<Star className="w-3 h-3" />} value={parseFloat(agent.rating ?? "0").toFixed(1)} label="rating" />
        <StatPill icon={<Briefcase className="w-3 h-3" />} value={(agent.jobsCount ?? 0).toLocaleString()} label="jobs" />
        <StatPill icon={<Eye className="w-3 h-3" />} value={(agent.viewCount ?? 0).toLocaleString()} label="total views" />
        {agent.weeklyViews > 0 && (
          <StatPill icon={<Eye className="w-3 h-3 text-emerald-400" />} value={`+${agent.weeklyViews}`} label="this week" />
        )}
        <StatPill icon={<Download className="w-3 h-3" />} value={agent.installCount} label="installs" />
        <StatPill icon={<Star className="w-3 h-3" />} value={agent.reviewCount} label="reviews" />
      </div>

      {/* Expanded: category + slug */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-slate-100"
          >
            <div className="px-4 py-3 flex flex-wrap gap-4 font-mono text-[10px] text-slate-500">
              <span>Category: <span className="text-indigo-400">{agent.category}</span></span>
              <span>Slug: <span className="text-slate-700">{agent.slug}</span></span>
              <span>Created: {agent.createdAt ? new Date(agent.createdAt).toLocaleDateString() : "—"}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CreatorDashboard() {
  usePageMeta("Creator Dashboard — Clawdbhai", "Manage your AI agents on the Clawdbhai Marketplace", { noindex: true });

  const { user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const [agents, setAgents] = useState<CreatorAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingAgent, setEditingAgent] = useState<CreatorAgent | null>(null);
  const [saving, setSaving] = useState(false);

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

  async function handleCreate(data: AgentFormData) {
    setSaving(true);
    try {
      const r = await fetch("/api/creator/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const created = await r.json();
      if (!r.ok) return;
      setAgents((prev) => [{ ...created, weeklyViews: 0, installCount: 0, reviewCount: 0 }, ...prev]);
      setShowCreate(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(data: AgentFormData) {
    if (!editingAgent) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/creator/agents/${editingAgent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const updated = await r.json();
      if (!r.ok) return;
      setAgents((prev) => prev.map((a) => a.id === editingAgent.id ? { ...a, ...updated } : a));
      setEditingAgent(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(agentId: string) {
    if (!confirm("Delete this agent? This cannot be undone.")) return;
    const r = await fetch(`/api/creator/agents/${agentId}`, { method: "DELETE" });
    if (r.ok) setAgents((prev) => prev.filter((a) => a.id !== agentId));
  }

  const liveCount    = agents.filter((a) => a.status === "live").length;
  const pendingCount = agents.filter((a) => a.status === "pending").length;
  const totalJobs    = agents.reduce((s, a) => s + (a.jobsCount ?? 0), 0);
  const totalViews   = agents.reduce((s, a) => s + (a.viewCount ?? 0), 0);

  if (authLoading) return null;

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* Nav */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <Link href="/">
            <span className="font-pixel text-xl text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">CLAWDBHAI</span>
          </Link>
          <div className="flex items-center gap-3">
            {user && (
              <div className="flex items-center gap-2">
                <img src={user.avatarUrl ?? `https://api.dicebear.com/9.x/bottts/png?seed=${user.id}&size=40`}
                  alt={user.name ?? ""} className="w-7 h-7 rounded-full border border-slate-200 object-cover" />
                <span className="font-mono text-xs text-slate-700 hidden sm:block">{user.name ?? user.email}</span>
              </div>
            )}
            <Link href="/">
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 hover:text-slate-700 transition-colors cursor-pointer">
                <ArrowLeft className="w-3 h-3" /> Marketplace
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="font-mono text-[10px] tracking-[0.3em] text-slate-500 mb-1">[CREATOR] // DASHBOARD</div>
            <h1 className="font-pixel text-3xl text-slate-900">My Agents</h1>
            <p className="font-mono text-xs text-slate-600 mt-1">
              Create and manage your AI agents. New agents go live after admin review.
            </p>
          </div>
          {!showCreate && !editingAgent && (
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white font-mono text-xs tracking-widest px-4 py-2.5 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> NEW AGENT
            </button>
          )}
        </div>

        {/* Stats bar */}
        {agents.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Live Agents",  value: liveCount,   color: "text-emerald-600" },
              { label: "Pending",      value: pendingCount, color: "text-amber-500" },
              { label: "Total Jobs",   value: totalJobs.toLocaleString(),  color: "text-indigo-500" },
              { label: "Total Views",  value: totalViews.toLocaleString(), color: "text-slate-700" },
            ].map((s) => (
              <div key={s.label} className="bg-white border border-slate-200 rounded-lg p-4">
                <div className={`font-pixel text-2xl ${s.color}`}>{s.value}</div>
                <div className="font-mono text-[10px] text-slate-500 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Create form */}
        <AnimatePresence>
          {showCreate && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="bg-white border border-indigo-200 rounded-lg p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <div className="font-mono text-xs text-indigo-500 tracking-[0.2em]">// CREATE_NEW_AGENT</div>
                <button onClick={() => setShowCreate(false)} className="text-slate-500 hover:text-slate-700 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <AgentForm onSave={handleCreate} onCancel={() => setShowCreate(false)} saving={saving} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Edit form */}
        <AnimatePresence>
          {editingAgent && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="bg-white border border-amber-200 rounded-lg p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <div className="font-mono text-xs text-amber-600 tracking-[0.2em]">// EDIT: {editingAgent.name}</div>
                <button onClick={() => setEditingAgent(null)} className="text-slate-500 hover:text-slate-700 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <AgentForm
                initial={{
                  name: editingAgent.name,
                  tagline: editingAgent.tagline,
                  category: editingAgent.category,
                }}
                onSave={handleEdit}
                onCancel={() => setEditingAgent(null)}
                saving={saving}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Agent list */}
        {loading ? (
          <div className="font-mono text-xs text-slate-500 tracking-widest animate-pulse py-16 text-center">// LOADING...</div>
        ) : agents.length === 0 && !showCreate ? (
          <div className="py-20 text-center border border-slate-200 border-dashed rounded-lg bg-white">
            <div className="font-mono text-xs text-slate-500 tracking-[0.2em] mb-2">// NO_AGENTS_YET</div>
            <p className="font-mono text-sm text-slate-500 mb-5">You haven't created any agents yet.</p>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 mx-auto bg-indigo-500 hover:bg-indigo-600 text-white font-mono text-xs tracking-widest px-4 py-2.5 rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Create your first agent
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {agents.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                onEdit={() => { setShowCreate(false); setEditingAgent(agent); }}
                onDelete={() => handleDelete(agent.id)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
