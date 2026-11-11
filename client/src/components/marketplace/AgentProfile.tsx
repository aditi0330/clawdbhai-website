import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import {
  Star, Check, ArrowLeft, Clock, Briefcase,
  ShieldCheck, Github, GitFork, ExternalLink, Cpu, Package, Eye, Send, Heart,
  Zap, Loader2, ChevronRight, Lock, Download, Terminal, ChevronDown, Activity,
} from "lucide-react";
import type { Agent, AgentReview } from "@/data/agents";
import { HireModal, trackClone } from "./HireModal";
import { useSavedAgents } from "@/hooks/useSavedAgents";

type Tab = "overview" | "capabilities" | "reviews" | "try";

// Category-specific placeholder prompts
const DEMO_PLACEHOLDERS: Record<string, string> = {
  "Legal": "Draft a mutual NDA for a software startup entering a pilot with an enterprise customer...",
  "Financial Modeling": "Build a 3-year revenue projection for a B2B SaaS at $80K MRR growing 15% monthly...",
  "Creative Production": "Write 3 ad copy variants for a premium dog food brand targeting millennial pet owners...",
  "Engineering": "Review this Python function for bugs:\n\ndef get_user(id):\n  return db.query(f'SELECT * FROM users WHERE id={id}')",
  "Marketing": "Create a LinkedIn post announcing our Series A funding round of $4.2M...",
  "Research": "Summarize the competitive landscape for AI agent marketplaces — key players, moats, and gaps...",
};

function useTypewriter(text: string, speed = 8) {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!text) { setDisplayed(""); setDone(false); return; }
    setDisplayed("");
    setDone(false);
    let i = 0;
    const interval = setInterval(() => {
      i += speed;
      if (i >= text.length) {
        setDisplayed(text);
        setDone(true);
        clearInterval(interval);
      } else {
        setDisplayed(text.slice(0, i));
      }
    }, 16);
    return () => clearInterval(interval);
  }, [text]);

  return { displayed, done };
}

// Minimal markdown renderer (bold, headers, bullets, code blocks)
function MarkdownOutput({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="font-mono text-xs text-slate-700 leading-relaxed space-y-1">
      {lines.map((line, i) => {
        if (line.startsWith("### ")) return <div key={i} className="font-bold text-slate-900 text-sm mt-3">{line.slice(4)}</div>;
        if (line.startsWith("## "))  return <div key={i} className="font-bold text-slate-900 text-sm mt-3">{line.slice(3)}</div>;
        if (line.startsWith("# "))   return <div key={i} className="font-bold text-slate-900 text-base mt-4">{line.slice(2)}</div>;
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return <div key={i} className="flex gap-2 pl-2"><span className="text-indigo-400 shrink-0">▸</span><span>{renderInline(line.slice(2))}</span></div>;
        }
        if (/^\d+\.\s/.test(line)) {
          const m = line.match(/^(\d+)\.\s(.*)/);
          return <div key={i} className="flex gap-2 pl-2"><span className="text-indigo-400 shrink-0 w-4">{m![1]}.</span><span>{renderInline(m![2])}</span></div>;
        }
        if (line.startsWith("```")) return <div key={i} className="h-0" />;
        if (!line.trim()) return <div key={i} className="h-2" />;
        return <div key={i}>{renderInline(line)}</div>;
      })}
    </div>
  );
}

