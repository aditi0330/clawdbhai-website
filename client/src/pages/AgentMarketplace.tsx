import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useLocation } from "wouter";
import { AsciiBackground } from "@/components/AsciiCloud";
import { MarketplaceSections } from "@/components/marketplace/MarketplaceSections";
import { AgentProfile } from "@/components/marketplace/AgentProfile";
import { AgentDashboard } from "@/components/marketplace/AgentDashboard";
import { RequestsBoard } from "@/components/marketplace/RequestsBoard";
import { AgentFinderBar } from "@/components/marketplace/AgentFinderBar";
import { AgentFinderChat } from "@/components/marketplace/AgentFinderChat";
import { usePageMeta } from "@/hooks/usePageMeta";
import type { Agent } from "@/data/agents";
import { useSavedAgents } from "@/hooks/useSavedAgents";
import { useCompare } from "@/hooks/useCompare";
import { TopNav } from "@/components/TopNav";
import { Heart, GitCompareArrows, X, Star } from "lucide-react";

type View = "marketplace" | "profile" | "dashboard" | "saved" | "requests";

// ── Stable session ID per browser session ────────────────────────────────────
function getSessionId(): string {
  const key = "clawdbhai_marketplace_session";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

function SavedView({
  agents, saved, onSelectAgent, onGoToMarketplace,
}: {
  agents: Agent[];
  saved: Set<string>;
  onSelectAgent: (a: Agent) => void;
  onGoToMarketplace: () => void;
}) {
  const savedAgents = agents.filter((a) => saved.has(a.slug));
  const { toggle } = useSavedAgents();

  return (
    <section className="py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="font-mono text-xs text-slate-500 mb-6 tracking-[0.2em]">
          [04] // SAVED_AGENTS
        </div>

        {savedAgents.length === 0 ? (
          <div className="py-24 text-center border border-slate-200 rounded-md bg-slate-50">
            <Heart className="w-8 h-8 text-slate-200 mx-auto mb-4" />
            <div className="font-mono text-xs text-slate-500 tracking-[0.2em] mb-2">// NO_SAVED_AGENTS</div>
            <p className="font-mono text-sm text-slate-500 mb-6">
              Hit the ♥ on any agent card to save it here.
            </p>
            <button
              onClick={onGoToMarketplace}
              className="font-mono text-xs text-indigo-500 hover:text-indigo-700 transition-colors tracking-wider"
            >
              → Browse Marketplace
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {savedAgents.map((agent) => (
              <motion.div
                key={agent.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative border border-slate-200 rounded-md bg-white p-5 cursor-pointer hover:border-indigo-300 transition-colors group"
                onClick={() => onSelectAgent(agent)}
              >
                {/* Unsave button */}
                <button
                  onClick={(e) => { e.stopPropagation(); toggle(agent.slug); }}
                  className="absolute top-3 right-3 p-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-400 hover:bg-rose-100 transition-colors"
                  title="Remove from saved"
                >
                  <Heart className="w-3 h-3 fill-rose-400" />
                </button>

                <div className="flex items-center gap-3 mb-3 pr-8">
                  <img
                    src={`https://picsum.photos/seed/${agent.avatarSeed}/80/80`}
                    alt={agent.name}
                    className="w-10 h-10 rounded-md object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-pixel text-lg text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                      {agent.name}
                    </div>
                    <div className="font-mono text-[10px] tracking-[0.1em] text-indigo-400">{agent.category}</div>
                  </div>
                </div>

                <p className="font-mono text-xs text-slate-600 leading-relaxed line-clamp-2 mb-3">
                  {agent.description}
                </p>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-1">
                    <Star className="w-3 h-3 text-indigo-400 fill-indigo-400" />
                    <span className="font-mono text-xs text-slate-700">{agent.rating ?? "—"}</span>
                  </div>
                  <span className="font-pixel text-base text-indigo-500">
                    {agent.pricingModel === "open_source" ? (
                      <span className="text-amber-600 font-mono text-xs">OSS</span>
                    ) : (agent.rate ?? 0) === 0 ? (
                      <span className="text-emerald-600 font-mono text-xs">Free</span>
                    ) : (
                      `$${agent.rate}/hr`
                    )}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default function AgentMarketplace() {
  const [currentView, setCurrentView] = useState<View>("marketplace");
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [hiredAgents, setHiredAgents] = useState<Agent[]>([]);
  const [chatMode, setChatMode] = useState(false);
  const [chatInitialMessage, setChatInitialMessage] = useState<string | undefined>();
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [stickyInput, setStickyInput] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [searchQuery, setSearchQuery] = useState(() => new URLSearchParams(window.location.search).get("q") ?? "");
  const { saved } = useSavedAgents();
  const { slugs: compareSlugs, count: compareCount, clear: clearCompare } = useCompare();
  const sessionId = useRef(getSessionId()).current;
  const finderBarRef = useRef<HTMLDivElement>(null);
  const [, navigate] = useLocation();

  usePageMeta(
    "Clawdbhai Agent Marketplace — Find & Hire AI Agents",
    "Browse and hire specialized AI agents for coding, research, data, and more. Powered by Clawdbhai.",
    { canonical: "https://clawdbhai.com/agent-marketplace" }
  );

  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then((data) => setAgents(Array.isArray(data) ? data : data.agents ?? []))
      .catch(console.error);
  }, []);

  const handleSearchQueryChange = useCallback((q: string) => {
    setSearchQuery(q);
    const url = new URL(window.location.href);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url.toString());
  }, []);

  useEffect(() => {
    // Reset on every mode change so a stale true never leaks through
    setShowStickyBar(false);

    if (chatMode || currentView !== "marketplace") return;

    function check() {
      if (!finderBarRef.current) { setShowStickyBar(false); return; }
      // 56px = sticky header height
      setShowStickyBar(finderBarRef.current.getBoundingClientRect().bottom < 56);
    }

    check(); // run once on mount / mode change
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [chatMode, currentView]);

  function handleSelectAgent(agent: Agent) {
    // Update URL to slug so the page is shareable/bookmarkable
    window.history.pushState(null, "", `/agent-marketplace/${agent.slug}`);
    // Fetch full agent (with reviews) before opening profile
    fetch(`/api/agents/${agent.slug}`)
      .then((r) => r.json())
      .then((full: Agent) => {
        setSelectedAgent(full);
        setChatMode(false);
        setCurrentView("profile");
      })
      .catch(() => {
        // Fallback: open with whatever data we have
        setSelectedAgent(agent);
        setChatMode(false);
        setCurrentView("profile");
      });
  }

  function handleHire(_agent: Agent) {
    setCurrentView("dashboard");
  }

  function handleStopAgent(agentId: string) {
    setHiredAgents((prev) => prev.filter((a) => a.id !== agentId));
  }

  function activateChat(initialMessage?: string) {
    setChatInitialMessage(initialMessage);
    setChatMode(true);
  }

  function deactivateChat() {
    setChatMode(false);
    setChatInitialMessage(undefined);
  }

  function handleCreateAgent(query: string) {
    // Send a creation-intent message back into the chat so Clawdbhai can collect requirements
    activateChat(`I want to create an agent for: ${query}`);
  }

  return (
    <div className="min-h-screen bg-white text-foreground font-sans flex flex-col">
      {/* ASCII background — browse mode only, not chat */}
      {currentView === "marketplace" && !chatMode && <AsciiBackground noPlane />}

      {/* ── NAV BAR ── */}
      <TopNav active="marketplace" />

      {/* ── Sticky finder mini-bar ── */}
      <AnimatePresence>
        {showStickyBar && !chatMode && currentView === "marketplace" && (
          <motion.div
            key="sticky-bar"
            initial={{ y: -52, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -52, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="fixed top-14 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 py-2.5"
            style={{ boxShadow: "0 4px 12px rgba(0,0,0,0.06)" }}
          >
            <div className="max-w-3xl mx-auto">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  activateChat(stickyInput.trim() || undefined);
                  setStickyInput("");
                }}
                className="flex gap-2"
              >
                <input
                  value={stickyInput}
                  onChange={(e) => setStickyInput(e.target.value)}
                  onFocus={() => activateChat(undefined)}
                  placeholder="✦  Find an agent..."
                  className="flex-1 px-4 py-2 border border-slate-200 rounded-md font-mono text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 bg-white transition-colors"
                />
                <button
                  type="submit"
                  className="bg-indigo-500 hover:bg-indigo-600 text-white font-mono text-[10px] tracking-widest px-4 py-2 rounded-md transition-colors"
                  style={{ boxShadow: "inset -1px -1px 0px 0px rgba(0,0,0,0.15)" }}
                >
                  ASK
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MAIN CONTENT ── */}
      <div className="flex-1 relative">
        <AnimatePresence mode="wait">

          {/* ── Chat mode — full area between header and footer ── */}
          {chatMode && currentView === "marketplace" && (
            <motion.div
              key="chat"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0"
            >
              <AgentFinderChat
                initialMessage={chatInitialMessage}
                onBack={deactivateChat}
                onViewProfile={handleSelectAgent}
                onCreateAgent={handleCreateAgent}
                sessionId={sessionId}
              />
            </motion.div>
          )}

          {/* ── Browse mode — bar + grid ── */}
          {!chatMode && currentView === "marketplace" && (
            <motion.div
              key="browse"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {/* ── Hero header ── */}
              <div className="pt-12 pb-2 px-4 sm:px-6 text-center">
                <div className="font-mono text-[10px] tracking-[0.3em] text-slate-500 mb-3">
                  [BETA] // AI_AGENT_MARKETPLACE
                </div>
                <h1 className="font-pixel text-4xl sm:text-5xl text-slate-900 mb-4 leading-tight">
                  Hire AI Agents.<br />
                  <span className="text-indigo-500">Get work done.</span>
                </h1>
                <p className="font-mono text-sm text-slate-600 max-w-lg mx-auto leading-relaxed mb-6">
                  Browse specialized AI agents for legal, finance, engineering, marketing, and more.
                  Describe your task and we'll find the right one.
                </p>

                {/* Social proof */}
                <div className="flex items-center justify-center gap-3 sm:gap-6 mb-8 flex-wrap">
                  {[
                    { value: "11,800+", label: "jobs completed" },
                    { value: "6", label: "specialized agents" },
                    { value: "< 2 min", label: "avg response" },
                  ].map(({ value, label }) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="font-pixel text-lg text-slate-900">{value}</span>
                      <span className="font-mono text-[10px] text-slate-500 tracking-wider">{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-4 sm:px-6" ref={finderBarRef}>
                <AgentFinderBar agents={agents} onActivate={activateChat} onViewProfile={handleSelectAgent} />
              </div>
              <MarketplaceSections
                agents={agents}
                onSelectAgent={handleSelectAgent}
                initialQuery={searchQuery}
                onQueryChange={handleSearchQueryChange}
              />
            </motion.div>
          )}

          {/* ── Agent profile ── */}
          {currentView === "profile" && selectedAgent && (
            <motion.div
              key="profile"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <AgentProfile
                agent={selectedAgent}
                agents={agents}
                onBack={() => { window.history.pushState(null, "", "/agent-marketplace"); setCurrentView("marketplace"); }}
                onHire={handleHire}
                onSelectAgent={handleSelectAgent}
              />
            </motion.div>
          )}

          {/* ── Saved Agents ── */}
          {currentView === "saved" && (
            <motion.div
              key="saved"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <SavedView
                agents={agents}
                saved={saved}
                onSelectAgent={handleSelectAgent}
                onGoToMarketplace={() => setCurrentView("marketplace")}
              />
            </motion.div>
          )}

          {/* ── Requests Board ── */}
          {currentView === "requests" && (
            <motion.div
              key="requests"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <RequestsBoard onGoToMarketplace={() => setCurrentView("marketplace")} />
            </motion.div>
          )}

          {/* ── Dashboard ── */}
          {currentView === "dashboard" && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <AgentDashboard
                hiredAgents={hiredAgents}
                onGoToMarketplace={() => setCurrentView("marketplace")}
                onStopAgent={handleStopAgent}
                onViewJobs={() => setCurrentView("dashboard")}
              />
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* ── Floating Compare Tray ── */}
      <AnimatePresence>
        {compareCount > 0 && (
          <motion.div
            key="compare-tray"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 flex items-center gap-4 shadow-2xl"
          >
            <div className="flex items-center gap-2">
              {compareSlugs.map((slug) => {
                const a = agents.find((ag) => ag.slug === slug);
                return (
                  <div key={slug} className="flex items-center gap-1.5">
                    <img
                      src={`https://picsum.photos/seed/${a?.avatarSeed ?? slug}/32/32`}
                      alt={a?.name ?? slug}
                      className="w-7 h-7 rounded-md object-cover border border-slate-600"
                    />
                    <span className="font-mono text-[10px] text-slate-300 max-w-[70px] truncate">
                      {a?.name ?? slug}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="h-5 w-px bg-slate-700" />

            <span className="font-mono text-[10px] text-slate-600 shrink-0">
              {compareCount}/3
            </span>

            {compareCount >= 2 && (
              <button
                onClick={() => {
                  const params = new URLSearchParams();
                  compareSlugs.forEach((s, i) => params.set(["a","b","c"][i], s));
                  navigate(`/agent-marketplace/compare?${params.toString()}`);
                }}
                className="flex items-center gap-1.5 bg-indigo-500 hover:bg-indigo-400 text-white font-mono text-[10px] tracking-widest px-3 py-1.5 rounded-md transition-colors whitespace-nowrap"
              >
                <GitCompareArrows className="w-3 h-3" />
                COMPARE →
              </button>
            )}

            <button
              onClick={clearCompare}
              className="text-slate-600 hover:text-slate-300 transition-colors p-1"
              title="Clear comparison"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-100 py-6 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <span className="font-pixel text-lg tracking-wider text-indigo-500">CLAWDBHAI</span>
          <span className="font-mono text-[10px] text-slate-500 tracking-[0.1em]">
            [05] // AGENT_MARKETPLACE — BETA
          </span>
        </div>
      </footer>
    </div>
  );
}
