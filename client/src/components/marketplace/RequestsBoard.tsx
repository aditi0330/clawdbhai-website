import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { ChevronUp, Plus, X, Loader2, CheckCircle2, Clock, Wrench } from "lucide-react";
import { CATEGORIES } from "@/data/agents";

interface AgentRequest {
  id: string;
  title: string;
  description: string;
  category: string;
  upvotes: number;
  status: string;
  builtSlug: string | null;
  createdAt: string | null;
}

function getSessionId(): string {
  const key = "clawdbhai_marketplace_session";
  let id = localStorage.getItem(key);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(key, id); }
  return id;
}

function StatusBadge({ status, builtSlug }: { status: string; builtSlug: string | null }) {
  if (status === "built") {
    return (
      <span className="flex items-center gap-1 font-mono text-[9px] tracking-widest px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600">
        <CheckCircle2 className="w-2.5 h-2.5" />
        BUILT
      </span>
    );
  }
  if (status === "in_review") {
    return (
      <span className="flex items-center gap-1 font-mono text-[9px] tracking-widest px-2 py-0.5 rounded-full border border-amber-200 bg-amber-50 text-amber-600">
        <Wrench className="w-2.5 h-2.5" />
        IN REVIEW
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 font-mono text-[9px] tracking-widest px-2 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-slate-600">
      <Clock className="w-2.5 h-2.5" />
      OPEN
    </span>
  );
}

function UpvoteButton({
  requestId, initialCount, sessionId,
}: { requestId: string; initialCount: number; sessionId: string }) {
  const [count, setCount] = useState(initialCount);
  const [voted, setVoted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/agent-requests/${requestId}/voted?sessionId=${encodeURIComponent(sessionId)}`)
      .then((r) => r.json())
      .then((d) => setVoted(d.voted))
      .catch(() => {});
  }, [requestId, sessionId]);

  async function toggle() {
    if (loading) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/agent-requests/${requestId}/upvote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const d = await r.json();
      if (r.ok) { setCount(d.upvotes); setVoted(d.voted); }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={(e) => { e.stopPropagation(); toggle(); }}
      disabled={loading}
      className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-lg border transition-all min-w-[52px] ${
        voted
          ? "bg-indigo-500 border-indigo-500 text-white"
          : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-500"
      }`}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <ChevronUp className={`w-3.5 h-3.5 ${voted ? "text-white" : ""}`} />
      )}
      <span className="font-pixel text-sm leading-none">{count}</span>
    </button>
  );
}