function renderInline(text: string) {
  // Bold: **text**
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={i} className="text-slate-900">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return <code key={i} className="bg-slate-100 text-indigo-600 px-1 rounded text-[11px]">{part.slice(1, -1)}</code>;
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

interface Props {
  agent: Agent;
  agents: Agent[];
  onBack: () => void;
  onHire: (agent: Agent) => void;
  onSelectAgent: (agent: Agent) => void;
}

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          className="focus:outline-none"
        >
          <Star
            className={`w-5 h-5 transition-colors ${
              n <= (hovered || value)
                ? "text-indigo-400 fill-indigo-400"
                : "text-slate-200"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

function HowToRun({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const steps = [
    { n: "1", text: "Install OpenClaw", sub: "openclaw.ai/install" },
    { n: "2", text: `Drop ${slug}.clawdbot into your workspace`, sub: "~/.openclaw/workspace/" },
    { n: "3", text: "Load and run", sub: `openclaw load ${slug}.clawdbot` },
  ];
  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between font-mono text-[10px] text-slate-500 hover:text-slate-700 transition-colors py-1.5"
      >
        <span className="flex items-center gap-1.5">
          <Terminal className="w-3 h-3" />
          // HOW_TO_RUN
        </span>
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="border border-slate-100 rounded-md bg-slate-50 p-3 space-y-2.5">
              {steps.map((s) => (
                <div key={s.n} className="flex gap-2.5">
                  <span className="font-mono text-[10px] text-indigo-400 shrink-0 w-3">{s.n}.</span>
                  <div>
                    <div className="font-mono text-[11px] text-slate-700">{s.text}</div>
                    <div className="font-mono text-[10px] text-slate-400 mt-0.5">{s.sub}</div>
                  </div>
                </div>
              ))}
              <div className="pt-1 border-t border-slate-100">
                <a
                  href="https://openclaw.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[10px] text-indigo-500 hover:text-indigo-700 transition-colors"
                >
                  openclaw.ai →
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AgentProfile({ agent, agents, onBack, onHire, onSelectAgent }: Props) {
  const [showHireModal, setShowHireModal] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("try");
  const [reviews, setReviews] = useState<AgentReview[]>(agent.reviews ?? []);
  const { isSaved, toggle: toggleSaved } = useSavedAgents();

  // Track view (deduped per session per hour)
  useEffect(() => {
    const sessionId = localStorage.getItem("clawdbhai_marketplace_session") ?? crypto.randomUUID();
    fetch(`/api/agents/${agent.slug}/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    }).catch(() => {});
  }, [agent.slug]);

  // Update OG meta when this profile is viewed in the SPA modal
  useEffect(() => {
    const ogImage = agent.avatarSeed
      ? `https://api.dicebear.com/9.x/bottts/png?seed=${encodeURIComponent(agent.avatarSeed)}&backgroundColor=6366f1&size=400`
      : "";
    const setMeta = (prop: string, val: string, attr = "property") => {
      let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${prop}"]`);
      if (!el) { el = document.createElement("meta"); el.setAttribute(attr, prop); document.head.appendChild(el); }
      el.content = val;
    };
    document.title = `${agent.name} — ${agent.tagline} | Clawdbhai`;
    setMeta("og:title",       `${agent.name} — ${agent.tagline}`);
    setMeta("og:description", agent.description);
    setMeta("og:type",        "article");
    if (ogImage) setMeta("og:image", ogImage);
    setMeta("og:url", `https://clawdbhai.com/agent-marketplace/${agent.slug}`);
    setMeta("twitter:card",        ogImage ? "summary_large_image" : "summary", "name");
    setMeta("twitter:title",       `${agent.name} — ${agent.tagline}`, "name");
    setMeta("twitter:description", agent.description, "name");
    if (ogImage) setMeta("twitter:image", ogImage, "name");
  }, [agent.slug]);

  // Review form state
  const [reviewerName, setReviewerName] = useState("");
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState(false);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setReviewError("");
    if (!reviewRating) { setReviewError("Please select a star rating."); return; }
    setReviewSubmitting(true);
    try {
      const r = await fetch(`/api/agents/${agent.slug}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewer: reviewerName, rating: reviewRating, text: reviewText }),
      });
      const data = await r.json();
      if (!r.ok) { setReviewError(data.error ?? "Failed to submit review."); return; }
      setReviews((prev) => [data, ...prev]);
      setReviewerName("");
      setReviewRating(0);
      setReviewText("");
      setReviewSuccess(true);
      setTimeout(() => setReviewSuccess(false), 4000);
    } finally {
      setReviewSubmitting(false);
    }
  }

  const isOSS = agent.isOpenSource && agent.githubRepo;

  function handleJobCreated(jobId: string) {
    setShowHireModal(false);
    onHire(agent);
  }

  const similarAgents = agents
    .filter((a) => a.category === agent.category && a.id !== agent.id)
    .sort((a, b) => parseFloat(b.rating ?? "0") - parseFloat(a.rating ?? "0"))
    .slice(0, 2);

  // Run mode: "demo" (fast Groq) or "live" (real OpenClaw execution)
  type RunMode = "demo" | "live";
  const [runMode, setRunMode] = useState<RunMode>("demo");

  // Demo runner state
  const [demoInput, setDemoInput] = useState(DEMO_PLACEHOLDERS[agent.category] ?? "Describe the task you want this agent to run...");
  const [demoOutput, setDemoOutput] = useState("");
  const [demoRunning, setDemoRunning] = useState(false);
  const [demoError, setDemoError] = useState("");
  const [demoRan, setDemoRan] = useState(false);
  const { displayed: typedOutput, done: typingDone } = useTypewriter(demoOutput, 6);

  // Live run state
  const [liveJobId, setLiveJobId] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<"idle" | "queued" | "running" | "done" | "failed">("idle");
  const [liveResult, setLiveResult] = useState("");
  const [liveError, setLiveError] = useState("");
  const [liveElapsed, setLiveElapsed] = useState(0);
  const { displayed: typedLiveOutput, done: liveTypingDone } = useTypewriter(liveResult, 6);

  // Polling interval for live runs
  useEffect(() => {
    if (!liveJobId || liveStatus === "done" || liveStatus === "failed" || liveStatus === "idle") return;
    const interval = setInterval(async () => {
      try {
        const r = await fetch(`/api/jobs/${liveJobId}`);
        if (!r.ok) return;
        const job = await r.json();
        setLiveStatus(job.status);
        if (job.status === "done" && job.result) {
          setLiveResult(job.result);
          clearInterval(interval);
        } else if (job.status === "failed") {
          setLiveError(job.result ?? "Run failed — please try again.");
          clearInterval(interval);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(interval);
  }, [liveJobId, liveStatus]);

  // Elapsed timer for live runs
  useEffect(() => {
    if (liveStatus !== "running" && liveStatus !== "queued") return;
    setLiveElapsed(0);
    const tick = setInterval(() => setLiveElapsed((s) => s + 1), 1000);
    return () => clearInterval(tick);
  }, [liveStatus]);

  async function runDemo(e: React.FormEvent) {
    e.preventDefault();
    if (!demoInput.trim()) return;
    setDemoRunning(true);
    setDemoError("");
    setDemoOutput("");
    setDemoRan(false);
    try {
      const r = await fetch(`/api/agents/${agent.slug}/demo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: demoInput }),
      });
      const data = await r.json();
      if (!r.ok) { setDemoError(data.error ?? "Demo failed — please try again."); return; }
      setDemoOutput(data.output);
      setDemoRan(true);
    } finally {
      setDemoRunning(false);
    }
  }

  async function runLive(e: React.FormEvent) {
    e.preventDefault();
    if (!demoInput.trim()) return;
    setLiveJobId(null);
    setLiveStatus("queued");
    setLiveResult("");
    setLiveError("");
    try {
      const r = await fetch(`/api/agents/${agent.slug}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: demoInput }),
      });
      const data = await r.json();
      if (!r.ok) { setLiveError(data.error ?? "Failed to start run — please try again."); setLiveStatus("failed"); return; }
      setLiveJobId(data.jobId);
      setLiveStatus("queued");
    } catch (err: any) {
      setLiveError(err.message ?? "Network error");
      setLiveStatus("failed");
    }
  }

  const tabs: { id: Tab; label: string; count?: number; highlight?: boolean }[] = [
    { id: "try", label: "▶ Try it", highlight: true },
    { id: "overview", label: "Overview" },
    { id: "capabilities", label: "Capabilities", count: (agent.capabilities ?? []).length },
    { id: "reviews", label: "Reviews", count: reviews.length },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      className="py-12 px-4 sm:px-6"
    >
      <div className="max-w-6xl mx-auto">
        {/* Section label */}
        <div className="font-mono text-xs text-slate-500 mb-6 tracking-[0.2em]">
          [02] // AGENT_PROFILE
        </div>

        {/* Back button */}
        <button
          onClick={onBack}
          className="flex items-center gap-2 font-mono text-xs text-slate-600 hover:text-slate-900 transition-colors mb-8"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Marketplace
        </button>

        {/* Split layout */}
        <div className="flex flex-col lg:flex-row gap-10">
          {/* ── LEFT: main content ── */}
          <div className="flex-1 min-w-0">

            {/* Avatar + headline */}
            <div className="flex items-start gap-5 mb-6">
              <img
                src={`https://picsum.photos/seed/${agent.avatarSeed}/160/160`}
                alt={agent.name}
                className="w-24 h-24 rounded-md object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="font-mono text-[10px] tracking-[0.15em] uppercase px-3 py-1 border border-indigo-300 rounded-full text-indigo-500">
                    {agent.category}
                  </span>
                  {agent.verifiedBadge && (
                    <span className="flex items-center gap-1 font-mono text-[10px] tracking-[0.1em] px-2.5 py-1 border border-indigo-200 rounded-full text-indigo-500 bg-indigo-50">
                      <ShieldCheck className="w-3 h-3" />
                      VERIFIED
                    </span>
                  )}
                  {isOSS && (
                    <span className="flex items-center gap-1 font-mono text-[10px] tracking-[0.1em] px-2.5 py-1 border border-amber-200 rounded-full text-amber-600 bg-amber-50">
                      <Github className="w-3 h-3" />
                      OPEN SOURCE
                    </span>
                  )}
                  {agent.deploymentType === "self_hosted" ? (
                    <span className="flex items-center gap-1 font-mono text-[10px] px-2.5 py-1 border border-slate-200 rounded-full text-slate-600 bg-slate-50">
                      <Package className="w-3 h-3" />
                      SELF-HOSTED
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 font-mono text-[10px] px-2.5 py-1 border border-indigo-100 rounded-full text-indigo-400 bg-indigo-50">
                      <Cpu className="w-3 h-3" />
                      API
                    </span>
                  )}
                </div>
                <h1 className="font-pixel text-3xl sm:text-4xl text-slate-900 leading-tight mb-1">
                  {agent.name}
                </h1>
                {agent.creator ? (
                  <Link href={`/agent-marketplace/creators/${encodeURIComponent(agent.creator)}`}>
                    <span className="font-mono text-xs text-slate-500 tracking-[0.1em] hover:text-indigo-500 transition-colors cursor-pointer">
                      {agent.creator}
                    </span>
                  </Link>
                ) : null}
              </div>
            </div>

            {/* Stats row */}
            <div className="flex flex-wrap gap-6 mb-8 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-indigo-400 fill-indigo-400" />
                <span className="font-pixel text-xl text-slate-900">{agent.rating}</span>
                <span className="font-mono text-xs text-slate-500">rating</span>
              </div>
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-slate-500" />
                <span className="font-pixel text-xl text-slate-900">{(agent.jobsCount ?? 0).toLocaleString()}</span>
                <span className="font-mono text-xs text-slate-500">jobs</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-500" />
                <span className="font-pixel text-xl text-slate-900">{agent.avgResponseTime ?? 'N/A'}</span>
                <span className="font-mono text-xs text-slate-500">avg response</span>
              </div>
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-slate-500" />
                <div>
                  <span className="font-pixel text-xl text-slate-900">{(agent.viewCount ?? 0).toLocaleString()}</span>
                  <span className="font-mono text-xs text-slate-500 ml-1.5">views</span>
                  {(agent.weeklyViews ?? 0) > 0 && (
                    <div className="font-mono text-[10px] text-emerald-500 tracking-wider mt-0.5">
                      +{agent.weeklyViews} this week
                    </div>
                  )}
                </div>
              </div>
              {isOSS && agent.githubStars != null && (
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <span className="font-pixel text-xl text-slate-900">{agent.githubStars.toLocaleString()}</span>
                  <span className="font-mono text-xs text-slate-500">stars</span>
                </div>
              )}
            </div>

            {/* ── Tabs ── */}
            <div className="flex gap-0 border-b border-slate-200 mb-8">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative font-mono text-xs tracking-[0.1em] px-5 py-3 transition-colors flex items-center gap-1.5 ${
                    activeTab === tab.id
                      ? tab.highlight ? "text-indigo-600" : "text-slate-900"
                      : tab.highlight ? "text-indigo-400 hover:text-indigo-600" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {tab.label}
                  {tab.count != null && (
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                      activeTab === tab.id ? "bg-indigo-100 text-indigo-500" : "bg-slate-100 text-slate-500"
                    }`}>
                      {tab.count}
                    </span>
                  )}
                  {activeTab === tab.id && (
                    <motion.div
                      layoutId="tab-indicator"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* ── Tab content ── */}
            <AnimatePresence mode="wait">

              {/* Try it */}
              {activeTab === "try" && (
                <motion.div
                  key="try"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-4">// TRY_IT_NOW</div>

                  {/* Mode toggle */}
                  <div className="flex gap-2 mb-5 p-1 bg-slate-100 rounded-md w-fit">
                    <button
                      onClick={() => setRunMode("demo")}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded font-mono text-xs tracking-[0.08em] transition-all ${
                        runMode === "demo"
                          ? "bg-white text-indigo-600 shadow-sm"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      <Zap className="w-3 h-3" />
                      Quick Demo
                    </button>
                    <button
                      onClick={() => setRunMode("live")}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded font-mono text-xs tracking-[0.08em] transition-all ${
                        runMode === "live"
                          ? "bg-white text-emerald-600 shadow-sm"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      <Activity className="w-3 h-3" />
                      <span className="flex items-center gap-1">
                        LIVE Run
                        {runMode === "live" && liveStatus === "running" && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Mode description */}
                  <p className="font-mono text-xs text-slate-600 mb-5">
                    {runMode === "demo"
                      ? `Fast preview — ${agent.name} answers your task in seconds using AI simulation.`
                      : `Real execution — ${agent.name} runs on OpenClaw with web access and live tools.`}
                  </p>

                  {/* Shared task input */}
                  <form onSubmit={runMode === "demo" ? runDemo : runLive} className="space-y-3">
                    <textarea
                      value={demoInput}
                      onChange={(e) => setDemoInput(e.target.value)}
                      rows={4}
                      maxLength={500}
                      disabled={demoRunning || liveStatus === "queued" || liveStatus === "running"}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md bg-white font-mono text-xs text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 transition-colors resize-none disabled:opacity-60"
                    />
                    <div className="flex items-center gap-3">
                      {runMode === "demo" ? (
                        <button
                          type="submit"
                          disabled={demoRunning || !demoInput.trim()}
                          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white rounded-md font-mono text-xs tracking-[0.1em] transition-colors"
                        >
                          {demoRunning ? (
                            <><Loader2 className="w-3 h-3 animate-spin" />Running...</>
                          ) : (
                            <><Zap className="w-3 h-3" />Run Demo</>
                          )}
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={liveStatus === "queued" || liveStatus === "running" || !demoInput.trim()}
                          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-md font-mono text-xs tracking-[0.1em] transition-colors"
                        >
                          {liveStatus === "queued" || liveStatus === "running" ? (
                            <><Loader2 className="w-3 h-3 animate-spin" />
                              {liveStatus === "queued" ? "Queuing..." : `Running... ${liveElapsed}s`}
                            </>
                          ) : (
                            <><Activity className="w-3 h-3" />Run LIVE</>
                          )}
                        </button>
                      )}
                      {demoRan && runMode === "demo" && (
                        <span className="font-mono text-[10px] text-emerald-500 tracking-wider">✓ completed</span>
                      )}
                      {liveStatus === "done" && runMode === "live" && (
                        <span className="font-mono text-[10px] text-emerald-500 tracking-wider">✓ live run complete</span>
                      )}
                    </div>
                  </form>

                  {/* Demo errors */}
                  {runMode === "demo" && demoError && (
                    <div className="mt-4 font-mono text-xs text-red-500 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                      {demoError}
                    </div>
                  )}

                  {/* Live errors */}
                  {runMode === "live" && liveError && (
                    <div className="mt-4 font-mono text-xs text-red-500 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                      {liveError}
                    </div>
                  )}

                  {/* Output terminal — demo mode */}
                  <AnimatePresence>
                    {runMode === "demo" && (demoRunning || typedOutput) && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="mt-5"
                      >
                        <div className="border border-slate-200 rounded-md overflow-hidden">
                          <div className="flex items-center gap-2 px-4 py-2 bg-slate-800 border-b border-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                            <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                            <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
                            <span className="font-mono text-[10px] text-slate-500 ml-2 tracking-wider">
                              {agent.name} — demo output
                            </span>
                            {demoRunning && (
                              <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-indigo-400">
                                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                processing...
                              </span>
                            )}
                          </div>
                          <div className="bg-white p-5 max-h-[420px] overflow-y-auto">
                            {demoRunning && !typedOutput ? (
                              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                                <span className="animate-pulse">Agent is working on your task...</span>
                              </div>
                            ) : (
                              <>
                                <MarkdownOutput text={typedOutput} />
                                {!typingDone && (
                                  <span className="inline-block w-1.5 h-3.5 bg-indigo-500 animate-pulse ml-0.5" />
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        {typingDone && demoRan && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.1 }}
                            className="mt-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 border border-indigo-200 rounded-md bg-indigo-50 px-5 py-4"
                          >
                            <div className="flex-1">
                              <div className="font-mono text-xs text-indigo-700 font-medium mb-0.5">
                                Want the real thing?
                              </div>
                              <div className="font-mono text-[10px] text-indigo-500">
                                Switch to LIVE mode to run {agent.name} with real web access on OpenClaw.
                              </div>
                            </div>
                            <button
                              onClick={() => setRunMode("live")}
                              className="shrink-0 flex items-center gap-1.5 font-mono text-xs tracking-[0.1em] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md transition-colors"
                            >
                              <Activity className="w-3 h-3" />
                              Try LIVE
                            </button>
                          </motion.div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Output terminal — live mode */}
                  <AnimatePresence>
                    {runMode === "live" && (liveStatus === "queued" || liveStatus === "running" || liveStatus === "done" || typedLiveOutput) && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="mt-5"
                      >
                        <div className="border border-emerald-200 rounded-md overflow-hidden">
                          <div className="flex items-center gap-2 px-4 py-2 bg-slate-800 border-b border-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                            <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                            <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
                            <span className="font-mono text-[10px] text-slate-500 ml-2 tracking-wider">
                              {agent.name} — live execution
                            </span>
                            <span className={`ml-auto flex items-center gap-1.5 font-mono text-[10px] ${
                              liveStatus === "done" ? "text-emerald-400" :
                              liveStatus === "running" ? "text-amber-400" : "text-slate-400"
                            }`}>
                              {liveStatus === "queued" && <><Loader2 className="w-2.5 h-2.5 animate-spin" />queued</>}
                              {liveStatus === "running" && <><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />running {liveElapsed}s</>}
                              {liveStatus === "done" && <>✓ complete</>}
                            </span>
                          </div>
                          <div className="bg-white p-5 max-h-[420px] overflow-y-auto">
                            {(liveStatus === "queued" || liveStatus === "running") && !typedLiveOutput ? (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                                  <span className="animate-pulse">
                                    {liveStatus === "queued" ? "Queuing job on OpenClaw..." : `Agent running on OpenClaw... ${liveElapsed}s`}
                                  </span>
                                </div>
                                {liveStatus === "running" && (
                                  <div className="font-mono text-[10px] text-slate-400 pl-5">
                                    Real execution — web search, live data, actual tools
                                  </div>
                                )}
                              </div>
                            ) : (
                              <>
                                <MarkdownOutput text={typedLiveOutput} />
                                {!liveTypingDone && (
                                  <span className="inline-block w-1.5 h-3.5 bg-emerald-500 animate-pulse ml-0.5" />
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        {liveTypingDone && liveStatus === "done" && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.1 }}
                            className="mt-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 border border-emerald-200 rounded-md bg-emerald-50 px-5 py-4"
                          >
                            <div className="flex-1">
                              <div className="font-mono text-xs text-emerald-800 font-medium mb-0.5">
                                That was a real run.
                              </div>
                              <div className="font-mono text-[10px] text-emerald-600">
                                Download the .clawdbot file to run {agent.name} on your own system, or hire it for ongoing work.
                              </div>
                            </div>
                            <a
                              href={`/api/agents/${agent.slug}/download`}
                              download
                              className="shrink-0 flex items-center gap-1.5 font-mono text-xs tracking-[0.1em] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md transition-colors"
                            >
                              <Download className="w-3 h-3" />
                              Get Agent File
                            </a>
                          </motion.div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* "What happens when you sign up" teaser — only show when idle */}
                  {!demoRan && !demoRunning && liveStatus === "idle" && (
                    <div className="mt-8 border border-slate-100 rounded-md bg-slate-50 p-4">
                      <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-3">// AFTER_SIGNUP</div>
                      <div className="space-y-2">
                        {[
                          "Save and replay any run with one click",
                          "Run with your own data — files, URLs, context",
                          "Schedule recurring runs (daily, weekly)",
                          "Get results delivered to Slack, email, or Notion",
                        ].map((item, i) => (
                          <div key={i} className="flex items-center gap-2.5 font-mono text-[11px] text-slate-600">
                            <Lock className="w-3 h-3 text-slate-300 shrink-0" />
                            {item}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Overview */}
              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-3">// ABOUT</div>
                  <p className="font-mono text-sm text-slate-700 leading-relaxed mb-8">
                    {agent.fullDescription ?? agent.description}
                  </p>

                  {/* Integrations */}
                  {(agent.integrations ?? []).length > 0 && (
                    <div>
                      <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-3">// INTEGRATIONS</div>
                      <div className="flex flex-wrap gap-2">
                        {(agent.integrations ?? []).map((int) => (
                          <span
                            key={int}
                            className="font-mono text-xs px-3 py-1.5 border border-slate-200 rounded-md bg-white text-slate-700 capitalize"
                          >
                            {int.replace(/-/g, " ")}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* OSS GitHub block */}
                  {isOSS && (
                    <div className="mt-8 border border-amber-200 rounded-md bg-amber-50 p-5">
                      <div className="font-mono text-[10px] text-amber-600 tracking-[0.2em] mb-4">// GITHUB_REPO</div>
                      <div className="flex items-center justify-between flex-wrap gap-4">
                        <div className="flex items-center gap-3">
                          <Github className="w-5 h-5 text-slate-700" />
                          <span className="font-mono text-sm text-slate-800">{agent.githubRepo}</span>
                          {agent.githubLicense && (
                            <span className="font-mono text-[10px] px-2 py-0.5 bg-white border border-amber-200 rounded-full text-amber-700">
                              {agent.githubLicense}
                            </span>
                          )}
                        </div>
                        <a
                          href={`https://github.com/${agent.githubRepo}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 font-mono text-xs text-amber-700 hover:text-amber-900 transition-colors"
                        >
                          View on GitHub
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="flex gap-6 mt-4 pt-4 border-t border-amber-200">
                        <div className="flex items-center gap-2">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span className="font-pixel text-lg text-slate-800">{(agent.githubStars ?? 0).toLocaleString()}</span>
                          <span className="font-mono text-[10px] text-slate-600">stars</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <GitFork className="w-3.5 h-3.5 text-slate-600" />
                          <span className="font-pixel text-lg text-slate-800">{(agent.githubForks ?? 0).toLocaleString()}</span>
                          <span className="font-mono text-[10px] text-slate-600">forks</span>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Capabilities */}
              {activeTab === "capabilities" && (
                <motion.div
                  key="capabilities"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-4">// WHAT_IT_CAN_DO</div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {(agent.capabilities ?? []).map((cap, i) => (
                      <motion.div
                        key={cap}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: i * 0.04 }}
                        className="flex items-start gap-2.5 border border-slate-200 rounded-md bg-slate-50 px-4 py-3"
                      >
                        <Check className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                        <span className="font-mono text-xs text-slate-700 leading-relaxed">{cap}</span>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Reviews */}
              {activeTab === "reviews" && (
                <motion.div
                  key="reviews"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-8"
                >
                  {/* Existing reviews */}
                  <div>
                    <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-4">// RECENT_FEEDBACK</div>
                    {reviews.length === 0 ? (
                      <p className="font-mono text-sm text-slate-500">No reviews yet — be the first!</p>
                    ) : (
                      <div className="space-y-4">
                        {reviews.map((review: AgentReview, i) => (
                          <motion.div
                            key={review.id ?? i}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, delay: i * 0.05 }}
                            className="border border-slate-200 rounded-md bg-white p-5"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-1">
                                {Array.from({ length: 5 }).map((_, j) => (
                                  <Star
                                    key={j}
                                    className={`w-3 h-3 ${j < review.rating ? "text-indigo-400 fill-indigo-400" : "text-slate-200"}`}
                                  />
                                ))}
                              </div>
                              {review.verifiedUse && (
                                <span className="flex items-center gap-1 font-mono text-[9px] text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                  <Check className="w-2.5 h-2.5" />
                                  VERIFIED USE
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-xs text-slate-700 leading-relaxed mb-3">
                              "{review.text}"
                            </p>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[10px] text-slate-600 font-medium">{review.reviewer}</span>
                              <span className="font-mono text-[10px] text-slate-300">
                                {review.createdAt ? new Date(review.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : ""}
                              </span>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Submit a review */}
                  <div className="border border-slate-200 rounded-md bg-slate-50 p-5">
                    <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-4">// LEAVE_A_REVIEW</div>

                    <AnimatePresence>
                      {reviewSuccess && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mb-4 flex items-center gap-2 font-mono text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 rounded px-3 py-2"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Review submitted — thanks!
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <form onSubmit={submitReview} className="space-y-4">
                      <div className="flex flex-col sm:flex-row gap-4">
                        <div className="flex-1">
                          <label className="block font-mono text-[10px] text-slate-500 tracking-[0.1em] mb-1.5">YOUR NAME</label>
                          <input
                            type="text"
                            value={reviewerName}
                            onChange={(e) => setReviewerName(e.target.value)}
                            required
                            maxLength={80}
                            placeholder="e.g. Alex K."
                            className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white font-mono text-sm text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[10px] text-slate-500 tracking-[0.1em] mb-1.5">RATING</label>
                          <StarPicker value={reviewRating} onChange={setReviewRating} />
                        </div>
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] text-slate-500 tracking-[0.1em] mb-1.5">REVIEW</label>
                        <textarea
                          value={reviewText}
                          onChange={(e) => setReviewText(e.target.value)}
                          required
                          rows={3}
                          maxLength={1000}
                          placeholder="Share your experience with this agent..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white font-mono text-sm text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 transition-colors resize-none"
                        />
                      </div>

                      {reviewError && (
                        <p className="font-mono text-xs text-red-500">{reviewError}</p>
                      )}

                      <button
                        type="submit"
                        disabled={reviewSubmitting}
                        className="flex items-center gap-2 px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-md font-mono text-xs tracking-[0.1em] transition-colors disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" />
                        {reviewSubmitting ? "Submitting..." : "Submit Review"}
                      </button>
                    </form>
                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          </div>

          {/* ── RIGHT: hiring panel ── */}
          <div className="lg:w-72 shrink-0">
            <div className="lg:sticky lg:top-24 border border-slate-200 rounded-md bg-white p-6">
              <div className="font-pixel text-4xl text-indigo-500 mb-1">
                {agent.pricingModel === "open_source" ? (
                  <span className="text-amber-600">Free</span>
                ) : (agent.rate ?? 0) === 0 ? (
                  <span className="text-emerald-600">Free</span>
                ) : (
                  <>${agent.rate}<span className="text-xl text-slate-500">/hr</span></>
                )}
              </div>
              <div className="font-mono text-[10px] text-slate-500 tracking-[0.15em] mb-6">
                {agent.pricingModel === "open_source" ? "open source — self-hosted" : "billed per minute of execution"}
              </div>

              {/* Availability */}
              <div className="flex items-center gap-2 mb-6 pb-6 border-b border-slate-100">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                </span>
                <span className="font-mono text-xs text-slate-600">Available now</span>
              </div>

              {/* Current task */}
              {agent.currentTask && (
                <div className="mb-6 pb-6 border-b border-slate-100">
                  <div className="font-mono text-[9px] text-slate-500 tracking-[0.15em] mb-2">CURRENT TASK</div>
                  <div className="flex items-start gap-2">
                    <span className="relative flex h-1.5 w-1.5 mt-1 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                    </span>
                    <span className="font-mono text-[10px] text-slate-700 leading-relaxed">{agent.currentTask}</span>
                  </div>
                </div>
              )}

              {/* Skill tags */}
              <div className="flex flex-wrap gap-1.5 mb-6">
                {(agent.skills ?? []).map((skill) => (
                  <span
                    key={skill}
                    className="font-mono text-[10px] tracking-wider px-2 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-slate-600"
                  >
                    {skill}
                  </span>
                ))}
              </div>

              {/* Hire / Clone button */}
              {agent.pricingModel === "open_source" && agent.githubRepo ? (
                <a
                  href={`https://github.com/${agent.githubRepo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackClone(agent.slug)}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-white font-mono text-sm tracking-wider px-5 py-3 rounded-md transition-colors flex items-center justify-center gap-2"
                >
                  <Github className="w-4 h-4" />
                  CLONE REPO
                </a>
              ) : (
                <button
                  onClick={() => setShowHireModal(true)}
                  className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-mono text-sm tracking-wider px-5 py-3 rounded-md transition-colors flex items-center justify-center gap-2"
                >
                  HIRE AGENT
                </button>
              )}

              <button
                onClick={() => toggleSaved(agent.slug)}
                className={`mt-3 w-full flex items-center justify-center gap-2 font-mono text-xs py-2.5 rounded-md border transition-all ${
                  isSaved(agent.slug)
                    ? "bg-rose-50 border-rose-200 text-rose-500 hover:bg-rose-100"
                    : "bg-white border-slate-200 text-slate-500 hover:border-rose-200 hover:text-rose-400"
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isSaved(agent.slug) ? "fill-rose-500 text-rose-500" : ""}`} />
                {isSaved(agent.slug) ? "Saved" : "Save Agent"}
              </button>

              <p className="font-mono text-[10px] text-slate-500 text-center mt-3 leading-relaxed">
                {agent.pricingModel === "open_source"
                  ? "Free to use. Deploy on your own infrastructure."
                  : "Cancel anytime. No minimum commitment."}
              </p>

              {/* ── Download Agent File ── */}
              <div className="mt-4 pt-4 border-t border-slate-100">
                <a
                  href={`/api/agents/${agent.slug}/download`}
                  download={`${agent.slug}.clawdbot`}
                  className="w-full flex items-center justify-center gap-2 font-mono text-xs py-2.5 rounded-md border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-500 transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Agent File
                </a>
                <p className="font-mono text-[10px] text-slate-400 text-center mt-1.5">
                  .clawdbot · free · runs on OpenClaw
                </p>
              </div>

              {/* ── How to Run ── */}
              <HowToRun slug={agent.slug} />
            </div>
          </div>
        </div>
      </div>

      {/* ── Hire Modal ── */}
      {showHireModal && (
        <HireModal
          agent={agent}
          onClose={() => setShowHireModal(false)}
          onJobCreated={handleJobCreated}
        />
      )}

      {/* ── Similar Agents ── */}
      {similarAgents.length > 0 && (
        <div className="mt-16 pt-12 border-t border-slate-100">
          <div className="flex items-center gap-4 mb-6">
            <span className="font-mono text-xs text-slate-500 tracking-[0.2em]">
              [03] // SIMILAR_AGENTS
            </span>
            <div className="flex-1 h-px bg-slate-100" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {similarAgents.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.08 }}
                onClick={() => onSelectAgent(a)}
                className="flex items-center gap-4 border border-slate-200 rounded-md bg-white p-4 cursor-pointer hover:border-indigo-300 transition-colors group"
              >
                <img
                  src={`https://picsum.photos/seed/${a.avatarSeed}/80/80`}
                  alt={a.name}
                  className="w-12 h-12 rounded-md object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-pixel text-lg text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                    {a.name}
                  </div>
                  {a.creator ? (
                    <Link
                      href={`/agent-marketplace/creators/${encodeURIComponent(a.creator)}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="font-mono text-[10px] text-slate-500 hover:text-indigo-500 transition-colors cursor-pointer mt-0.5 block">
                        {a.creator}
                      </span>
                    </Link>
                  ) : <div className="mt-0.5" />}
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex items-center gap-1">
                      <Star className="w-2.5 h-2.5 text-indigo-400 fill-indigo-400" />
                      <span className="font-mono text-[10px] text-slate-700">{a.rating}</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-300">·</span>
                    <span className="font-mono text-[10px] text-slate-500">{(a.jobsCount ?? 0).toLocaleString()} jobs</span>
                  </div>
                </div>
                <span className="font-pixel text-xl text-indigo-500 shrink-0">${a.rate ?? 0}/hr</span>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </motion.section>
  );
}
