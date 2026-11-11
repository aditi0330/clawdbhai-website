import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingBag, Square, Clock, CheckCircle, XCircle, Loader, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import type { Agent } from "@/data/agents";

interface Job {
  id: string;
  agentId: string;
  agentSlug: string;
  agentName: string;
  agentAvatarSeed: string | null;
  task: string;
  status: string;
  budgetCap: number | null;
  result: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Props {
  hiredAgents: Agent[];
  onGoToMarketplace: () => void;
  onStopAgent: (agentId: string) => void;
}

type Tab = "active" | "history";

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "queued":
      return (
        <span className="flex items-center gap-1 font-mono text-[10px] text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full tracking-wider">
          <Clock className="w-2.5 h-2.5" />
          QUEUED
        </span>
      );
    case "running":
      return (
        <span className="flex items-center gap-1 font-mono text-[10px] text-indigo-500 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full tracking-wider">
          <Loader className="w-2.5 h-2.5 animate-spin" />
          RUNNING
        </span>
      );
    case "done":
      return (
        <span className="flex items-center gap-1 font-mono text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full tracking-wider">
          <CheckCircle className="w-2.5 h-2.5" />
          DONE
        </span>
      );
    case "failed":
      return (
        <span className="flex items-center gap-1 font-mono text-[10px] text-red-500 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full tracking-wider">
          <XCircle className="w-2.5 h-2.5" />
          FAILED
        </span>
      );
    case "cancelled":
      return (
        <span className="font-mono text-[10px] text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full tracking-wider">
          CANCELLED
        </span>
      );
    default:
      return <span className="font-mono text-[10px] text-slate-500">{status}</span>;
  }
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function ResultPanel({ result, status }: { result: string | null; status: string }) {
  const [open, setOpen] = useState(false);
  if (!result || status === "cancelled") return null;
  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 hover:text-slate-700 transition-colors"
      >
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {status === "failed" ? "Error details" : "View result"}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className={`mt-2 rounded px-4 py-3 font-mono text-xs leading-relaxed ${
              status === "failed"
                ? "bg-red-50 border border-red-200 text-red-700"
                : "bg-emerald-50 border border-emerald-200 text-slate-700"
            }`}>
              {result}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AgentDashboard({ onGoToMarketplace }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("active");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadJobs(true);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // Auto-refresh every 5s when active jobs exist
  useEffect(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    const hasActive = jobs.some((j) => j.status === "queued" || j.status === "running");
    if (hasActive) {
      pollRef.current = setInterval(() => loadJobs(false), 5000);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [jobs]);

  async function loadJobs(showLoading = true) {
    if (showLoading) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await fetch("/api/jobs");
      const data = await res.json();
      setJobs(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function cancelJob(jobId: string) {
    try {
      await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      setJobs((prev) => prev.map((j) => j.id === jobId ? { ...j, status: "cancelled" } : j));
    } catch {
      // silent
    }
  }

  const activeJobs  = jobs.filter((j) => j.status === "queued" || j.status === "running");
  const historyJobs = jobs.filter((j) => j.status === "done" || j.status === "failed" || j.status === "cancelled");
  const hasActive   = activeJobs.length > 0;

  return (
    <section className="py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="font-mono text-xs text-slate-500 tracking-[0.2em]">
            [03] // DASHBOARD
          </div>
          <button
            onClick={() => loadJobs(false)}
            disabled={refreshing}
            className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 hover:text-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
            {hasActive ? (
              <span className="flex items-center gap-1">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-indigo-500" />
                </span>
                Auto-refreshing
              </span>
            ) : "Refresh"}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-0 border-b border-slate-200 mb-8">
          {(["active", "history"] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative font-mono text-xs tracking-[0.15em] uppercase px-5 py-3 transition-colors flex items-center gap-2 ${
                activeTab === tab ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {tab === "active" ? "Active Jobs" : "History"}
              <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                activeTab === tab ? "bg-indigo-100 text-indigo-500" : "bg-slate-100 text-slate-500"
              }`}>
                {tab === "active" ? activeJobs.length : historyJobs.length}
              </span>
              {activeTab === tab && (
                <motion.div
                  layoutId="dash-tab-indicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">

          {/* ── Active Jobs ── */}
          {activeTab === "active" && (
            <motion.div
              key="active"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {loading ? (
                <div className="py-20 text-center font-mono text-xs text-slate-500 tracking-[0.2em] animate-pulse">
                  // LOADING...
                </div>
              ) : activeJobs.length === 0 ? (
                <div className="py-20 text-center border border-slate-200 rounded-md bg-slate-50">
                  <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-4" />
                  <div className="font-mono text-xs text-slate-500 tracking-[0.2em] mb-2">// NO_ACTIVE_JOBS</div>
                  <p className="font-mono text-sm text-slate-500 mb-6">No agents deployed right now.</p>
                  <button
                    onClick={onGoToMarketplace}
                    className="font-mono text-xs text-indigo-500 hover:text-indigo-700 transition-colors tracking-wider"
                  >
                    → Visit Marketplace
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <AnimatePresence>
                    {activeJobs.map((job) => (
                      <motion.div
                        key={job.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        className="border border-slate-200 rounded-md bg-white p-5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                          <div className="flex items-center gap-4 flex-1 min-w-0">
                            <img
                              src={`https://picsum.photos/seed/${job.agentAvatarSeed}/80/80`}
                              alt={job.agentName}
                              className="w-12 h-12 rounded-md object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <div className="font-pixel text-lg text-slate-900 truncate">{job.agentName}</div>
                                <StatusBadge status={job.status} />
                              </div>
                              <p className="font-mono text-xs text-slate-600 truncate">{job.task}</p>
                              <div className="font-mono text-[10px] text-slate-500 mt-1">{timeAgo(job.createdAt)}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            {job.budgetCap && (
                              <span className="font-mono text-[10px] text-slate-500">
                                cap: ${(job.budgetCap / 100).toFixed(0)}
                              </span>
                            )}
                            {job.status !== "cancelled" && (
                              <button
                                onClick={() => cancelJob(job.id)}
                                className="border border-slate-200 bg-white font-mono text-[10px] text-slate-600 px-3 py-2 rounded-md tracking-wider hover:border-red-200 hover:text-red-500 transition-colors flex items-center gap-1.5"
                                style={{ boxShadow: "inset -2px -2px 0px 0px rgb(227,227,227)" }}
                              >
                                <Square className="w-3 h-3" />
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Running progress bar */}
                        {job.status === "running" && (
                          <div className="mt-4 h-1 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div
                              className="h-full bg-indigo-400 rounded-full"
                              initial={{ width: "5%" }}
                              animate={{ width: "85%" }}
                              transition={{ duration: 25, ease: "easeInOut" }}
                            />
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )}

          {/* ── Job History ── */}
          {activeTab === "history" && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {loading ? (
                <div className="py-20 text-center font-mono text-xs text-slate-500 tracking-[0.2em] animate-pulse">
                  // LOADING...
                </div>
              ) : historyJobs.length === 0 ? (
                <div className="rounded-md overflow-hidden border border-slate-200">
                  <div className="bg-slate-900 px-5 py-12 text-center">
                    <div className="font-mono text-xs text-slate-600 tracking-[0.2em]">// NO_JOB_HISTORY</div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {historyJobs.map((job) => (
                    <motion.div
                      key={job.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-md overflow-hidden border border-slate-200 bg-slate-900"
                    >
                      <div className="px-5 py-4 grid grid-cols-12 items-center gap-2">
                        <div className="col-span-5 flex items-center gap-3 min-w-0">
                          <img
                            src={`https://picsum.photos/seed/${job.agentAvatarSeed}/80/80`}
                            alt={job.agentName}
                            className="w-7 h-7 rounded object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-pixel text-base text-slate-200 truncate">{job.agentName}</div>
                            <div className="font-mono text-[10px] text-slate-600 truncate">{job.task}</div>
                          </div>
                        </div>
                        <div className="col-span-3"><StatusBadge status={job.status} /></div>
                        <div className="font-mono text-xs text-slate-500 col-span-2">
                          {job.budgetCap ? `$${(job.budgetCap / 100).toFixed(0)}` : "—"}
                        </div>
                        <div className="font-mono text-[10px] text-slate-600 col-span-2">{timeAgo(job.createdAt)}</div>
                      </div>

                      {/* Result expandable */}
                      {job.result && job.status !== "cancelled" && (
                        <ResultExpander job={job} />
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </section>
  );
}

function ResultExpander({ job }: { job: Job }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-slate-800">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 px-5 py-2 font-mono text-[10px] text-slate-600 hover:text-slate-300 transition-colors"
      >
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {job.status === "failed" ? "Error details" : "View result"}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className={`mx-5 mb-4 rounded px-4 py-3 font-mono text-xs leading-relaxed ${
              job.status === "failed"
                ? "bg-red-950 border border-red-800 text-red-300"
                : "bg-slate-800 border border-slate-700 text-slate-300"
            }`}>
              {job.result}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