function RequestCard({ request, sessionId }: { request: AgentRequest; sessionId: string }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="flex items-start gap-4 border border-slate-200 rounded-md bg-white p-4 hover:border-slate-300 transition-colors"
    >
      <UpvoteButton requestId={request.id} initialCount={request.upvotes} sessionId={sessionId} />

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <h3 className="font-pixel text-lg text-slate-900 leading-tight">{request.title}</h3>
          <StatusBadge status={request.status} builtSlug={request.builtSlug} />
        </div>

        <p className="font-mono text-xs text-slate-600 leading-relaxed mb-2">
          {request.description}
        </p>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-indigo-400 tracking-[0.1em]">
            {request.category}
          </span>
          {request.status === "built" && request.builtSlug && (
            <Link href={`/agent-marketplace/${request.builtSlug}`}>
              <span className="font-mono text-[10px] text-emerald-600 hover:text-emerald-700 transition-colors cursor-pointer">
                → View Agent
              </span>
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface SubmitFormProps {
  onClose: () => void;
  onSubmitted: (r: AgentRequest) => void;
}

function SubmitForm({ onClose, onSubmitted }: SubmitFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const r = await fetch("/api/agent-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, category, submitterEmail: email }),
      });
      const d = await r.json();
      if (!r.ok) { setError(d.error ?? "Failed to submit"); return; }
      onSubmitted(d);
    } finally {
      setSubmitting(false);
    }
  }

  const cats = CATEGORIES.filter((c) => c !== "All");

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="border border-indigo-200 rounded-lg bg-indigo-50/40 p-5 mb-6"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="font-mono text-xs text-indigo-500 tracking-[0.2em]">// REQUEST_AGENT</div>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-700 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">AGENT TITLE *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Tax Document Summariser"
            maxLength={100}
            className="w-full border border-slate-200 rounded-md px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 bg-white"
          />
        </div>

        <div>
          <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">WHAT SHOULD IT DO? *</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the task this agent should automate..."
            rows={3}
            maxLength={500}
            className="w-full border border-slate-200 rounded-md px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 bg-white resize-none"
          />
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">CATEGORY</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border border-slate-200 rounded-md px-3 py-2 font-mono text-xs text-slate-700 focus:outline-none focus:border-indigo-300 bg-white"
            >
              <option value="General">General</option>
              {cats.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="flex-1">
            <label className="font-mono text-[10px] text-slate-600 tracking-wider mb-1 block">EMAIL (OPTIONAL)</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="notify@me.com"
              className="w-full border border-slate-200 rounded-md px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 bg-white"
            />
          </div>
        </div>

        {error && (
          <div className="font-mono text-[10px] text-rose-500 tracking-wider">{error}</div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 text-white font-mono text-xs tracking-widest py-2.5 rounded-md transition-colors flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          SUBMIT REQUEST
        </button>
      </form>
    </motion.div>
  );
}

interface Props {
  onGoToMarketplace: () => void;
}

export function RequestsBoard({ onGoToMarketplace }: Props) {
  const [requests, setRequests] = useState<AgentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [filterCat, setFilterCat] = useState("All");
  const [filterStatus, setFilterStatus] = useState("all");
  const sessionId = getSessionId();

  useEffect(() => {
    fetch("/api/agent-requests")
      .then((r) => r.json())
      .then((data) => { setRequests(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  function handleSubmitted(req: AgentRequest) {
    setRequests((prev) => [req, ...prev]);
    setShowForm(false);
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 4000);
  }

  const cats = ["All", ...CATEGORIES.filter((c) => c !== "All")];
  const statuses = [
    { value: "all",       label: "All" },
    { value: "open",      label: "Open" },
    { value: "in_review", label: "In Review" },
    { value: "built",     label: "Built" },
  ];

  const filtered = requests.filter((r) => {
    const matchCat = filterCat === "All" || r.category === filterCat;
    const matchStatus = filterStatus === "all" || r.status === filterStatus;
    return matchCat && matchStatus;
  });

  return (
    <section className="py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <div className="font-mono text-xs text-slate-500 mb-6 tracking-[0.2em]">
          [05] // AGENT_REQUESTS
        </div>

        <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
          <div>
            <h2 className="font-pixel text-2xl text-slate-900 mb-1">Request an Agent</h2>
            <p className="font-mono text-xs text-slate-600">
              Vote on what we should build next. Highest voted gets prioritised.
            </p>
          </div>
          {!showForm && (
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              REQUEST AGENT
            </button>
          )}
        </div>

        {/* Success toast */}
        <AnimatePresence>
          {submitted && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center gap-2 border border-emerald-200 bg-emerald-50 rounded-md px-4 py-3 mb-4 font-mono text-xs text-emerald-700"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              Request submitted! We'll review it and upvotes will prioritise it.
            </motion.div>
          )}
        </AnimatePresence>

        {/* Submit form */}
        <AnimatePresence>
          {showForm && (
            <SubmitForm onClose={() => setShowForm(false)} onSubmitted={handleSubmitted} />
          )}
        </AnimatePresence>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 mb-5">
          <div className="flex gap-1 overflow-x-auto">
            {statuses.map((s) => (
              <button
                key={s.value}
                onClick={() => setFilterStatus(s.value)}
                className={`shrink-0 font-mono text-[10px] px-3 py-1.5 rounded-full border transition-colors ${
                  filterStatus === s.value
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "bg-white border-slate-200 text-slate-600 hover:border-slate-400"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="h-6 w-px bg-slate-200 self-center" />
          <div className="flex gap-1 overflow-x-auto">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setFilterCat(c)}
                className={`shrink-0 font-mono text-[10px] px-3 py-1.5 rounded-full border transition-colors ${
                  filterCat === c
                    ? "bg-indigo-500 border-indigo-500 text-white"
                    : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Requests list */}
        {loading ? (
          <div className="font-mono text-xs text-slate-500 tracking-widest animate-pulse py-12 text-center">
            // LOADING_REQUESTS...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center border border-slate-200 rounded-md bg-slate-50">
            <div className="font-mono text-xs text-slate-500 tracking-[0.2em] mb-2">// NO_REQUESTS</div>
            <p className="font-mono text-sm text-slate-500 mb-4">
              {requests.length === 0
                ? "Be the first to request an agent!"
                : "No requests match these filters."}
            </p>
            {requests.length === 0 && (
              <button
                onClick={() => setShowForm(true)}
                className="font-mono text-xs text-indigo-500 hover:text-indigo-700 transition-colors"
              >
                → Submit a request
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {filtered.map((req) => (
                <RequestCard key={req.id} request={req} sessionId={sessionId} />
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Back link */}
        <div className="mt-10">
          <button
            onClick={onGoToMarketplace}
            className="font-mono text-xs text-slate-500 hover:text-indigo-500 transition-colors"
          >
            ← Back to Marketplace
          </button>
        </div>
      </div>
    </section>
  );
}
