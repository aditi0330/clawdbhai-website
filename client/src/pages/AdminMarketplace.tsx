import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, RefreshCw, ExternalLink, ChevronDown, ChevronUp, Shield, Clock, Eye, Archive, Star, Trash2, MessageSquare, ChevronRight, Wrench, CheckCircle2 } from "lucide-react";
import { usePageMeta } from "@/hooks/usePageMeta";

interface AdminAgent {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  pricingModel: string;
  rate: number | null;
  status: string;
  featured: boolean | null;
  isNew: boolean | null;
  submitterEmail: string | null;
  githubRepo: string | null;
  avatarSeed: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface AdminReview {
  id: string;
  agentId: string;
  reviewer: string;
  rating: number;
  text: string | null;
  createdAt: string | null;
}

const ADMIN_SECRET_KEY = "clawdbhai-admin-secret";

const STATUS_COLORS: Record<string, string> = {
  pending: "text-amber-400 bg-amber-400/10 border-amber-400/30",
  live: "text-green-400 bg-green-400/10 border-green-400/30",
  rejected: "text-red-400 bg-red-400/10 border-red-400/30",
  archived: "text-slate-500 bg-slate-400/10 border-slate-400/30",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "PENDING",
  live: "LIVE",
  rejected: "REJECTED",
  archived: "ARCHIVED",
};

function timeAgo(iso: string | null) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function AgentRow({
  agent,
  secret,
  onStatusChange,
  onFlagChange,
}: {
  agent: AdminAgent;
  secret: string;
  onStatusChange: (id: string, status: string) => void;
  onFlagChange: (id: string, patch: { featured?: boolean; isNew?: boolean }) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [flagLoading, setFlagLoading] = useState(false);
  const [reviews, setReviews] = useState<AdminReview[] | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  async function patch(status: string) {
    setLoading(true);
    await onStatusChange(agent.id, status);
    setLoading(false);
  }

  async function toggleFlag(key: "featured" | "isNew") {
    setFlagLoading(true);
    const newVal = !agent[key];
    await onFlagChange(agent.id, { [key]: newVal });
    setFlagLoading(false);
  }

  async function loadReviews() {
    if (reviews !== null) return; // already loaded
    setReviewsLoading(true);
    try {
      const r = await fetch("/api/admin/reviews", { headers: { "x-admin-secret": secret } });
      const all: AdminReview[] = await r.json();
      setReviews(all.filter((rv) => rv.agentId === agent.id));
    } finally {
      setReviewsLoading(false);
    }
  }

  async function deleteReview(reviewId: string) {
    await fetch(`/api/admin/reviews/${reviewId}`, {
      method: "DELETE",
      headers: { "x-admin-secret": secret },
    });
    setReviews((prev) => prev?.filter((rv) => rv.id !== reviewId) ?? prev);
  }

  function handleExpand() {
    const next = !expanded;
    setExpanded(next);
    if (next) loadReviews();
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      className="border border-white/10 bg-white/[0.03] rounded-lg overflow-hidden"
    >
      {/* Row header */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/[0.03] transition-colors"
        onClick={handleExpand}
      >
        {/* Avatar */}
        <img
          src={`https://api.dicebear.com/9.x/bottts/svg?seed=${agent.avatarSeed ?? agent.slug}&backgroundColor=1e1e2e`}
          alt=""
          className="w-9 h-9 rounded-lg border border-white/10 flex-shrink-0"
        />

        {/* Name + tagline */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm text-white font-semibold truncate">{agent.name}</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${STATUS_COLORS[agent.status] ?? STATUS_COLORS.pending}`}
            >
              {STATUS_LABEL[agent.status] ?? agent.status.toUpperCase()}
            </span>
          </div>
          <p className="text-xs text-white/40 font-mono truncate">{agent.tagline}</p>
        </div>

        {/* Meta */}
        <div className="hidden sm:flex items-center gap-4 text-[11px] font-mono text-white/30 flex-shrink-0">
          <span className="bg-white/5 px-2 py-0.5 rounded">{agent.category}</span>
          <span className="flex items-center gap-1">
            <Clock size={11} /> {timeAgo(agent.createdAt)}
          </span>
        </div>

        {/* Expand chevron */}
        <div className="text-white/30 flex-shrink-0">
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </div>

      {/* Expanded detail */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t border-white/10 pt-3">
              {/* Description */}
              <p className="text-sm text-white/60 font-mono leading-relaxed">{agent.description}</p>

              {/* Meta row */}
              <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-2 py-0.5 rounded">
                  {agent.pricingModel}
                  {agent.rate ? ` · $${agent.rate}/h` : ""}
                </span>
                {agent.githubRepo && (
                  <a
                    href={agent.githubRepo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 bg-white/5 text-white/50 hover:text-white/80 px-2 py-0.5 rounded transition-colors"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ExternalLink size={10} /> {agent.githubRepo.replace("https://github.com/", "")}
                  </a>
                )}
                <span className="text-white/20 px-2 py-0.5 rounded bg-white/5">
                  slug: {agent.slug}
                </span>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                {agent.status !== "live" && (
                  <button
                    onClick={() => patch("live")}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-green-500/15 text-green-400 border border-green-500/30 hover:bg-green-500/25 transition-colors text-xs font-mono font-semibold disabled:opacity-50"
                  >
                    <Check size={12} /> APPROVE
                  </button>
                )}
                {agent.status !== "rejected" && (
                  <button
                    onClick={() => patch("rejected")}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 transition-colors text-xs font-mono font-semibold disabled:opacity-50"
                  >
                    <X size={12} /> REJECT
                  </button>
                )}
                {agent.status !== "pending" && (
                  <button
                    onClick={() => patch("pending")}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors text-xs font-mono font-semibold disabled:opacity-50"
                  >
                    <RefreshCw size={12} /> SET PENDING
                  </button>
                )}
                {agent.status !== "archived" && (
                  <button
                    onClick={() => patch("archived")}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-500/15 text-slate-500 border border-slate-500/30 hover:bg-slate-500/25 transition-colors text-xs font-mono font-semibold disabled:opacity-50"
                  >
                    <Archive size={12} /> ARCHIVE
                  </button>
                )}
              </div>

              {/* Flag toggles + submitter email */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/5">
                <button
                  onClick={() => toggleFlag("featured")}
                  disabled={flagLoading}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono border transition-colors disabled:opacity-50 ${
                    agent.featured
                      ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
                      : "bg-white/5 text-white/30 border-white/10 hover:border-white/20"
                  }`}
                >
                  ★ {agent.featured ? "FEATURED" : "Set Featured"}
                </button>
                <button
                  onClick={() => toggleFlag("isNew")}
                  disabled={flagLoading}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono border transition-colors disabled:opacity-50 ${
                    agent.isNew
                      ? "bg-green-500/20 text-green-300 border-green-500/40"
                      : "bg-white/5 text-white/30 border-white/10 hover:border-white/20"
                  }`}
                >
                  ✦ {agent.isNew ? "NEW BADGE ON" : "Set New"}
                </button>
                {agent.submitterEmail && (
                  <span className="font-mono text-[10px] text-white/30 ml-auto">
                    ✉ {agent.submitterEmail}
                  </span>
                )}
              </div>

              {/* Reviews section */}
              <div className="pt-3 border-t border-white/5">
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquare size={11} className="text-white/30" />
                  <span className="font-mono text-[10px] text-white/30 tracking-[0.15em]">REVIEWS</span>
                  {reviews !== null && (
                    <span className="font-mono text-[10px] text-white/20">({reviews.length})</span>
                  )}
                </div>
                {reviewsLoading && (
                  <p className="font-mono text-[10px] text-white/20 animate-pulse">Loading...</p>
                )}
                {reviews !== null && reviews.length === 0 && (
                  <p className="font-mono text-[10px] text-white/20">No reviews yet.</p>
                )}
                {reviews !== null && reviews.length > 0 && (
                  <div className="space-y-2">
                    {reviews.map((rv) => (
                      <div key={rv.id} className="flex items-start gap-3 bg-white/[0.02] border border-white/5 rounded px-3 py-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <div className="flex gap-0.5">
                              {Array.from({ length: 5 }).map((_, j) => (
                                <Star key={j} size={9} className={j < rv.rating ? "text-indigo-400 fill-indigo-400" : "text-white/10"} />
                              ))}
                            </div>
                            <span className="font-mono text-[10px] text-white/50 font-medium">{rv.reviewer}</span>
                            <span className="font-mono text-[9px] text-white/20">
                              {rv.createdAt ? new Date(rv.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : ""}
                            </span>
                          </div>
                          <p className="font-mono text-[10px] text-white/40 leading-relaxed line-clamp-2">{rv.text}</p>
                        </div>
                        <button
                          onClick={() => deleteReview(rv.id)}
                          className="flex-shrink-0 p-1 rounded text-white/20 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                          title="Delete review"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

interface AdminRequest {
  id: string;
  title: string;
  description: string;
  category: string;
  upvotes: number;
  status: string;
  builtSlug: string | null;
  submitterEmail: string | null;
  createdAt: string | null;
}

function RequestRow({
  req, secret, onUpdate, onDelete,
}: {
  req: AdminRequest;
  secret: string;
  onUpdate: (id: string, patch: Partial<AdminRequest>) => void;
  onDelete: (id: string) => void;
}) {
  const [builtSlug, setBuiltSlug] = useState(req.builtSlug ?? "");
  const [patching, setPatching] = useState(false);

  async function setStatus(status: string) {
    setPatching(true);
    const r = await fetch(`/api/agent-requests/${req.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-secret": secret },
      body: JSON.stringify({ status, builtSlug: builtSlug || null }),
    });
    if (r.ok) { const d = await r.json(); onUpdate(req.id, d); }
    setPatching(false);
  }

  async function del() {
    if (!confirm("Delete this request?")) return;
    const r = await fetch(`/api/agent-requests/${req.id}`, {
      method: "DELETE",
      headers: { "x-admin-secret": secret },
    });
    if (r.ok) onDelete(req.id);
  }

  return (
    <div className="border border-white/10 bg-white/[0.02] rounded-xl p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="font-mono text-sm text-white font-semibold">{req.title}</span>
            <span className={`font-mono text-[9px] tracking-widest px-2 py-0.5 rounded-full border ${
              req.status === "built" ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
              : req.status === "in_review" ? "border-amber-500/40 text-amber-400 bg-amber-500/10"
              : "border-white/10 text-white/30 bg-white/5"
            }`}>{req.status.toUpperCase()}</span>
            <span className="font-mono text-[10px] text-indigo-400">{req.category}</span>
          </div>
          <p className="font-mono text-xs text-white/40 leading-relaxed mb-1">{req.description}</p>
          <div className="flex items-center gap-3 text-[10px] font-mono text-white/25">
            <span>▲ {req.upvotes} votes</span>
            {req.submitterEmail && <span>✉ {req.submitterEmail}</span>}
            <span>{timeAgo(req.createdAt)}</span>
          </div>
        </div>
        <button onClick={del} className="text-white/20 hover:text-red-400 transition-colors p-1">
          <Trash2 size={12} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
        {req.status !== "in_review" && (
          <button
            onClick={() => setStatus("in_review")}
            disabled={patching}
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors text-xs font-mono disabled:opacity-50"
          >
            <Wrench size={11} /> IN REVIEW
          </button>
        )}
        {req.status !== "open" && (
          <button
            onClick={() => setStatus("open")}
            disabled={patching}
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-white/5 text-white/40 border border-white/10 hover:border-white/20 transition-colors text-xs font-mono disabled:opacity-50"
          >
            <Clock size={11} /> SET OPEN
          </button>
        )}
        <div className="flex items-center gap-1 flex-1">
          <input
            value={builtSlug}
            onChange={(e) => setBuiltSlug(e.target.value)}
            placeholder="agent-slug (optional)"
            className="bg-white/5 border border-white/10 rounded px-2 py-1 font-mono text-[11px] text-white/60 placeholder:text-white/20 focus:outline-none focus:border-indigo-500/40 w-44"
          />
          <button
            onClick={() => setStatus("built")}
            disabled={patching}
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors text-xs font-mono disabled:opacity-50"
          >
            <CheckCircle2 size={11} /> MARK BUILT
          </button>
        </div>
      </div>
    </div>
  );
}

type FilterStatus = "all" | "pending" | "live" | "rejected" | "archived";

export default function AdminMarketplace() {
  usePageMeta("Admin | Clawdbhai Marketplace", undefined, { noindex: true });
  const [secret, setSecret] = useState(() => sessionStorage.getItem(ADMIN_SECRET_KEY) ?? "");
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState("");
  const [agents, setAgents] = useState<AdminAgent[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<FilterStatus>("pending");
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  const fetchRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const r = await fetch("/api/agent-requests");
      const data = await r.json();
      setRequests(Array.isArray(data) ? data : []);
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  const fetchAgents = useCallback(async (s: string) => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/agents", {
        headers: { "x-admin-secret": s },
      });
      if (r.status === 403) {
        setAuthError("Invalid admin secret.");
        setAuthed(false);
        return;
      }
      const data = await r.json();
      setAgents(Array.isArray(data) ? data : []);
      setAuthed(true);
      sessionStorage.setItem(ADMIN_SECRET_KEY, s);
      fetchRequests();
    } finally {
      setLoading(false);
    }
  }, [fetchRequests]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    await fetchAgents(secret.trim());
  }

  async function handleStatusChange(id: string, status: string) {
    const r = await fetch(`/api/admin/agents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-secret": secret },
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    }
  }

  async function handleFlagChange(id: string, flags: { featured?: boolean; isNew?: boolean }) {
    const r = await fetch(`/api/admin/agents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-secret": secret },
      body: JSON.stringify(flags),
    });
    if (r.ok) {
      setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, ...flags } : a)));
    }
  }

  const counts: Record<string, number> = { all: agents.length };
  agents.forEach((a) => {
    counts[a.status] = (counts[a.status] ?? 0) + 1;
  });

  const filtered = filter === "all" ? agents : agents.filter((a) => a.status === filter);

  const FILTERS: { key: FilterStatus; label: string }[] = [
    { key: "all", label: "ALL" },
    { key: "pending", label: "PENDING" },
    { key: "live", label: "LIVE" },
    { key: "rejected", label: "REJECTED" },
    { key: "archived", label: "ARCHIVED" },
  ];

  if (!authed) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm"
        >
          <div className="border border-white/10 bg-white/[0.03] rounded-2xl p-8 space-y-6">
            <div className="text-center space-y-1">
              <div className="flex justify-center mb-3">
                <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                  <Shield size={24} className="text-indigo-400" />
                </div>
              </div>
              <h1 className="font-mono text-lg text-white font-semibold">Admin Access</h1>
              <p className="text-sm text-white/40 font-mono">Marketplace review queue</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <input
                  type="password"
                  placeholder="Admin secret"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  autoFocus
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-sm font-mono text-white placeholder-white/20 focus:outline-none focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/40"
                />
                {authError && (
                  <p className="mt-1.5 text-xs text-red-400 font-mono">{authError}</p>
                )}
              </div>
              <button
                type="submit"
                disabled={loading || !secret.trim()}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {loading ? "Checking..." : "ENTER"}
              </button>
            </form>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      {/* Header */}
      <div className="border-b border-white/10 bg-white/[0.02] sticky top-0 z-30 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield size={16} className="text-indigo-400" />
            <span className="font-mono text-sm text-white font-semibold">
              Marketplace Admin
            </span>
            <span className="text-white/20 font-mono text-xs">// review queue</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchAgents(secret)}
              disabled={loading}
              className="flex items-center gap-1.5 text-xs font-mono text-white/40 hover:text-white/70 transition-colors"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            <a
              href="/"
              className="flex items-center gap-1.5 text-xs font-mono text-white/40 hover:text-white/70 transition-colors"
            >
              <Eye size={12} /> View marketplace
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(["pending", "live", "rejected", "archived"] as const).map((s) => (
            <div
              key={s}
              className={`border rounded-xl p-4 cursor-pointer transition-all ${
                filter === s
                  ? "border-indigo-500/40 bg-indigo-500/10"
                  : "border-white/10 bg-white/[0.02] hover:border-white/20"
              }`}
              onClick={() => setFilter(s)}
            >
              <div className={`text-2xl font-mono font-bold ${STATUS_COLORS[s]?.split(" ")[0] ?? "text-white"}`}>
                {counts[s] ?? 0}
              </div>
              <div className="text-xs font-mono text-white/40 mt-0.5">{s.toUpperCase()}</div>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 flex-wrap">
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors ${
                filter === key
                  ? "bg-indigo-600 text-white"
                  : "bg-white/5 text-white/40 hover:text-white/60 hover:bg-white/10"
              }`}
            >
              {label}
              {counts[key] !== undefined && (
                <span className="ml-1.5 opacity-60">{counts[key]}</span>
              )}
            </button>
          ))}
        </div>

        {/* Agent list */}
        {loading && agents.length === 0 ? (
          <div className="text-center py-20 font-mono text-white/30 text-sm">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 font-mono text-white/30 text-sm">
            No agents with status: {filter}
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            <div className="space-y-2">
              {filtered.map((agent) => (
                <AgentRow
                  key={agent.id}
                  agent={agent}
                  secret={secret}
                  onStatusChange={handleStatusChange}
                  onFlagChange={handleFlagChange}
                />
              ))}
            </div>
          </AnimatePresence>
        )}

        {/* ── Agent Requests ── */}
        <div className="pt-6 border-t border-white/10">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-mono text-sm text-white font-semibold">Agent Requests</h2>
              <p className="font-mono text-[10px] text-white/30 mt-0.5">Community-requested agents, sorted by upvotes</p>
            </div>
            <button
              onClick={fetchRequests}
              disabled={requestsLoading}
              className="flex items-center gap-1.5 text-xs font-mono text-white/40 hover:text-white/70 transition-colors"
            >
              <RefreshCw size={12} className={requestsLoading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {requestsLoading && requests.length === 0 ? (
            <div className="font-mono text-xs text-white/30 animate-pulse py-8 text-center">Loading...</div>
          ) : requests.length === 0 ? (
            <div className="font-mono text-xs text-white/30 py-8 text-center">No requests yet.</div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <RequestRow
                  key={req.id}
                  req={req}
                  secret={secret}
                  onUpdate={(id, patch) =>
                    setRequests((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r))
                  }
                  onDelete={(id) => setRequests((prev) => prev.filter((r) => r.id !== id))}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
