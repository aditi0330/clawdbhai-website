import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Box, Cpu, Clock, Wrench, Zap, Play, Square,
  Loader2, RefreshCw, AlertCircle, Package, Layers, Upload,
  MessageSquare, Send, Bot, FileText, ChevronDown, ChevronUp, RotateCcw,
  Search, Terminal, Globe, Brain, ExternalLink, Trash2, BarChart3,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { TopNav } from "@/components/TopNav";

// ── Types ──────────────────────────────────────────────────────────────────────

type WsStatus = "stopped" | "starting" | "running" | "hibernated" | "failed";

interface WorkspaceInfo {
  status: WsStatus;
  provisionedAt: string | null;
  lastActiveAt: string | null;
  createdAt: string;
}

// ── Status pill ────────────────────────────────────────────────────────────────

function StatusPill({ status }: { status: WsStatus }) {
  const map: Record<WsStatus, { label: string; color: string; dot: string }> = {
    running:    { label: "Running",    color: "text-emerald-600 bg-emerald-50 border-emerald-200", dot: "bg-emerald-500" },
    starting:   { label: "Starting",   color: "text-amber-600 bg-amber-50 border-amber-200",       dot: "bg-amber-400" },
    hibernated: { label: "Hibernated", color: "text-slate-500 bg-slate-50 border-slate-200",       dot: "bg-slate-400" },
    stopped:    { label: "Stopped",    color: "text-slate-500 bg-slate-50 border-slate-200",       dot: "bg-slate-400" },
    failed:     { label: "Failed",     color: "text-rose-600 bg-rose-50 border-rose-200",          dot: "bg-rose-500" },
  };
  const { label, color, dot } = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded-full border ${color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot} ${status === "starting" ? "animate-pulse" : ""}`} />
      {label}
    </span>
  );
}

// ── Tab definitions ────────────────────────────────────────────────────────────

type Tab = "chat" | "agents" | "crons" | "skills" | "tools" | "usage";

const TABS: { id: Tab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: "chat",   label: "Chat",       icon: MessageSquare },
  { id: "agents", label: "Agents",     icon: Cpu    },
  { id: "crons",  label: "Crons",      icon: Clock  },
  { id: "skills", label: "Skills",     icon: Zap    },
  { id: "tools",  label: "Tools & MCP", icon: Wrench },
  { id: "usage",  label: "Usage",      icon: BarChart3 },
];

// ── Empty state ────────────────────────────────────────────────────────────────

function EmptyState({ icon: Icon, label }: { icon: React.FC<{ className?: string }>; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <Icon className="w-8 h-8 text-slate-300" />
      <p className="font-mono text-xs text-slate-400">No {label} configured yet</p>
      <p className="font-mono text-[10px] text-slate-300">Start your workspace and interact with Clawdbhai to create some</p>
    </div>
  );
}

// ── Badge ──────────────────────────────────────────────────────────────────────

function Badge({ label, variant = "default" }: { label: string; variant?: "default" | "indigo" | "emerald" | "slate" }) {
  const colors = {
    default: "bg-slate-100 text-slate-500",
    indigo:  "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    slate:   "bg-slate-100 text-slate-400",
  };
  return (
    <span className={`font-mono text-[10px] px-2 py-0.5 rounded-full ${colors[variant]}`}>{label}</span>
  );
}

// ── Workspace file viewer ──────────────────────────────────────────────────────

const PINNED_FILES = ["IDENTITY.md", "SOUL.md", "USER.md", "AGENTS.md", "TOOLS.md"];

function WorkspaceFileViewer({ workspaceDir }: { workspaceDir?: string }) {
  const [files, setFiles] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [content, setContent] = useState<string>("");
  const [draft, setDraft] = useState<string>("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [filesLoading, setFilesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    setFilesLoading(true);
    const qs = workspaceDir ? `?workspaceDir=${encodeURIComponent(workspaceDir)}` : "";
    fetch(`/api/workspace/files${qs}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const list: string[] = d.files ?? [];
        const pinned = PINNED_FILES.filter((f) => list.includes(f));
        const rest = list.filter((f) => !PINNED_FILES.includes(f)).sort();
        const ordered = [...pinned, ...rest];
        setFiles(ordered);
        if (ordered.length > 0) setActive(ordered[0]);
      })
      .catch((e) => setError(e.message))
      .finally(() => setFilesLoading(false));
  }, []);

  useEffect(() => {
    if (!active) return;
    setLoading(true);
    setEditing(false);
    setSaveMsg(null);
    setContent("");
    setDraft("");
    const qs = workspaceDir ? `?workspaceDir=${encodeURIComponent(workspaceDir)}` : "";
    fetch(`/api/workspace/files/${encodeURIComponent(active)}${qs}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setContent(d.content ?? ""); setDraft(d.content ?? ""); })
      .catch((e) => setContent(`Error: ${e.message}`))
      .finally(() => setLoading(false));
  }, [active]);

  const handleSave = async () => {
    if (!active) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const qs = workspaceDir ? `?workspaceDir=${encodeURIComponent(workspaceDir)}` : "";
      const r = await fetch(`/api/workspace/files/${encodeURIComponent(active)}${qs}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ content: draft }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "Save failed");
      setContent(draft);
      setEditing(false);
      setSaveMsg("Saved — reset session for changes to take effect");
      setTimeout(() => setSaveMsg(null), 4000);
    } catch (e: any) {
      setSaveMsg(`Error: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (filesLoading) return <div className="flex items-center justify-center py-8"><Loader2 className="w-4 h-4 text-indigo-400 animate-spin" /></div>;
  if (error) return <p className="font-mono text-xs text-rose-400 py-4">{error}</p>;
  if (files.length === 0) return <p className="font-mono text-xs text-slate-400 py-4">No workspace files found</p>;

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* File tabs */}
      <div className="flex gap-0 overflow-x-auto border-b border-slate-100 bg-slate-50">
        {files.map((f) => (
          <button
            key={f}
            onClick={() => setActive(f)}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-2 font-mono text-[11px] border-r border-slate-100 transition-colors ${
              active === f
                ? "bg-white text-indigo-600 border-b-2 border-b-indigo-500"
                : "text-slate-500 hover:text-slate-800 hover:bg-white"
            }`}
          >
            <FileText className="w-3 h-3" />
            {f}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 bg-slate-50/50">
        <span className="font-mono text-[10px] text-slate-400">{active}</span>
        <div className="flex items-center gap-2">
          {saveMsg && !saveMsg.startsWith("Error") && (
            <button
              onClick={async () => {
                if (!confirm("Reset the agent session? The agent will lose its current conversation context.")) return;
                setResetting(true);
                setSaveMsg(null);
                try {
                  const r = await fetch("/api/workspace/session/reset", { method: "POST", credentials: "include" });
                  if (!r.ok) throw new Error((await r.json()).error ?? "Reset failed");
                  setSaveMsg("Session reset — next message uses updated files");
                  setTimeout(() => setSaveMsg(null), 3000);
                } catch (e: any) {
                  setSaveMsg(`Error: ${e.message}`);
                } finally {
                  setResetting(false);
                }
              }}
              disabled={resetting}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 font-mono text-[10px] transition-colors disabled:opacity-40"
            >
              {resetting ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
              Reset Session
            </button>
          )}
          {saveMsg && (
            <span className={`font-mono text-[10px] ${saveMsg.startsWith("Error") ? "text-rose-500" : "text-emerald-600"}`}>
              {saveMsg}
            </span>
          )}
          {editing ? (
            <>
              <button
                onClick={() => { setDraft(content); setEditing(false); }}
                className="px-2.5 py-1 rounded-lg border border-slate-200 font-mono text-[10px] text-slate-500 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white font-mono text-[10px] transition-colors"
              >
                {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                Save
              </button>
            </>
          ) : (
            <button
              onClick={() => setEditing(true)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 font-mono text-[10px] text-slate-500 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              Edit
            </button>
          )}
        </div>
      </div>

      {/* Content / editor */}
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 z-10">
            <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
          </div>
        )}
        {editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full p-4 font-mono text-xs text-slate-700 leading-relaxed resize-none focus:outline-none"
            style={{ minHeight: "320px" }}
            spellCheck={false}
          />
        ) : (
          <pre className="p-4 font-mono text-xs text-slate-700 leading-relaxed whitespace-pre-wrap break-words max-h-80 overflow-y-auto">
            {content || (loading ? "" : "(empty)")}
          </pre>
        )}
      </div>
    </div>
  );
}

