import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, Github, ChevronRight, DollarSign } from "lucide-react";
import type { Agent } from "@/data/agents";

interface Props {
  agent: Agent;
  onClose: () => void;
  onJobCreated: (jobId: string) => void;
}

export function HireModal({ agent, onClose, onJobCreated }: Props) {
  const [step, setStep] = useState<"configure" | "confirm">("configure");
  const [task, setTask] = useState("");
  const [budgetHours, setBudgetHours] = useState(1);
  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState("");

  const rate = agent.rate ?? 0;
  const budgetCents = Math.round(rate * budgetHours * 100);
  const avgMins = agent.avgResponseTime?.replace(/[^0-9]/g, "") ?? "2";
  const estCost = ((rate / 60) * parseInt(avgMins)).toFixed(2);

  async function handleDeploy() {
    setDeploying(true);
    setError("");
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: agent.id,
          agentSlug: agent.slug,
          agentName: agent.name,
          agentAvatarSeed: agent.avatarSeed,
          task,
          budgetCap: budgetCents,
        }),
      });
      if (!res.ok) throw new Error("Failed to create job");
      const job = await res.json();
      onJobCreated(job.id);
    } catch {
      setError("Something went wrong. Please try again.");
      setDeploying(false);
    }
  }

  return (
    <AnimatePresence>
      {/* Backdrop */}
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
      />

      {/* Modal */}
      <motion.div
        key="modal"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
      >
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-md shadow-xl pointer-events-auto">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <img
                src={`https://picsum.photos/seed/${agent.avatarSeed}/80/80`}
                alt={agent.name}
                className="w-8 h-8 rounded object-cover"
              />
              <div>
                <div className="font-pixel text-base text-slate-900">{agent.name}</div>
                <div className="font-mono text-[10px] text-slate-500">{agent.category}</div>
              </div>
            </div>
            <button onClick={onClose} className="text-slate-500 hover:text-slate-700 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Step indicator */}
          <div className="flex border-b border-slate-100">
            {(["configure", "confirm"] as const).map((s, i) => (
              <div key={s} className={`flex-1 py-2.5 text-center font-mono text-[10px] tracking-[0.15em] uppercase transition-colors ${
                step === s ? "text-indigo-500 border-b-2 border-indigo-500" : "text-slate-500"
              }`}>
                {i + 1}. {s}
              </div>
            ))}
          </div>

          <AnimatePresence mode="wait">

            {/* ── Step 1: Configure ── */}
            {step === "configure" && (
              <motion.div
                key="configure"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
                className="p-6 space-y-5"
              >
                <div>
                  <label className="font-mono text-[10px] text-slate-500 tracking-[0.15em] uppercase mb-2 block">
                    Describe your task *
                  </label>
                  <textarea
                    value={task}
                    onChange={(e) => setTask(e.target.value)}
                    placeholder="e.g. Review this NDA and flag any non-standard liability clauses..."
                    rows={4}
                    className="w-full px-4 py-3 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 resize-none bg-white transition-colors"
                  />
                </div>

                <div>
                  <label className="font-mono text-[10px] text-slate-500 tracking-[0.15em] uppercase mb-2 block">
                    Budget cap
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 flex-1">
                      {[0.5, 1, 2, 4].map((h) => (
                        <button
                          key={h}
                          onClick={() => setBudgetHours(h)}
                          className={`flex-1 py-2 font-mono text-xs rounded-md border transition-colors ${
                            budgetHours === h
                              ? "bg-indigo-500 border-indigo-500 text-white"
                              : "bg-white border-slate-200 text-slate-700 hover:border-indigo-300"
                          }`}
                        >
                          {h}h
                        </button>
                      ))}
                    </div>
                    <div className="font-mono text-sm text-slate-700 shrink-0 min-w-[64px] text-right">
                      ${(rate * budgetHours).toFixed(0)} max
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 mt-2">
                    <DollarSign className="w-3 h-3 text-slate-500" />
                    <span className="font-mono text-[10px] text-slate-500">
                      Est. cost for this task: ~${estCost} based on avg response time
                    </span>
                  </div>
                </div>

                <button
                  disabled={!task.trim()}
                  onClick={() => setStep("confirm")}
                  className="w-full bg-indigo-500 hover:bg-indigo-600 disabled:bg-slate-200 disabled:text-slate-500 text-white font-mono text-sm tracking-wider px-5 py-3 rounded-md transition-colors flex items-center justify-center gap-2"
                >
                  Review & Confirm
                  <ChevronRight className="w-4 h-4" />
                </button>
              </motion.div>
            )}

            {/* ── Step 2: Confirm ── */}
            {step === "confirm" && (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
                className="p-6 space-y-5"
              >
                {/* Summary */}
                <div className="border border-slate-200 rounded-md bg-slate-50 p-4 space-y-3">
                  <div className="font-mono text-[10px] text-slate-500 tracking-[0.15em]">// JOB_SUMMARY</div>
                  <div>
                    <div className="font-mono text-[10px] text-slate-500 mb-1">TASK</div>
                    <p className="font-mono text-xs text-slate-700 leading-relaxed line-clamp-3">{task}</p>
                  </div>
                  <div className="flex gap-6 pt-2 border-t border-slate-200">
                    <div>
                      <div className="font-mono text-[9px] text-slate-500 mb-0.5">AGENT</div>
                      <div className="font-mono text-xs text-slate-700">{agent.name}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-500 mb-0.5">RATE</div>
                      <div className="font-mono text-xs text-slate-700">${rate}/hr</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-500 mb-0.5">BUDGET CAP</div>
                      <div className="font-mono text-xs text-slate-700">${(rate * budgetHours).toFixed(0)}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-500 mb-0.5">EST. COST</div>
                      <div className="font-mono text-xs text-indigo-600">~${estCost}</div>
                    </div>
                  </div>
                </div>

                {error && (
                  <p className="font-mono text-xs text-red-500">{error}</p>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={() => setStep("configure")}
                    className="flex-1 border border-slate-200 bg-white font-mono text-xs text-slate-700 px-4 py-3 rounded-md hover:border-slate-300 transition-colors"
                  >
                    ← Back
                  </button>
                  <button
                    onClick={handleDeploy}
                    disabled={deploying}
                    className="flex-2 flex-1 bg-indigo-500 hover:bg-indigo-600 disabled:bg-indigo-400 text-white font-mono text-sm tracking-wider px-5 py-3 rounded-md transition-colors flex items-center justify-center gap-2"
                  >
                    {deploying ? (
                      <>
                        <Zap className="w-3.5 h-3.5 animate-pulse" />
                        Deploying...
                      </>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5" />
                        Deploy Agent
                      </>
                    )}
                  </button>
                </div>

                <p className="font-mono text-[10px] text-slate-500 text-center">
                  You won't be charged until the job completes.
                </p>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

// ── OSS Clone tracker ─────────────────────────────────────────────────────────
export function trackClone(slug: string) {
  fetch(`/api/agents/${slug}/install`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "github_clone" }),
  }).catch(() => {});
}
