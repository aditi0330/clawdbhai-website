import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Bot, Loader2, Trash2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { TopNav } from "@/components/TopNav";
import { useSubscription } from "@/hooks/useSubscription";
import type { ModelInfo } from "@/hooks/useSubscription";
import { parseAgentDraft } from "@/lib/parseAgentDraft";
import { AgentDraftCard } from "@/components/marketplace/AgentDraftCard";
import { ModelPicker } from "@/components/chat/ModelPicker";
import { PaywallModal } from "@/components/chat/PaywallModal";
import { AsciiBackground } from "@/components/AsciiCloud";

// ── Types ──────────────────────────────────────────────────────────────────────
interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string | null;
  createdAt: string;
}

type PaywallReason = "usage" | "model";

// ── Model display names ────────────────────────────────────────────────────────
const MODEL_DISPLAY: Record<string, string> = {
  "llama-3.1-8b-instant": "Llama 3.1 8B",
  "openai/gpt-oss-20b":   "GPT-OSS 20B",
  "qwen3-32b":            "Qwen3 32B",
};

// ── Suggested prompts ──────────────────────────────────────────────────────────
const SUGGESTED = [
  "Build an agent that reviews legal contracts for red flags",
  "Create a research agent that finds competitor pricing daily",
  "Make a customer support agent for my SaaS product",
  "Design an agent that monitors my inbox and drafts replies",
];

// ── Avatar ─────────────────────────────────────────────────────────────────────
function UserAvatar({ name, avatarUrl }: { name: string | null; avatarUrl: string | null }) {
  if (avatarUrl) {
    return <img src={avatarUrl} alt={name ?? "You"} className="w-7 h-7 rounded-full object-cover" />;
  }
  return (
    <div className="w-7 h-7 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center">
      <span className="font-pixel text-[10px] text-indigo-500">
        {(name?.[0] ?? "U").toUpperCase()}
      </span>
    </div>
  );
}

// ── Plain text bubble ──────────────────────────────────────────────────────────
function PlainBubble({ content, role, userName, avatarUrl, model }: {
  content: string;
  role: "user" | "assistant";
  userName: string | null;
  avatarUrl: string | null;
  model?: string | null;
}) {
  const isUser = role === "user";
  if (!content) return null;
  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <div className="shrink-0 mt-0.5">
        {isUser ? (
          <UserAvatar name={userName} avatarUrl={avatarUrl} />
        ) : (
          <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center">
            <Bot className="w-3.5 h-3.5 text-indigo-500" />
          </div>
        )}
      </div>
      <div className={`max-w-[75%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
        <div className={`flex items-center gap-2 px-1 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
          <span className="font-mono text-[10px] text-slate-400">
            {isUser ? (userName ?? "You") : "Clawdbot"}
          </span>
          {!isUser && model && (
            <span className="font-mono text-[9px] bg-slate-100 border border-slate-200 text-slate-400 px-1.5 py-0.5 rounded">
              {MODEL_DISPLAY[model] ?? model}
            </span>
          )}
        </div>
        <div className={`rounded-xl px-4 py-3 font-mono text-sm leading-relaxed whitespace-pre-wrap break-words ${
          isUser
            ? "bg-indigo-50 border border-indigo-200 text-indigo-900"
            : "bg-slate-50 border border-slate-200 text-slate-800"
        }`}>
          {content}
        </div>
      </div>
    </div>
  );
}

// ── Message bubble (handles plain text + agent drafts) ─────────────────────────
function MessageBubble({ msg, userName, avatarUrl }: {
  msg: ChatMessage;
  userName: string | null;
  avatarUrl: string | null;
}) {
  const isUser = msg.role === "user";

  if (isUser) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <PlainBubble content={msg.content} role="user" userName={userName} avatarUrl={avatarUrl} />
      </motion.div>
    );
  }

  const parsed = parseAgentDraft(msg.content);

  if (parsed.type === "agent_draft" && parsed.draft) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex flex-col gap-3"
      >
        {parsed.preText && (
          <PlainBubble content={parsed.preText} role="assistant" userName={userName} avatarUrl={avatarUrl} model={msg.model} />
        )}
        <AgentDraftCard draft={parsed.draft} />
        {parsed.postText && (
          <PlainBubble content={parsed.postText} role="assistant" userName={userName} avatarUrl={avatarUrl} model={msg.model} />
        )}
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <PlainBubble content={msg.content} role="assistant" userName={userName} avatarUrl={avatarUrl} model={msg.model} />
    </motion.div>
  );
}