// ── Agents tab ─────────────────────────────────────────────────────────────────

function AgentsTab({ payload, onRefresh }: { payload: any; onRefresh?: () => void }) {
  const agents: any[] = payload?.agents ?? [];
  const [, navigate] = useLocation();
  const [publishing, setPublishing] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(() => payload?.defaultId ?? null);
  const [syncing, setSyncing] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const r = await fetch("/api/workspace/agents/sync", { method: "POST", credentials: "include" });
      const d = await r.json();
      if (d.synced > 0) onRefresh?.();
    } catch {}
    finally { setSyncing(false); }
  };

  const handleDelete = async (agent: any) => {
    const confirmMsg = `Delete agent "${agent.name ?? agent.id}"?\n\nThis will permanently remove the agent, all its workspace files, and session state. This cannot be undone.`;
    if (!window.confirm(confirmMsg)) return;
    setDeleting(agent.id);
    setDeleteError(null);
    try {
      const r = await fetch(`/api/workspace/agents/${encodeURIComponent(agent.id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const d = await r.json();
      if (!r.ok && r.status !== 207) {
        setDeleteError(d.error ?? "Delete failed");
        return;
      }
      if (d.errors?.length > 0) {
        setDeleteError(`Partial deletion — some files could not be removed: ${d.errors.join(", ")}`);
      }
      onRefresh?.();
    } catch (e: any) {
      setDeleteError(e.message ?? "Network error");
    } finally {
      setDeleting(null);
    }
  };

  const handlePublish = (agent: any) => {
    const q = new URLSearchParams({
      name: agent.name ?? "",
      description: agent.model?.primary ? `${agent.name} — powered by ${agent.model.primary}` : (agent.name ?? ""),
      fromWorkspace: "1",
      agentId: agent.id ?? "",
    });
    navigate(`/agent-marketplace/submit?${q.toString()}`);
  };

  const syncButton = (
    <button
      onClick={handleSync}
      disabled={syncing}
      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 font-mono text-[10px] transition-all disabled:opacity-40"
      title="Scan for workspace agents and register any unregistered ones"
    >
      {syncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
      Sync
    </button>
  );

  if (agents.length === 0) return (
    <div className="space-y-4">
      <div className="flex justify-end">{syncButton}</div>
      <EmptyState icon={Cpu} label="agents" />
    </div>
  );

  // Separate workspace agents (from container) vs hired marketplace agents (DB-only)
  const workspaceAgents = agents.filter((a) => a.source !== "marketplace");
  const hiredOnly = agents.filter((a) => a.source === "marketplace");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between pb-1">
        {deleteError && (
          <p className="font-mono text-[10px] text-rose-500 truncate mr-3">{deleteError}</p>
        )}
        <div className="ml-auto">{syncButton}</div>
      </div>
      {/* Workspace agents (live in container) */}
      {workspaceAgents.map((agent: any) => {
        const isOpen = expanded === agent.id;
        const isDeleting = deleting === agent.id;
        return (
          <div key={agent.id} className="rounded-xl border border-slate-100 bg-white overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                <Cpu className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-mono text-sm text-slate-900 truncate">{agent.name ?? agent.id}</p>
                  {agent.id === payload?.defaultId && <Badge label="default" variant="indigo" />}
                </div>
                {agent.model?.primary && (
                  <p className="font-mono text-[11px] text-slate-400 truncate mt-0.5">{agent.model.primary}</p>
                )}
              </div>
              <button
                onClick={() => handlePublish(agent)}
                disabled={publishing === agent.id || isDeleting}
                className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 font-mono text-[10px] transition-all disabled:opacity-40"
                title="Publish to marketplace"
              >
                <Upload className="w-3 h-3" />
                Publish
              </button>
              {/* Delete — hidden for the main agent */}
              {agent.id !== "main" && (
                <button
                  onClick={() => handleDelete(agent)}
                  disabled={isDeleting || !!deleting}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 hover:border-rose-400 hover:bg-rose-50 text-rose-400 hover:text-rose-600 font-mono text-[10px] transition-all disabled:opacity-40"
                  title="Delete agent permanently"
                >
                  {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                  {isDeleting ? "Deleting…" : "Delete"}
                </button>
              )}
              {agent.workspace && (
                <button
                  onClick={() => setExpanded(isOpen ? null : agent.id)}
                  className="shrink-0 p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                  title={isOpen ? "Hide files" : "View workspace files"}
                >
                  {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              )}
            </div>

            <AnimatePresence>
              {isOpen && agent.workspace && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden border-t border-slate-100"
                >
                  <div className="px-4 pb-4">
                    <p className="font-mono text-[10px] text-slate-400 pt-3 mb-1">WORKSPACE FILES</p>
                    <WorkspaceFileViewer workspaceDir={agent.workspace} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}

      {/* Hired marketplace agents (DB-tracked, no container files) */}
      {hiredOnly.map((agent: any) => (
        <div key={agent.id} className="rounded-xl border border-violet-100 bg-violet-50/30 overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="w-8 h-8 rounded-lg bg-violet-100 border border-violet-200 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-violet-500" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-mono text-sm text-slate-900 truncate">{agent.name}</p>
                <Badge label="hired" variant="indigo" />
              </div>
              <p className="font-mono text-[11px] text-slate-400 mt-0.5">from marketplace</p>
            </div>
            {agent.slug && (
              <Link href={`/agent-marketplace/${agent.slug}`}>
                <span className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg border border-violet-200 hover:border-violet-400 hover:bg-violet-50 text-violet-500 hover:text-violet-700 font-mono text-[10px] transition-all cursor-pointer">
                  <ExternalLink className="w-3 h-3" />
                  View
                </span>
              </Link>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Crons tab ──────────────────────────────────────────────────────────────────

const EMPTY_CRON_FORM = {
  name:           "",
  description:    "",
  agentId:        "main",
  enabled:        true,
  scheduleKind:   "every" as "every" | "cron" | "at",
  everyAmount:    "30",
  everyUnit:      "minutes" as "minutes" | "hours" | "days",
  schedule:       "0 9 * * *",
  tz:             "UTC",
  scheduleAt:     "",
  message:        "",
  timeoutSeconds: "300",
  sessionTarget:  "isolated" as "isolated" | "main",
  wakeMode:       "now" as "now" | "next-heartbeat",
  model:          "",
};

const INPUT_CLS = "w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 transition-colors";
const SELECT_CLS = INPUT_CLS;
const LABEL_CLS = "block font-mono text-[10px] text-slate-500 mb-1";
const HINT_CLS = "font-mono text-[10px] text-slate-300 mt-1";

/** Convert a job object from cron.list into the form shape. */
function jobToForm(job: any): typeof EMPTY_CRON_FORM {
  const s = job.schedule ?? {};
  const p = job.payload ?? {};

  let scheduleKind: "every" | "cron" | "at" = "every";
  let everyAmount = "30";
  let everyUnit: "minutes" | "hours" | "days" = "minutes";
  let schedule = "0 9 * * *";
  let tz = "UTC";
  let scheduleAt = "";

  if (s.kind === "every") {
    scheduleKind = "every";
    const ms = s.everyMs ?? 0;
    if (ms >= 86_400_000) { everyAmount = String(ms / 86_400_000); everyUnit = "days"; }
    else if (ms >= 3_600_000) { everyAmount = String(ms / 3_600_000); everyUnit = "hours"; }
    else { everyAmount = String(Math.max(1, Math.round(ms / 60_000))); everyUnit = "minutes"; }
  } else if (s.kind === "at") {
    scheduleKind = "at";
    try { scheduleAt = new Date(s.at).toISOString().slice(0, 16); } catch {}
  } else {
    scheduleKind = "cron";
    schedule = s.expr ?? s.cron ?? "0 9 * * *";
    tz = s.tz ?? "UTC";
  }

  return {
    name:           job.name ?? "",
    description:    job.description ?? "",
    agentId:        job.agentId ?? "main",
    enabled:        job.enabled !== false,
    scheduleKind,
    everyAmount,
    everyUnit,
    schedule,
    tz,
    scheduleAt,
    message:        p.message ?? "",
    timeoutSeconds: String(p.timeoutSeconds ?? "300"),
    sessionTarget:  (job.sessionTarget ?? "isolated") as "isolated" | "main",
    wakeMode:       (job.wakeMode ?? "now") as "now" | "next-heartbeat",
    model:          p.model ?? "",
  };
}

function CronsTab({ payload, onRefresh, agents }: {
  payload: any;
  onRefresh?: () => void;
  agents?: any[];
}) {
  const jobs: any[] = payload?.jobs ?? [];
  const [showForm, setShowForm]   = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm]           = useState({ ...EMPTY_CRON_FORM });
  const [saving, setSaving]       = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting]   = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const openForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_CRON_FORM });
    setFormError(null);
    setShowAdvanced(false);
    setShowForm(true);
  };

  const openEdit = (job: any) => {
    const f = jobToForm(job);
    setEditingId(job.id);
    setForm(f);
    setFormError(null);
    // Auto-show advanced if any non-default advanced values
    setShowAdvanced(!!(f.model || f.timeoutSeconds !== "300" || f.sessionTarget !== "isolated" || f.wakeMode !== "now"));
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormError(null);
  };

  const set = (field: keyof typeof EMPTY_CRON_FORM, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim())    { setFormError("Name is required."); return; }
    if (!form.message.trim()) { setFormError("Prompt message is required."); return; }
    if (form.scheduleKind === "every") {
      const n = parseInt(form.everyAmount, 10);
      if (!n || n <= 0) { setFormError("Interval amount must be greater than 0."); return; }
    } else if (form.scheduleKind === "cron") {
      if (!form.schedule.trim()) { setFormError("Cron expression is required."); return; }
      if (form.schedule.trim().split(/\s+/).length !== 5) { setFormError("Schedule must be a 5-part cron expression (e.g. 0 9 * * *)."); return; }
    } else if (form.scheduleKind === "at") {
      if (!form.scheduleAt) { setFormError("Run-at time is required."); return; }
    }

    setSaving(true);
    setFormError(null);
    try {
      const isEdit = !!editingId;
      const url = isEdit
        ? `/api/workspace/crons/${encodeURIComponent(editingId!)}`
        : "/api/workspace/crons";
      const r = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await r.json();
      if (!r.ok) { setFormError(d.error ?? `Failed to ${isEdit ? "update" : "create"} cron job.`); return; }
      closeForm();
      onRefresh?.();
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!id) return;
    setDeleting(id);
    try {
      const r = await fetch(`/api/workspace/crons/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (r.ok) {
        if (editingId === id) closeForm();
        onRefresh?.();
      }
    } finally {
      setDeleting(null);
    }
  };

  const scheduleLabel = (job: any): string => {
    const s = job.schedule;
    if (!s) return "";
    if (typeof s === "string") return s;
    if (s.kind === "every") {
      const ms = s.everyMs ?? 0;
      if (ms >= 86_400_000) return `Every ${ms / 86_400_000}d`;
      if (ms >= 3_600_000) return `Every ${ms / 3_600_000}h`;
      if (ms >= 60_000) return `Every ${ms / 60_000}m`;
      return `Every ${ms}ms`;
    }
    if (s.kind === "at") return `Once at ${new Date(s.at).toLocaleString()}`;
    if (s.expr) return s.expr + (s.tz && s.tz !== "UTC" ? ` (${s.tz})` : "");
    if (s.cron) return s.cron;
    return JSON.stringify(s);
  };

  return (
    <div className="space-y-3">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-slate-400 tracking-[0.15em] uppercase">
          {jobs.length} cron {jobs.length === 1 ? "job" : "jobs"}
        </span>
        <button
          onClick={openForm}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white font-mono text-[10px] tracking-[0.12em] uppercase transition-colors"
        >
          <span className="text-base leading-none">+</span> New Cron
        </button>
      </div>

      {/* Create form */}
      <AnimatePresence>
        {showForm && (
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4 space-y-3"
          >
            <p className="font-mono text-[10px] text-indigo-600 tracking-[0.15em] uppercase">
              {editingId ? "Edit Cron Job" : "New Cron Job"}
            </p>

            {/* ── Basics ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Name *</label>
                <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Daily summary" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Description</label>
                <input value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="What does this job do?" className={INPUT_CLS} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Agent</label>
                <select value={form.agentId} onChange={(e) => set("agentId", e.target.value)} className={SELECT_CLS}>
                  {(agents ?? []).length > 0
                    ? (agents ?? []).filter((a) => a.source !== "marketplace").map((a: any) => (
                        <option key={a.id} value={a.id}>{a.name ?? a.id}</option>
                      ))
                    : <option value="main">main</option>
                  }
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.enabled as boolean}
                    onChange={(e) => set("enabled", e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-500 focus:ring-indigo-400"
                  />
                  <span className="font-mono text-xs text-slate-600">Enabled</span>
                </label>
              </div>
            </div>

            {/* ── Schedule ── */}
            <div>
              <label className={LABEL_CLS}>Schedule *</label>
              <div className="flex gap-2 mb-2">
                {(["every", "cron", "at"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => set("scheduleKind", k)}
                    className={`font-mono text-[10px] px-2.5 py-1 rounded-md border transition-colors ${
                      form.scheduleKind === k
                        ? "bg-indigo-50 border-indigo-200 text-indigo-600"
                        : "border-slate-200 text-slate-400 hover:text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {k === "every" ? "Interval" : k === "cron" ? "Cron" : "One-time"}
                  </button>
                ))}
              </div>

              {form.scheduleKind === "every" && (
                <div className="flex gap-2">
                  <input
                    value={form.everyAmount}
                    onChange={(e) => set("everyAmount", e.target.value)}
                    placeholder="30"
                    type="number"
                    min="1"
                    className={`${INPUT_CLS} w-24`}
                  />
                  <select value={form.everyUnit} onChange={(e) => set("everyUnit", e.target.value)} className={`${SELECT_CLS} w-32`}>
                    <option value="minutes">minutes</option>
                    <option value="hours">hours</option>
                    <option value="days">days</option>
                  </select>
                </div>
              )}

              {form.scheduleKind === "cron" && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      value={form.schedule}
                      onChange={(e) => set("schedule", e.target.value)}
                      placeholder="0 9 * * *"
                      className={`${INPUT_CLS} flex-1`}
                    />
                    <input
                      value={form.tz}
                      onChange={(e) => set("tz", e.target.value)}
                      placeholder="UTC"
                      className={`${INPUT_CLS} w-36`}
                      list="cron-tz-list"
                    />
                    <datalist id="cron-tz-list">
                      {["UTC", "US/Eastern", "US/Central", "US/Mountain", "US/Pacific", "Europe/London", "Europe/Berlin", "Asia/Tokyo", "Asia/Kolkata", "Australia/Sydney"].map((z) => (
                        <option key={z} value={z} />
                      ))}
                    </datalist>
                  </div>
                  <p className={HINT_CLS}>
                    Examples: <span className="text-slate-400">0 9 * * *</span> = 9am daily{" "}
                    <span className="text-slate-400">*/30 * * * *</span> = every 30 min{" "}
                    <span className="text-slate-400">0 9 * * 1</span> = Mondays 9am
                  </p>
                </div>
              )}

              {form.scheduleKind === "at" && (
                <input
                  type="datetime-local"
                  value={form.scheduleAt}
                  onChange={(e) => set("scheduleAt", e.target.value)}
                  className={INPUT_CLS}
                />
              )}
            </div>

            {/* ── Prompt ── */}
            <div>
              <label className={LABEL_CLS}>Prompt / Message *</label>
              <textarea
                value={form.message}
                onChange={(e) => set("message", e.target.value)}
                placeholder="What should the agent do when this cron fires?"
                rows={3}
                className={`${INPUT_CLS} resize-none`}
              />
            </div>

            {/* ── Advanced toggle ── */}
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex items-center gap-1 font-mono text-[10px] text-slate-400 hover:text-slate-600 transition-colors"
            >
              {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              Advanced
            </button>

            {showAdvanced && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-200/60">
                <div>
                  <label className={LABEL_CLS}>Timeout (seconds)</label>
                  <input value={form.timeoutSeconds} onChange={(e) => set("timeoutSeconds", e.target.value)} type="number" min="0" placeholder="300" className={INPUT_CLS} />
                  <p className={HINT_CLS}>Max execution time. Default: 300</p>
                </div>
                <div>
                  <label className={LABEL_CLS}>Session Target</label>
                  <select value={form.sessionTarget} onChange={(e) => set("sessionTarget", e.target.value)} className={SELECT_CLS}>
                    <option value="isolated">Isolated (fresh session)</option>
                    <option value="main">Main (shared session)</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Model Override</label>
                  <input value={form.model} onChange={(e) => set("model", e.target.value)} placeholder="e.g. openai/gpt-4o" className={INPUT_CLS} />
                  <p className={HINT_CLS}>Leave empty for agent default</p>
                </div>
                <div>
                  <label className={LABEL_CLS}>Wake Mode</label>
                  <select value={form.wakeMode} onChange={(e) => set("wakeMode", e.target.value)} className={SELECT_CLS}>
                    <option value="now">Now (immediate)</option>
                    <option value="next-heartbeat">Next heartbeat</option>
                  </select>
                </div>
              </div>
            )}

            {/* Error */}
            {formError && (
              <p className="font-mono text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white font-mono text-xs tracking-[0.08em] transition-colors disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                {saving ? (editingId ? "Saving..." : "Creating...") : (editingId ? "Save" : "Create")}
              </button>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-slate-200 hover:border-slate-300 text-slate-600 font-mono text-xs transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Jobs list */}
      {jobs.length === 0 && !showForm
        ? <EmptyState icon={Clock} label="crons" />
        : jobs.map((job: any) => {
          const st = job.state ?? {};
          const lastStatus = st.lastStatus ?? st.lastRunStatus;
          const isEditing = editingId === job.id;
          return (
            <div
              key={job.id ?? job.name}
              onClick={() => { if (!isEditing) openEdit(job); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border bg-white transition-colors cursor-pointer ${
                isEditing ? "border-indigo-300 ring-1 ring-indigo-200" : "border-slate-100 hover:border-indigo-200"
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-mono text-sm text-slate-900 truncate">{job.name ?? job.id}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {scheduleLabel(job) && (
                    <span className="font-mono text-[11px] text-slate-400 truncate">{scheduleLabel(job)}</span>
                  )}
                  {lastStatus && (
                    <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${
                      lastStatus === "error" ? "bg-rose-50 text-rose-500" : "bg-emerald-50 text-emerald-600"
                    }`}>
                      {lastStatus === "error" ? "LAST: FAIL" : "LAST: OK"}
                    </span>
                  )}
                  {st.consecutiveErrors > 0 && (
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-500">
                      {st.consecutiveErrors} error{st.consecutiveErrors > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                {job.description && (
                  <p className="font-mono text-[10px] text-slate-300 truncate mt-0.5">{job.description}</p>
                )}
              </div>
              {job.enabled !== undefined && (
                <Badge label={job.enabled ? "enabled" : "disabled"} variant={job.enabled ? "emerald" : "slate"} />
              )}
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(job.id); }}
                disabled={deleting === job.id}
                className="shrink-0 p-1.5 rounded-lg hover:bg-rose-50 hover:text-rose-500 text-slate-300 transition-colors disabled:opacity-40"
                title="Delete cron job"
              >
                {deleting === job.id
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <Trash2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          );
        })
      }
    </div>
  );
}

