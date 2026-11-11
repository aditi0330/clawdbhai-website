import { useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu, Plus, X, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { TopNav } from "@/components/TopNav";

// ── Constants ─────────────────────────────────────────────────���────────────────

const CATEGORIES = [
  "Legal", "Financial Modeling", "Engineering", "Marketing",
  "Research", "Creative Production", "E-commerce", "HR",
  "Sales", "Customer Support", "Data", "Other",
];

const TOOLS = [
  { id: "web_search", label: "Web Search",  desc: "Search the internet for current info" },
  { id: "web_fetch",  label: "Web Fetch",   desc: "Read content from any URL" },
  { id: "exec",       label: "Code / Exec", desc: "Run code and shell commands" },
];

// ── Tag editor ─────────────────────────────────────────────────────────────────

function TagEditor({
  label, items, onChange, placeholder,
}: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [input, setInput] = useState("");

  const add = () => {
    const v = input.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setInput("");
  };

  return (
    <div>
      <label className="block font-mono text-xs text-slate-600 mb-1.5">{label}</label>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {items.map((item) => (
          <span key={item} className="flex items-center gap-1 font-mono text-[11px] bg-indigo-50 border border-indigo-200 text-indigo-700 px-2 py-0.5 rounded-md">
            {item}
            <button onClick={() => onChange(items.filter((i) => i !== item))} className="text-indigo-400 hover:text-indigo-600">
              <X className="w-2.5 h-2.5" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder ?? "Type and press Enter"}
          className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 transition-colors"
        />
        <button
          onClick={add}
          disabled={!input.trim()}
          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-30 transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-slate-600" />
        </button>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

interface FormState {
  name: string;
  tagline: string;
  category: string;
  soul: string;
  tools: string[];
  capabilities: string[];
  skills: string[];
  pricingModel: "free" | "paid";
  rate: number;
  avatarSeed: string;
}

const EMPTY: FormState = {
  name: "", tagline: "", category: "", soul: "",
  tools: [], capabilities: [], skills: [],
  pricingModel: "free", rate: 0, avatarSeed: "",
};

export default function AgentBuilder() {
  usePageMeta("Agent Builder — Clawdbhai", "Build AI agents manually", { noindex: true });

  const { user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const f = <K extends keyof FormState>(key: K) => (val: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const toggleTool = (id: string) => {
    setForm((prev) => ({
      ...prev,
      tools: prev.tools.includes(id) ? prev.tools.filter((t) => t !== id) : [...prev.tools, id],
    }));
  };

  const valid = form.name.trim() && form.tagline.trim() && form.category && form.soul.trim();

  const handleSave = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/creator/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name:         form.name.trim(),
          tagline:      form.tagline.trim(),
          description:  form.soul.trim(),
          category:     form.category,
          pricingModel: form.pricingModel,
          rate:         form.pricingModel === "paid" ? form.rate : 0,
          capabilities: form.capabilities,
          skills:       form.skills,
          tools:        form.tools,
          avatarSeed:   form.avatarSeed.trim() || form.name.split(" ")[0].toLowerCase(),
          status:       "draft",
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to save agent");
      }
      setSaved(true);
      setForm(EMPTY);
      setTimeout(() => navigate("/my-agents"), 1800);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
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
    navigate("/landing");
    return null;
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <TopNav active="builder" />

      <main className="flex-1 flex flex-col">

        {/* Sub-header */}
        <div className="border-b border-slate-100 px-4 sm:px-6 py-2.5 flex items-center gap-2.5 max-w-4xl mx-auto w-full">
          <div className="w-6 h-6 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center">
            <Cpu className="w-3 h-3 text-indigo-500" />
          </div>
          <span className="font-pixel text-xs text-slate-700 tracking-wider">AGENT BUILDER</span>
          <span className="font-mono text-[10px] text-slate-400 ml-1">// fill in the form — saved as draft to My Agents</span>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8">
          <div className="max-w-4xl mx-auto">

            <AnimatePresence>
              {saved && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="mb-6 flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="font-mono text-sm text-emerald-700">Agent saved as draft — redirecting to My Agents…</span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Left column */}
              <div className="flex flex-col gap-5">

                {/* Name */}
                <div>
                  <label className="block font-mono text-xs text-slate-600 mb-1.5">
                    Agent Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    value={form.name}
                    onChange={(e) => f("name")(e.target.value)}
                    placeholder="e.g. Legal Reviewer Pro"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 transition-colors"
                  />
                </div>

                {/* Tagline */}
                <div>
                  <label className="block font-mono text-xs text-slate-600 mb-1.5">
                    Tagline <span className="text-rose-400">*</span>
                  </label>
                  <input
                    value={form.tagline}
                    onChange={(e) => f("tagline")(e.target.value)}
                    placeholder="One sentence — what it does and for whom"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 transition-colors"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block font-mono text-xs text-slate-600 mb-1.5">
                    Category <span className="text-rose-400">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => f("category")(cat)}
                        className={`font-mono text-[11px] px-2.5 py-1 rounded-lg border transition-all ${
                          form.category === cat
                            ? "bg-indigo-500 border-indigo-500 text-white"
                            : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Avatar seed */}
                <div>
                  <label className="block font-mono text-xs text-slate-600 mb-1.5">Avatar Seed</label>
                  <input
                    value={form.avatarSeed}
                    onChange={(e) => f("avatarSeed")(e.target.value)}
                    placeholder="oneword (defaults to agent name)"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 transition-colors"
                  />
                </div>

                {/* Pricing */}
                <div>
                  <label className="block font-mono text-xs text-slate-600 mb-1.5">Pricing</label>
                  <div className="flex gap-2">
                    {(["free", "paid"] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => f("pricingModel")(p)}
                        className={`flex-1 font-mono text-xs py-2 rounded-lg border transition-all ${
                          form.pricingModel === p
                            ? "bg-indigo-500 border-indigo-500 text-white"
                            : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                        }`}
                      >
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </button>
                    ))}
                  </div>
                  <AnimatePresence>
                    {form.pricingModel === "paid" && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-2 overflow-hidden">
                        <input
                          type="number"
                          value={form.rate || ""}
                          onChange={(e) => f("rate")(Number(e.target.value))}
                          placeholder="Rate USD/hr"
                          min={0}
                          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 transition-colors"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

              </div>

              {/* Right column */}
              <div className="flex flex-col gap-5">

                {/* Soul / system prompt */}
                <div>
                  <label className="block font-mono text-xs text-slate-600 mb-1.5">
                    Soul (System Prompt) <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    value={form.soul}
                    onChange={(e) => f("soul")(e.target.value)}
                    placeholder="3–5 sentences describing this agent's expertise, approach, and tone. This becomes its system prompt."
                    rows={5}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 transition-colors resize-none leading-relaxed"
                  />
                </div>

                {/* Tools */}
                <div>
                  <label className="block font-mono text-xs text-slate-600 mb-1.5">Tools</label>
                  <div className="flex flex-col gap-2">
                    {TOOLS.map((tool) => {
                      const active = form.tools.includes(tool.id);
                      return (
                        <button
                          key={tool.id}
                          onClick={() => toggleTool(tool.id)}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-all ${
                            active
                              ? "bg-indigo-50 border-indigo-300"
                              : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                            active ? "bg-indigo-500 border-indigo-500" : "border-slate-300"
                          }`}>
                            {active && <div className="w-2 h-2 rounded-sm bg-white" />}
                          </div>
                          <div>
                            <p className={`font-mono text-xs ${active ? "text-indigo-700" : "text-slate-700"}`}>{tool.label}</p>
                            <p className="font-mono text-[10px] text-slate-400">{tool.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Capabilities */}
                <TagEditor
                  label="Capabilities"
                  items={form.capabilities}
                  onChange={f("capabilities")}
                  placeholder="e.g. Reviews contracts for red flags"
                />

                {/* Skills */}
                <TagEditor
                  label="Skills"
                  items={form.skills}
                  onChange={f("skills")}
                  placeholder="e.g. Contract Analysis"
                />

              </div>
            </div>

            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="mt-4 font-mono text-xs text-rose-500">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            {/* Save button */}
            <div className="mt-8 flex items-center gap-4">
              <button
                onClick={handleSave}
                disabled={!valid || saving}
                className="px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-30 disabled:cursor-not-allowed text-white font-mono text-sm transition-all flex items-center gap-2"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save as Draft
              </button>
              <span className="font-mono text-[10px] text-slate-400">Saved agents appear in My Agents — publish them to the marketplace when ready</span>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