// ── Typing indicator ────────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      className="flex gap-3 items-start"
    >
      <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0 mt-0.5">
        <Bot className="w-3.5 h-3.5 text-indigo-500" />
      </div>
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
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
  );
}

// ── Default models for fallback before subscription loads ─────────────────────
const DEFAULT_MODELS: ModelInfo[] = [
  {
    id: "llama-3.1-8b-instant",
    displayName: "Llama 3.1 8B",
    provider: "Meta",
    description: "Fast and efficient — great for most tasks",
    speed: "fast",
    minPlan: "free",
    locked: false,
  },
  {
    id: "openai/gpt-oss-20b",
    displayName: "GPT-OSS 20B",
    provider: "OpenAI",
    description: "More capable, better reasoning",
    speed: "medium",
    minPlan: "plus",
    locked: true,
  },
  {
    id: "qwen3-32b",
    displayName: "Qwen3 32B",
    provider: "Alibaba",
    description: "Most powerful, best for complex tasks",
    speed: "powerful",
    minPlan: "pro",
    locked: true,
  },
];

// ── Main ────────────────────────────────────────────────────────────────────────
export default function Dashboard() {
  usePageMeta("Dashboard — Clawdbhai", "Your personal Clawdbot", { noindex: true });

  const { user, logout, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { data: subscription, loading: subLoading, refresh: refreshSub, upgrade } = useSubscription();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput]       = useState("");
  const [thinking, setThinking] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [clearConfirm, setClearConfirm]     = useState(false);

  const [selectedModel, setSelectedModel] = useState("llama-3.1-8b-instant");

  const [showPaywall, setShowPaywall]           = useState(false);
  const [paywallReason, setPaywallReason]       = useState<PaywallReason>("usage");
  const [paywallTargetModel, setPaywallTargetModel] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLTextAreaElement>(null);
  const heroInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!authLoading && !user) navigate("/landing");
  }, [user, authLoading, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prompt = params.get("prompt");
    if (prompt) {
      setInput(decodeURIComponent(prompt));
      window.history.replaceState({}, "", "/dashboard");
      inputRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!subscription) return;
    const available = subscription.plan.models;
    if (!available.includes(selectedModel)) {
      setSelectedModel(available[available.length - 1]);
    }
  }, [subscription]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/dashboard/history", { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error(`history ${r.status}`);
        return r.json();
      })
      .then((data: unknown) => {
        setMessages(Array.isArray(data) ? data : []);
        setHistoryLoading(false);
      })
      .catch(() => {
        setMessages([]);
        setHistoryLoading(false);
      });
  }, [user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    setInput("");
    setThinking(true);

    const tempId = crypto.randomUUID();
    setMessages((prev) => [...prev, {
      id: tempId, role: "user", content: trimmed, createdAt: new Date().toISOString(),
    }]);

    try {
      const response = await fetch("/api/dashboard/chat", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Accept": "text/event-stream" },
        body: JSON.stringify({ message: trimmed, model: selectedModel }),
      });

      if (!response.ok) {
        const contentType = response.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
          const err = await response.json();
          const code = err.code as string | undefined;
          if (code === "UPGRADE_REQUIRED" || code === "USAGE_EXHAUSTED") {
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            setPaywallReason(code === "USAGE_EXHAUSTED" ? "usage" : "model");
            setPaywallTargetModel(code === "UPGRADE_REQUIRED" ? selectedModel : null);
            setShowPaywall(true);
            setThinking(false);
            return;
          }
          setMessages((prev) => [
            ...prev.filter((m) => m.id !== tempId),
            { id: crypto.randomUUID(), role: "assistant", content: `Error: ${err.error ?? err.message ?? "Something went wrong"}`, createdAt: new Date().toISOString() },
          ]);
          setThinking(false);
          return;
        }
      }

      if (!response.body) throw new Error("No response body");

      const reader  = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer    = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          let currentEvent = "";
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEvent = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                if (currentEvent === "user_message") {
                  setMessages((prev) => prev.map((m) => m.id === tempId ? { ...data, role: "user" as const } : m));
                } else if (currentEvent === "done") {
                  setMessages((prev) => [...prev, { ...data, role: "assistant" as const, model: data.model ?? selectedModel }]);
                  setThinking(false);
                  refreshSub();
                } else if (currentEvent === "error") {
                  const code = data.code as string | undefined;
                  if (code === "UPGRADE_REQUIRED" || code === "USAGE_EXHAUSTED") {
                    setMessages((prev) => prev.filter((m) => m.id !== tempId));
                    setPaywallReason(code === "USAGE_EXHAUSTED" ? "usage" : "model");
                    setPaywallTargetModel(null);
                    setShowPaywall(true);
                  } else {
                    setMessages((prev) => [...prev, {
                      id: crypto.randomUUID(), role: "assistant" as const,
                      content: `Sorry, something went wrong: ${data.message}`,
                      createdAt: new Date().toISOString(),
                    }]);
                  }
                  setThinking(false);
                }
              } catch (e) { console.error("[Dashboard] SSE parse error", e); }
            }
          }
        }
      } finally {
        reader.cancel().catch(() => {});
      }
    } catch {
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        { id: crypto.randomUUID(), role: "assistant" as const, content: "Connection error. Please try again.", createdAt: new Date().toISOString() },
      ]);
      setThinking(false);
    }
  }, [thinking, selectedModel, refreshSub]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
  };

  const clearHistory = async () => {
    await fetch("/api/dashboard/history", { method: "DELETE", credentials: "include" });
    setMessages([]);
    setClearConfirm(false);
  };

  const handleLockedModelClick = (model: ModelInfo) => {
    setPaywallReason("model");
    setPaywallTargetModel(model.displayName);
    setShowPaywall(true);
  };

  const handleUpgrade = async (planId: string): Promise<boolean> => upgrade(planId);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  const isEmpty = !historyLoading && messages.length === 0;
  const models  = subscription?.allModels ?? DEFAULT_MODELS;

  return (
    <div className="min-h-screen bg-white flex flex-col">

      <TopNav active="dashboard" />

      {/* ── Main area ─────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">

        {/* ── Sub-bar: usage + mode toggle + model picker + clear history ── */}
        <div className="border-b border-slate-100 px-4 sm:px-6 py-2 flex items-center justify-between gap-2 max-w-6xl mx-auto w-full">
          {/* Left: usage pill */}
          {subscription?.usage ? (
            <div className="flex items-center gap-1.5">
              <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-400 transition-all"
                  style={{ width: `${Math.min(100, (subscription.usage.messagesUsed / subscription.usage.messagesLimit) * 100)}%` }}
                />
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                {subscription.usage.messagesUsed}/{subscription.usage.messagesLimit}
                <span className="text-slate-300 ml-1">·</span>
                <span className="ml-1">{subscription.usage.periodType === "day" ? "daily" : "monthly"}</span>
              </span>
            </div>
          ) : <div />}

          {/* Right: model picker + clear */}
          <div className="flex items-center gap-2">
            <ModelPicker
              models={models}
              selectedModel={selectedModel}
              onSelect={setSelectedModel}
              onLockedClick={handleLockedModelClick}
              disabled={thinking}
            />
            {clearConfirm ? (
              <div className="flex items-center gap-2 ml-1">
                <span className="font-mono text-[10px] text-slate-500">Clear?</span>
                <button onClick={clearHistory} className="font-mono text-[10px] text-rose-500 hover:text-rose-600 transition-colors">Yes</button>
                <button onClick={() => setClearConfirm(false)} className="font-mono text-[10px] text-slate-400 hover:text-slate-600 transition-colors">No</button>
              </div>
            ) : (
              <button
                onClick={() => setClearConfirm(true)}
                className="text-slate-300 hover:text-slate-500 transition-colors"
                title="Clear history"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* ── Scroll area ── */}
        <div className="flex-1 overflow-y-auto">

          {historyLoading && (
            <div className="flex justify-center pt-20">
              <Loader2 className="w-4 h-4 text-slate-300 animate-spin" />
            </div>
          )}

          {/* ── Hero (empty state) ── */}
          <AnimatePresence>
            {isEmpty && (
              <motion.div
                key="hero"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
                className="relative flex flex-col items-center px-6 pt-16 pb-10"
              >
                <AsciiBackground noPlane />
                {/* Label */}
                <div className="font-mono text-[10px] tracking-[0.3em] text-slate-400 mb-4 uppercase">
                  [Beta] // Your_Personal_OpenClaw
                </div>

                {/* Headline */}
                <h1 className="font-pixel text-4xl sm:text-5xl text-slate-900 text-center mb-4 leading-tight">
                  Build AI Agents.<br />
                  <span className="text-indigo-500">Automate your work.</span>
                </h1>

                {/* Subtext */}
                <p className="font-mono text-sm text-slate-500 max-w-lg text-center leading-relaxed mb-8">
                  Clawdbot is your personal AI workspace — describe any agent you need,
                  and it'll spec, build, and deploy it for you.
                </p>

                {/* Stats row */}
                <div className="flex items-center justify-center gap-6 sm:gap-10 mb-10 flex-wrap">
                  {[
                    { value: "6",       label: "agent types" },
                    { value: "< 2 min", label: "avg build time" },
                    { value: "3",       label: "AI models" },
                  ].map(({ value, label }) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="font-pixel text-lg text-slate-900">{value}</span>
                      <span className="font-mono text-[10px] text-slate-400 tracking-wider">{label}</span>
                    </div>
                  ))}
                </div>

                {/* Big centered chat input */}
                <div className="w-full max-w-2xl mx-auto mb-6">
                  <div className="flex gap-0 border border-slate-200 rounded-xl overflow-hidden shadow-sm focus-within:border-indigo-300 focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.1)] transition-all">
                    <textarea
                      ref={heroInputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="✦  Describe the agent you want to build..."
                      rows={3}
                      disabled={thinking}
                      className="flex-1 px-5 py-4 font-mono text-sm text-slate-900 placeholder:text-slate-400 bg-white resize-none focus:outline-none disabled:opacity-50 leading-relaxed"
                      onInput={(e) => {
                        const t = e.currentTarget;
                        t.style.height = "auto";
                        t.style.height = Math.min(t.scrollHeight, 200) + "px";
                      }}
                    />
                    <button
                      onClick={() => sendMessage(input)}
                      disabled={!input.trim() || thinking}
                      className="px-6 bg-white border-l border-slate-200 font-mono text-xs tracking-[0.15em] uppercase text-slate-700 hover:bg-slate-50 hover:text-indigo-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors whitespace-nowrap self-end pb-4"
                      style={{ fontFamily: "'Space Mono', monospace", boxShadow: "inset -2px -2px 0px 0px rgb(243,244,246)" }}
                    >
                      {thinking ? <Loader2 className="w-4 h-4 animate-spin" /> : "ASK"}
                    </button>
                  </div>
                  <p className="font-mono text-[10px] text-slate-400 mt-2 text-center">
                    Press Enter to send · Shift+Enter for new line
                  </p>
                </div>

                {/* Suggested prompts */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-2xl">
                  {SUGGESTED.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className="text-left px-4 py-3 rounded-xl border border-slate-100 bg-white hover:border-indigo-200 hover:bg-indigo-50 transition-all group"
                    >
                      <span className="font-mono text-[11px] text-slate-500 group-hover:text-indigo-700 transition-colors leading-relaxed">
                        {prompt}
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Message list ── */}
          {messages.length > 0 && (
            <div className="px-6 py-6 flex flex-col gap-5 max-w-3xl mx-auto w-full">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  msg={msg}
                  userName={user.name}
                  avatarUrl={user.avatarUrl}
                />
              ))}
              <AnimatePresence>
                {thinking && <TypingIndicator />}
              </AnimatePresence>
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* ── Persistent bottom input (visible only when chat has messages) ── */}
        <AnimatePresence>
          {!isEmpty && (
            <motion.div
              key="bottom-input"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="border-t border-slate-100 px-6 py-4 bg-white"
            >
              <div className="max-w-3xl mx-auto">
                <div className="flex gap-3 items-end">
                  <div className="flex-1">
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Message Clawdbot... (Shift+Enter for new line)"
                      rows={1}
                      disabled={thinking}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:border-indigo-300 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.08)] transition-all disabled:opacity-50 leading-relaxed"
                      style={{ minHeight: "48px", maxHeight: "160px" }}
                      onInput={(e) => {
                        const t = e.currentTarget;
                        t.style.height = "auto";
                        t.style.height = Math.min(t.scrollHeight, 160) + "px";
                      }}
                    />
                  </div>
                  <button
                    onClick={() => sendMessage(input)}
                    disabled={!input.trim() || thinking}
                    className="w-11 h-11 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center shrink-0"
                  >
                    {thinking ? (
                      <Loader2 className="w-4 h-4 text-white animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 text-white" />
                    )}
                  </button>
                </div>
                <p className="font-mono text-[10px] text-slate-400 mt-2 text-center">
                  Clawdbot can build agents, research anything, and automate tasks
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── Paywall modal ─────────────────────────────────────────────────────── */}
      <PaywallModal
        open={showPaywall}
        reason={paywallReason}
        subscription={subscription}
        targetModel={paywallTargetModel}
        onClose={() => setShowPaywall(false)}
        onUpgrade={handleUpgrade}
      />
    </div>
  );
}