// ── Skills tab ─────────────────────────────────────────────────────────────────

function SkillsTab({ payload }: { payload: any }) {
  const skills: any[] = payload?.skills ?? [];
  if (skills.length === 0) return <EmptyState icon={Zap} label="skills" />;
  return (
    <div className="space-y-2">
      {skills.map((skill: any) => (
        <div
          key={skill.skillKey ?? skill.name}
          className="flex items-start gap-3 px-4 py-3 rounded-xl border border-slate-100 bg-white hover:border-indigo-200 transition-colors"
        >
          <div className="w-8 h-8 rounded-lg bg-violet-50 border border-violet-100 flex items-center justify-center shrink-0 mt-0.5">
            <Zap className="w-4 h-4 text-violet-400" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-mono text-sm text-slate-900 truncate">{skill.name}</p>
              {skill.bundled && <Badge label="bundled" variant="slate" />}
              {skill.source && !skill.bundled && <Badge label={skill.source} variant="indigo" />}
            </div>
            {skill.description && (
              <p className="font-mono text-[11px] text-slate-400 mt-0.5 line-clamp-2">{skill.description}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Tools tab ──────────────────────────────────────────────────────────────────

function ToolsTab({ payload }: { payload: any }) {
  const groups: any[] = payload?.groups ?? [];
  const [expanded, setExpanded] = useState<string | null>(null);

  if (groups.length === 0) return <EmptyState icon={Wrench} label="tools" />;
  return (
    <div className="space-y-2">
      {groups.map((group: any) => {
        const tools: any[] = group.tools ?? [];
        const isOpen = expanded === group.id;
        return (
          <div key={group.id} className="rounded-xl border border-slate-100 bg-white overflow-hidden">
            <button
              onClick={() => setExpanded(isOpen ? null : group.id)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 text-teal-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-mono text-sm text-slate-900 truncate">{group.label ?? group.id}</p>
                <p className="font-mono text-[11px] text-slate-400 mt-0.5">{tools.length} tool{tools.length !== 1 ? "s" : ""}</p>
              </div>
              {group.source && <Badge label={group.source} variant="slate" />}
              <span className="font-mono text-[10px] text-slate-400 shrink-0">{isOpen ? "▲" : "▼"}</span>
            </button>
            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="border-t border-slate-100 px-4 py-2 space-y-1">
                    {tools.map((tool: any) => (
                      <div key={tool.id} className="flex items-start gap-2 py-1.5">
                        <Package className="w-3 h-3 text-slate-300 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-slate-700">{tool.label ?? tool.id}</p>
                          {tool.description && (
                            <p className="font-mono text-[10px] text-slate-400 mt-0.5 line-clamp-1">{tool.description}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

// ── Usage tab ─────────────────────────────────────────────────────────────────

function fmtCost(n: number): string {
  if (n === 0) return "$0";
  if (n < 0.01) return "<$0.01";
  return `$${n.toFixed(2)}`;
}

function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function UsageBar({ label, value, max, color, suffix }: { label: string; value: number; max: number; color: string; suffix: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="w-28 sm:w-36 truncate font-mono text-[11px] text-slate-600">{label}</div>
      <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="w-16 text-right font-mono text-[10px] text-slate-400">{suffix}</div>
    </div>
  );
}

function UsageTab({ payload }: { payload: any }) {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<any>(payload);
  const [fetching, setFetching] = useState(false);

  useEffect(() => { if (payload) setData(payload); }, [payload]);

  useEffect(() => {
    setFetching(true);
    fetch(`/api/workspace/usage?days=${days}`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then(setData)
      .catch(() => {})
      .finally(() => setFetching(false));
  }, [days]);

  const cost = data?.cost;
  const sessions = data?.sessions;
  const totals = cost?.totals ?? sessions?.totals ?? {};
  const agg = sessions?.aggregates ?? {};

  const totalCost = (agg.byProvider ?? []).reduce((s: number, p: any) => s + (p.totals?.totalCost ?? 0), 0) || totals.totalCost || 0;
  const totalTokens = totals.totalTokens ?? 0;
  const sessionCount = sessions?.sessions?.length ?? 0;
  const cacheRate = totalTokens > 0 ? ((totals.cacheRead ?? 0) / totalTokens * 100) : 0;
  const messages = agg.messages ?? {};
  const tools = agg.tools ?? {};
  const byModel: any[] = agg.byModel ?? [];
  const byProvider: any[] = agg.byProvider ?? [];
  const byAgent: any[] = agg.byAgent ?? [];
  const daily: any[] = agg.daily ?? cost?.daily ?? [];

  const noData = totalTokens === 0 && sessionCount === 0 && totalCost === 0;

  if (noData && !fetching) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <BarChart3 className="w-8 h-8 text-slate-300" />
        <p className="font-mono text-xs text-slate-400">No usage data yet</p>
        <p className="font-mono text-[10px] text-slate-400">Start chatting to see your workspace metrics</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + day selector */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-pixel text-[11px] text-slate-700 tracking-wider">USAGE METRICS</span>
          {fetching && <Loader2 className="w-3 h-3 text-indigo-400 animate-spin" />}
        </div>
        <div className="flex items-center gap-1.5">
          {[1, 7, 30].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`font-mono text-[10px] px-2 py-1 rounded-md border transition-colors ${
                days === d
                  ? "bg-indigo-50 border-indigo-200 text-indigo-600"
                  : "border-slate-200 text-slate-400 hover:text-slate-600 hover:border-slate-300"
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Cost", value: fmtCost(totalCost) },
          { label: "Tokens",     value: fmtTokens(totalTokens) },
          { label: "Sessions",   value: String(sessionCount) },
          { label: "Cache Hit",  value: `${cacheRate.toFixed(0)}%` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <p className="font-mono text-[10px] text-slate-400 uppercase tracking-wider">{label}</p>
            <p className="font-mono text-lg text-slate-800 mt-1">{value}</p>
          </div>
        ))}
      </div>

      {/* By Model */}
      {byModel.length > 0 && (() => {
        const sorted = [...byModel].sort((a, b) => (b.totals?.totalTokens ?? 0) - (a.totals?.totalTokens ?? 0));
        const maxT = sorted[0]?.totals?.totalTokens ?? 1;
        return (
          <div>
            <p className="font-pixel text-[10px] text-slate-500 tracking-wider mb-2">BY MODEL</p>
            <div className="space-y-2">
              {sorted.map((m: any) => (
                <UsageBar key={m.model} label={m.model} value={m.totals?.totalTokens ?? 0} max={maxT} color="bg-indigo-400" suffix={fmtTokens(m.totals?.totalTokens ?? 0)} />
              ))}
            </div>
          </div>
        );
      })()}

      {/* By Provider */}
      {byProvider.length > 0 && (() => {
        const sorted = [...byProvider].sort((a, b) => (b.totals?.totalTokens ?? 0) - (a.totals?.totalTokens ?? 0));
        const maxT = sorted[0]?.totals?.totalTokens ?? 1;
        return (
          <div>
            <p className="font-pixel text-[10px] text-slate-500 tracking-wider mb-2">BY PROVIDER</p>
            <div className="space-y-2">
              {sorted.map((p: any) => (
                <UsageBar key={p.provider} label={p.provider} value={p.totals?.totalTokens ?? 0} max={maxT} color="bg-violet-400" suffix={fmtTokens(p.totals?.totalTokens ?? 0)} />
              ))}
            </div>
          </div>
        );
      })()}

      {/* By Agent */}
      {byAgent.length > 0 && (() => {
        const sorted = [...byAgent].sort((a, b) => (b.totals?.totalTokens ?? 0) - (a.totals?.totalTokens ?? 0));
        const maxT = sorted[0]?.totals?.totalTokens ?? 1;
        return (
          <div>
            <p className="font-pixel text-[10px] text-slate-500 tracking-wider mb-2">BY AGENT</p>
            <div className="space-y-2">
              {sorted.map((a: any) => (
                <UsageBar key={a.agentId} label={a.agentId} value={a.totals?.totalTokens ?? 0} max={maxT} color="bg-emerald-400" suffix={fmtTokens(a.totals?.totalTokens ?? 0)} />
              ))}
            </div>
          </div>
        );
      })()}

      {/* Messages */}
      {(messages.total ?? 0) > 0 && (
        <div>
          <p className="font-pixel text-[10px] text-slate-500 tracking-wider mb-2">MESSAGES</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: "User",       value: messages.user ?? 0 },
              { label: "Assistant",  value: messages.assistant ?? 0 },
              { label: "Tool calls", value: messages.toolCalls ?? 0 },
              { label: "Errors",     value: messages.errors ?? 0 },
            ].map(({ label, value }) => (
              <div key={label} className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                <p className="font-mono text-[10px] text-slate-400">{label}</p>
                <p className="font-mono text-sm text-slate-700">{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Tools */}
      {(tools.tools ?? []).length > 0 && (() => {
        const sorted = [...(tools.tools ?? [])].sort((a: any, b: any) => b.count - a.count).slice(0, 10);
        const maxC = sorted[0]?.count ?? 1;
        return (
          <div>
            <p className="font-pixel text-[10px] text-slate-500 tracking-wider mb-2">
              TOP TOOLS <span className="text-slate-400 font-mono">({tools.uniqueTools ?? 0} unique)</span>
            </p>
            <div className="space-y-1.5">
              {sorted.map((t: any) => (
                <UsageBar key={t.name} label={t.name} value={t.count} max={maxC} color="bg-amber-400" suffix={String(t.count)} />
              ))}
            </div>
          </div>
        );
      })()}

      {/* Daily Breakdown */}
      {daily.length > 0 && (() => {
        const rows = [...daily].reverse().slice(0, 14);
        const maxT = Math.max(...rows.map((d: any) => d.tokens ?? d.totalTokens ?? 0), 1);
        return (
          <div>
            <p className="font-pixel text-[10px] text-slate-500 tracking-wider mb-2">DAILY BREAKDOWN</p>
            <div className="space-y-1.5">
              {rows.map((d: any) => {
                const tokens = d.tokens ?? d.totalTokens ?? 0;
                const date = d.date ? new Date(d.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
                return (
                  <UsageBar key={d.date} label={date} value={tokens} max={maxT} color="bg-indigo-300" suffix={fmtTokens(tokens)} />
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ── Chat tab ───────────────────────────────────────────────────────────────────

// ── Tool icon ──────────────────────────────────────────────────────────────────

function ToolIcon({ tool }: { tool: string | null }) {
  const cls = "w-3 h-3 shrink-0 text-indigo-400";
  switch (tool) {
    case "web_search":    return <Search className={cls} />;
    case "web_fetch":     return <Globe className={cls} />;
    case "exec":
    case "bash":          return <Terminal className={cls} />;
    case "read":
    case "file_read":
    case "write":
    case "file_write":    return <FileText className={cls} />;
    case "memory_search": return <Brain className={cls} />;
    default:              return <Cpu className={cls} />;
  }
}

interface StatusLine { id: string; label: string; tool: string | null; }

interface WsChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: "workspace" | "cron";
}

function ChatTab({ running, userName, avatarUrl, userId }: { running: boolean; userName: string | null; avatarUrl: string | null; userId: string }) {
  const storageKey = `ws-chat-${userId}`;

  const [statusLines, setStatusLines] = useState<StatusLine[]>([]);
  const [messages, setMessages] = useState<WsChatMessage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [input, setInput]       = useState("");
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLTextAreaElement>(null);

  // Load history from server on mount; fall back to localStorage if server fails
  useEffect(() => {
    fetch("/api/workspace/chat/history", { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error(`history ${r.status}`);
        return r.json();
      })
      .then((data: unknown) => {
        if (Array.isArray(data) && data.length > 0) {
          const msgs: WsChatMessage[] = data.map((m: any) => ({
            id: m.id,
            role: m.role as "user" | "assistant",
            content: m.content,
            source: m.source as "workspace" | "cron" | undefined,
          }));
          setMessages(msgs);
          try { localStorage.setItem(storageKey, JSON.stringify(msgs)); } catch {}
        } else {
          // No server history — fall back to localStorage (covers pre-fix sessions)
          try {
            const saved = localStorage.getItem(storageKey);
            const parsed = saved ? JSON.parse(saved) : [];
            if (Array.isArray(parsed)) setMessages(parsed);
          } catch {}
        }
      })
      .catch(() => {
        // Server unreachable — fall back to localStorage
        try {
          const saved = localStorage.getItem(storageKey);
          const parsed = saved ? JSON.parse(saved) : [];
          if (Array.isArray(parsed)) setMessages(parsed);
        } catch {}
      })
      .finally(() => setHistoryLoading(false));
  }, [storageKey]);

  // Write-through: keep localStorage in sync with messages for fast same-device reloads
  useEffect(() => {
    if (historyLoading) return; // don't overwrite cache while initial load is in flight
    try { localStorage.setItem(storageKey, JSON.stringify(messages)); } catch {}
  }, [messages, storageKey, historyLoading]);

  // Poll for new cron messages every 30s while chat is open
  useEffect(() => {
    if (!running || historyLoading) return;
    const poll = () => {
      fetch("/api/workspace/chat/history", { credentials: "include" })
        .then((r) => r.ok ? r.json() : null)
        .then((data: unknown) => {
          if (!Array.isArray(data)) return;
          // Only merge in cron messages that aren't already in state
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const newCronMsgs = data
              .filter((m: any) => m.source === "cron" && !existingIds.has(m.id))
              .map((m: any) => ({
                id: m.id,
                role: m.role as "user" | "assistant",
                content: m.content,
                source: "cron" as const,
              }));
            if (newCronMsgs.length === 0) return prev;
            return [...prev, ...newCronMsgs];
          });
        })
        .catch(() => {});
    };
    const interval = setInterval(poll, 30_000);
    return () => clearInterval(interval);
  }, [running, historyLoading]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;
    setInput("");
    setThinking(true);
    setStatusLines([]);
    setTimeout(() => inputRef.current?.focus(), 0);
    const tempId = crypto.randomUUID();
    setMessages((prev) => [...prev, { id: tempId, role: "user", content: trimmed }]);

    try {
      const response = await fetch("/api/workspace/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ message: trimmed }),
        credentials: "include",
      });

      if (!response.ok || !response.body) {
        const err = response.ok ? "No response body" : `HTTP ${response.status}`;
        setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content: `Error: ${err}` }]);
        setThinking(false);
        return;
      }

      const reader  = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("event: ")) {
            currentEvent = line.slice(7).trim();
          } else if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (currentEvent === "progress") {
                setStatusLines((prev) => [
                  ...prev.slice(-9),
                  { id: data.toolUseId ?? crypto.randomUUID(), label: data.label, tool: data.tool ?? null },
                ]);
              } else if (currentEvent === "done") {
                setStatusLines([]);
                setMessages((prev) => [...prev, { id: data.id ?? crypto.randomUUID(), role: "assistant", content: data.content }]);
                setThinking(false);
                setTimeout(() => inputRef.current?.focus(), 0);
              } else if (currentEvent === "error") {
                setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content: `Error: ${data.message ?? "Something went wrong"}` }]);
                setThinking(false);
                setTimeout(() => inputRef.current?.focus(), 0);
              }
            } catch {}
          }
        }
      }
      reader.cancel().catch(() => {});
    } catch (e: any) {
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content: "Connection error. Please try again." }]);
      setThinking(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [thinking]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  if (!running) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 gap-3">
        <MessageSquare className="w-8 h-8 text-slate-300" />
        <p className="font-mono text-xs text-slate-400">Start your workspace to chat</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Messages — scrollable area */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 flex flex-col gap-5">
          {historyLoading && (
            <div className="flex justify-center pt-20">
              <Loader2 className="w-4 h-4 text-slate-300 animate-spin" />
            </div>
          )}
          {!historyLoading && messages.length === 0 && !thinking && (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                <Bot className="w-5 h-5 text-indigo-400" />
              </div>
              <p className="font-mono text-xs text-slate-400">Your workspace agent is ready</p>
              <p className="font-mono text-[10px] text-slate-300">Ask it anything or give it a task</p>
            </div>
          )}
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            const isCron = msg.source === "cron";
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
              >
                <div className="shrink-0 mt-0.5">
                  {isUser ? (
                    avatarUrl
                      ? <img src={avatarUrl} alt="you" className="w-7 h-7 rounded-full object-cover" />
                      : <div className="w-7 h-7 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center">
                          <span className="font-pixel text-[10px] text-indigo-500">{(userName?.[0] ?? "U").toUpperCase()}</span>
                        </div>
                  ) : isCron ? (
                    <div className="w-7 h-7 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                      <Bot className="w-3.5 h-3.5 text-indigo-500" />
                    </div>
                  )}
                </div>
                <div className={`max-w-[75%] flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
                  <span className="font-mono text-[10px] text-slate-400 px-1">
                    {isUser ? (userName ?? "You") : isCron ? "Cron Result" : "Clawdbhai"}
                  </span>
                  <div className={`rounded-xl px-4 py-3 font-mono text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    isUser
                      ? "bg-indigo-50 border border-indigo-200 text-indigo-900"
                      : isCron
                        ? "bg-amber-50 border border-amber-200 text-amber-900"
                        : "bg-slate-50 border border-slate-200 text-slate-800"
                  }`}>
                    {msg.content}
                  </div>
                </div>
              </motion.div>
            );
          })}
          <AnimatePresence>
            {thinking && (
              <motion.div
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                className="flex gap-3 items-start"
              >
                <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5 text-indigo-500" />
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 min-w-[180px] max-w-[420px]">
                  <AnimatePresence initial={false}>
                    {statusLines.length > 0 && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden mb-2.5 flex flex-col gap-1"
                      >
                        {statusLines.slice(-4).map((line, i, arr) => (
                          <motion.div
                            key={line.id}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: i === arr.length - 1 ? 1 : 0.4, y: 0 }}
                            className="flex items-center gap-1.5 font-mono text-[10px] text-slate-600 truncate"
                          >
                            <ToolIcon tool={line.tool} />
                            <span className="truncate">{line.label}</span>
                          </motion.div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div className="flex gap-1.5 items-center h-4">
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className="w-1.5 h-1.5 rounded-full bg-indigo-400"
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input — pinned to bottom */}
      <div className="border-t border-slate-100 bg-white px-4 sm:px-6 py-4">
        <div className="max-w-3xl mx-auto flex gap-0 border border-slate-200 rounded-xl overflow-hidden focus-within:border-indigo-300 focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.1)] transition-all">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message your workspace agent…"
            rows={1}
            disabled={thinking}
            className="flex-1 px-4 py-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 bg-white resize-none focus:outline-none disabled:opacity-50 leading-relaxed"
            style={{ minHeight: "44px", maxHeight: "120px" }}
            onInput={(e) => {
              const t = e.currentTarget;
              t.style.height = "auto";
              t.style.height = Math.min(t.scrollHeight, 120) + "px";
            }}
          />
          <button
            onClick={() => send(input)}
            disabled={!input.trim() || thinking}
            className="px-5 bg-white border-l border-slate-200 font-mono text-xs tracking-[0.15em] uppercase text-slate-700 hover:bg-slate-50 hover:text-indigo-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors whitespace-nowrap self-end pb-3"
          >
            {thinking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
        <p className="font-mono text-[10px] text-slate-300 mt-2 text-center">Enter to send · Shift+Enter for new line</p>
      </div>
    </div>
  );
}

// ── Tab container (fetches data) ───────────────────────────────────────────────

const TAB_ENDPOINTS: Partial<Record<Tab, string>> = {
  agents: "/api/workspace/agents",
  crons:  "/api/workspace/crons",
  skills: "/api/workspace/skills",
  tools:  "/api/workspace/tools",
  usage:  "/api/workspace/usage",
};

function WorkspaceTab({ tab, running, userName, avatarUrl }: { tab: Tab; running: boolean; userName: string | null; avatarUrl: string | null }) {
  const [payload, setPayload] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [agents, setAgents] = useState<any[]>([]);

  // Agents tab fetches from DB even when container is stopped (DB-tracked hired agents)
  const canFetchStopped = tab === "agents";

  useEffect(() => {
    const endpoint = TAB_ENDPOINTS[tab];
    if ((!running && !canFetchStopped) || !endpoint) return;
    setLoading(true);
    setError(null);
    setPayload(null);
    fetch(endpoint, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => setPayload(d))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [tab, running, canFetchStopped, refreshKey]);

  // Fetch agents list when on crons tab (for the agent dropdown in the form)
  useEffect(() => {
    if (tab !== "crons" || !running) return;
    fetch("/api/workspace/agents", { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.agents) setAgents(d.agents); })
      .catch(() => {});
  }, [tab, running]);

  if (tab === "chat") {
    return null; // chat tab is handled at the page level
  }

  if (!running && !canFetchStopped) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <Box className="w-8 h-8 text-slate-300" />
        <p className="font-mono text-xs text-slate-400">Start your workspace to view {tab}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-2">
        <AlertCircle className="w-6 h-6 text-rose-300" />
        <p className="font-mono text-xs text-rose-400">{error}</p>
      </div>
    );
  }

  if (tab === "agents") return <AgentsTab payload={payload} onRefresh={() => setRefreshKey((k) => k + 1)} />;
  if (tab === "crons")  return <CronsTab  payload={payload} onRefresh={() => setRefreshKey((k) => k + 1)} agents={agents} />;
  if (tab === "skills") return <SkillsTab payload={payload} />;
  if (tab === "usage")  return <UsageTab  payload={payload} />;
  return <ToolsTab payload={payload} />;
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function MyWorkspace() {
  usePageMeta("My Workspace — Clawdbhai", "Your personal OpenClaw workspace", { noindex: true });

  const { user, loading: authLoading } = useAuth();
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null);
  const [wsLoading, setWsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("chat");
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!user) return;
    try {
      const r = await fetch("/api/workspace/me", { credentials: "include" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setWorkspace(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setWsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Poll while starting
  useEffect(() => {
    if (workspace?.status !== "starting") return;
    const id = setInterval(fetchStatus, 3000);
    return () => clearInterval(id);
  }, [workspace?.status, fetchStatus]);

  const handleStart = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/workspace/start", {
        method: "POST",
        credentials: "include",
      });
      if (!r.ok) {
        const d = await r.json();
        throw new Error(d.error ?? "Failed to start workspace");
      }
      const data = await r.json();
      setWorkspace((prev) => ({ ...prev!, ...data }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleStop = async () => {
    setActionLoading(true);
    setError(null);
    try {
      await fetch("/api/workspace/stop", { method: "POST", credentials: "include" });
      await fetchStatus();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (!user) {
    window.location.href = "/landing";
    return null;
  }

  const isRunning = workspace?.status === "running";
  const isStarting = workspace?.status === "starting";
  const canStart = workspace?.status === "stopped" || workspace?.status === "hibernated" || workspace?.status === "failed";

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <TopNav active="workspace" />

      <main className="flex-1 flex flex-col min-w-0">

        {/* Sub-bar — sticky below TopNav */}
        <div className="sticky top-14 z-40 bg-white/90 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 py-2.5 flex items-center justify-between w-full">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center">
              <Box className="w-3 h-3 text-indigo-500" />
            </div>
            <span className="font-pixel text-xs text-slate-700 tracking-wider">MY WORKSPACE</span>
            <span className="font-mono text-[10px] text-slate-400 ml-1 hidden sm:inline">// your personal OpenClaw runtime</span>
            <Link href="/workspace-2" className="hidden sm:flex items-center gap-1 font-mono text-[10px] text-violet-500 hover:text-violet-700 border border-violet-200 hover:border-violet-400 bg-violet-50 px-2 py-0.5 rounded-full transition-colors ml-1" title="Open control panel">
              <ExternalLink className="w-2.5 h-2.5" />
              Control Panel
            </Link>
          </div>
          <div className="flex items-center gap-2">
            {workspace && <StatusPill status={workspace.status} />}
            {isRunning && (
              <button
                onClick={handleStop}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-mono text-xs transition-all disabled:opacity-40"
              >
                {actionLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Square className="w-3 h-3" />}
                Hibernate
              </button>
            )}
            {canStart && (
              <button
                onClick={handleStart}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white font-mono text-xs transition-all"
              >
                {actionLoading || isStarting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                {isStarting ? "Starting…" : "Start"}
              </button>
            )}
            <button onClick={fetchStatus} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors" title="Refresh">
              <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </div>

        {/* Loading */}
        {wsLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
          </div>
        )}

        {/* Error banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="mx-4 sm:mx-6 mt-4 flex items-center gap-2.5 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3"
            >
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="font-mono text-sm text-rose-700">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {!wsLoading && workspace && (
          <>
            {/* Tab bar — sticky below sub-bar */}
            <div className="sticky top-[calc(3.5rem+44px)] z-30 bg-white border-b border-slate-100">
              <div className="flex w-full">
                {TABS.map(({ id, label, icon: Icon }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setActiveTab(id)}
                      className={`relative flex-1 flex items-center justify-center gap-1.5 font-mono text-xs py-3 transition-colors ${
                        isActive ? "text-slate-900" : "text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{label}</span>
                      {isActive && (
                        <motion.div
                          layoutId="ws-tab-indicator"
                          className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"
                          transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab content */}
            {activeTab === "chat" ? (
              <div className="flex-1 flex flex-col min-h-0">
                <ChatTab running={isRunning} userName={user.name} avatarUrl={user.avatarUrl} userId={user.id} />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-6">
                  <WorkspaceTab tab={activeTab} running={isRunning} userName={user.name} avatarUrl={user.avatarUrl} />
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
