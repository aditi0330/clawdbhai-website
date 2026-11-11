import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Send, Sparkles } from "lucide-react";
import { MarketplaceCard } from "./cards/MarketplaceCard";
import type { Agent } from "@/data/agents";

// ── Message types ─────────────────────────────────────────────────────────────
interface TextMessage        { type: "text"; role: "user" | "assistant"; content: string; }
interface CardMarketplaceMsg { type: "card_marketplace"; agent: Agent; }
interface FollowupMessage    { type: "followup"; suggestions: string[]; }
interface SuggestCreateMsg   { type: "suggest_create"; query: string; }

type ChatMessage = TextMessage | CardMarketplaceMsg | FollowupMessage | SuggestCreateMsg;

interface Props {
  initialMessage?: string;
  onBack: () => void;
  onViewProfile: (agent: Agent) => void;
  onCreateAgent: (query: string) => void;
  sessionId: string;
}

// ── Blinking cursor ───────────────────────────────────────────────────────────
function Cursor() {
  return <span className="inline-block w-1.5 h-3.5 bg-indigo-500 ml-1 animate-pulse align-middle" />;
}

// ── "No agents found — create one" card ──────────────────────────────────────
function CreateAgentCard({ query, onCreate }: { query: string; onCreate: (q: string) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="border border-dashed border-indigo-200 rounded-md bg-indigo-50/40 p-5"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-md bg-indigo-100 flex items-center justify-center shrink-0 mt-0.5">
          <Sparkles className="w-4 h-4 text-indigo-500" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-pixel text-base text-indigo-700 mb-1">
            No agent listed yet
          </div>
          <p className="font-mono text-xs text-slate-600 leading-relaxed mb-4">
            We don't have a marketplace agent for <span className="text-indigo-500">"{query}"</span> yet.
            You could be the first to build and list one.
          </p>
          <button
            onClick={() => onCreate(query)}
            className="inline-flex items-center gap-2 font-mono text-xs tracking-widest px-4 py-2 rounded-md bg-indigo-500 hover:bg-indigo-600 text-white transition-colors"
            style={{ boxShadow: "inset -1px -1px 0px 0px rgba(0,0,0,0.15)" }}
          >
            <Sparkles className="w-3 h-3" />
            Create Agent
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ── Main chat component ───────────────────────────────────────────────────────
export function AgentFinderChat({ initialMessage, onBack, onViewProfile, onCreateAgent, sessionId }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      type: "text",
      role: "assistant",
      content: "Hey! Describe what you need — I'll search our marketplace to find the right agent for you.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialMessage) {
      setInput(initialMessage);
      setTimeout(() => sendMessage(initialMessage), 100);
    }
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, statusText]);

  async function sendMessage(text?: string) {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    setInput("");
    setLoading(true);
    setStatusText("");

    setMessages((prev) => [...prev, { type: "text", role: "user", content: msg }]);

    try {
      const response = await fetch("/api/marketplace/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, sessionId }),
      });

      if (!response.ok || !response.body) throw new Error("Request failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const lines = part.split("\n");
          let event = "";
          let data = "";
          for (const line of lines) {
            if (line.startsWith("event: ")) event = line.slice(7).trim();
            if (line.startsWith("data: "))  data  = line.slice(6).trim();
          }
          if (!event || !data) continue;
          try { handleEvent(event, JSON.parse(data)); } catch {}
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { type: "text", role: "assistant", content: "Search failed — please try again." },
      ]);
    } finally {
      setLoading(false);
      setStatusText("");
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  function handleEvent(event: string, data: any) {
    switch (event) {
      case "status":
        setStatusText(data.text ?? "");
        break;
      case "text":
        setMessages((prev) => [...prev, { type: "text", role: "assistant", content: data.content }]);
        break;
      case "card_marketplace":
        setMessages((prev) => [...prev, { type: "card_marketplace", agent: data.agent }]);
        break;
      case "followup":
        setMessages((prev) => [...prev, { type: "followup", suggestions: data.suggestions }]);
        break;
      case "suggest_create":
        setMessages((prev) => [...prev, { type: "suggest_create", query: data.query }]);
        break;
      case "done":
        setStatusText("");
        break;
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.25 }}
      className="flex flex-col"
      style={{ height: "calc(100vh - 120px)" }}
    >
      {/* ── Back button ── */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100">
        <div className="max-w-3xl mx-auto">
          <button
            onClick={onBack}
            className="flex items-center gap-2 font-mono text-xs text-slate-500 hover:text-slate-700 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to browsing
          </button>
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto space-y-4">
          <AnimatePresence initial={false}>
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
              >
                {msg.type === "text" && (
                  <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    {msg.role === "assistant" && (
                      <div className="w-6 h-6 rounded-md bg-indigo-500 flex items-center justify-center shrink-0 mt-0.5 mr-2.5">
                        <span className="font-pixel text-white text-xs">C</span>
                      </div>
                    )}
                    <div
                      className={`max-w-xl font-mono text-sm leading-relaxed px-4 py-2.5 rounded-md ${
                        msg.role === "user"
                          ? "bg-indigo-500 text-white"
                          : "bg-slate-50 border border-slate-200 text-slate-700"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                )}

                {msg.type === "card_marketplace" && (
                  <div className="pl-8">
                    <MarketplaceCard agent={msg.agent} onViewProfile={onViewProfile} />
                  </div>
                )}

                {msg.type === "suggest_create" && (
                  <div className="pl-8">
                    <CreateAgentCard query={msg.query} onCreate={onCreateAgent} />
                  </div>
                )}

                {msg.type === "followup" && (
                  <div className="pl-8 flex flex-wrap gap-2 mt-2">
                    {msg.suggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => sendMessage(s)}
                        className="font-mono text-[10px] tracking-wider px-3 py-1.5 border border-slate-200 rounded-full bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-500 transition-colors"
                        style={{ boxShadow: "inset -1px -1px 0px 0px rgb(227,227,227)" }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Status / thinking indicator */}
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2.5"
            >
              <div className="w-6 h-6 rounded-md bg-indigo-500 flex items-center justify-center shrink-0">
                <span className="font-pixel text-white text-xs">C</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-2.5">
                <span className="font-mono text-xs text-slate-500">
                  {statusText || "Thinking..."}
                </span>
                <Cursor />
              </div>
            </motion.div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* ── Input bar ── */}
      <div className="border-t border-slate-100 px-4 sm:px-6 py-4 bg-white">
        <div className="max-w-3xl mx-auto">
          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            className="flex gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="✦  Ask a follow-up or refine your search..."
              disabled={loading}
              className="flex-1 px-5 py-3 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 bg-white transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white p-3 rounded-md transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </motion.div>
  );
}
