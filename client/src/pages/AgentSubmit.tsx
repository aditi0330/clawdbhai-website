import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useSearch } from "wouter";
import { Plus, X, CheckCircle, ArrowLeft, Github, Sparkles, Loader2, ChevronDown, Download } from "lucide-react";
import { CATEGORIES } from "@/data/agents";
import { usePageMeta } from "@/hooks/usePageMeta";

const DEPLOYMENT_TYPES = [
  { value: "api",         label: "API",         desc: "Hosted endpoint, connect via API key" },
  { value: "self_hosted", label: "Self-Hosted",  desc: "Users deploy on their own infra" },
];

const PRICING_MODELS = [
  { value: "paid",        label: "Paid",        desc: "Charge per hour of execution" },
  { value: "open_source", label: "Open Source", desc: "Free, hosted on GitHub" },
];

const INTEGRATION_OPTIONS = [
  "github", "gitlab", "slack", "notion", "google-docs", "google-sheets",
  "jira", "linear", "figma", "airtable", "hubspot", "mixpanel",
  "docusign", "excel", "canva", "discord",
];

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="font-mono text-[10px] text-slate-500 tracking-[0.15em] uppercase mb-2 block">
      {children} {required && <span className="text-red-400">*</span>}
    </label>
  );
}

function TextInput({ value, onChange, placeholder, className = "" }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string;
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full px-4 py-2.5 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 bg-white transition-colors ${className}`}
    />
  );
}

function TagListEditor({ label, items, onChange, placeholder, suggestions }: {
  label: string; items: string[]; onChange: (items: string[]) => void;
  placeholder?: string; suggestions?: string[];
}) {
  const [input, setInput] = useState("");

  function add(val: string) {
    const v = val.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setInput("");
  }

  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="flex flex-wrap gap-1.5 mb-2 min-h-[32px]">
        {items.map((item) => (
          <span key={item} className="flex items-center gap-1 font-mono text-xs px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-full">
            {item}
            <button onClick={() => onChange(items.filter((i) => i !== item))} className="hover:text-red-500 transition-colors">
              <X className="w-2.5 h-2.5" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(input); } }}
          placeholder={placeholder ?? "Type and press Enter"}
          className="flex-1 px-3 py-2 border border-slate-200 rounded-md font-mono text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 bg-white transition-colors"
        />
        <button
          type="button"
          onClick={() => add(input)}
          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-slate-600" />
        </button>
      </div>
      {suggestions && (
        <div className="flex flex-wrap gap-1 mt-2">
          {suggestions.filter((s) => !items.includes(s)).slice(0, 8).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange([...items, s])}
              className="font-mono text-[10px] px-2 py-0.5 border border-slate-200 rounded-full text-slate-600 hover:border-indigo-300 hover:text-indigo-500 transition-colors"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AgentSubmit() {
  usePageMeta(
    "Agent Builder | Clawdbhai Marketplace",
    "Build and list your AI agent on the Clawdbhai marketplace. Fill in the details and submit for review.",
    { canonical: "https://clawdbhai.com/agent-marketplace/submit" }
  );
  const search = useSearch();
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  // Pre-fill from workspace "Publish" button
  useEffect(() => {
    if (!search) return;
    const q = new URLSearchParams(search);
    if (q.get("fromWorkspace") !== "1") return;
    if (q.get("name")) setName(q.get("name")!);
    if (q.get("description")) setDescription(q.get("description")!);
  }, [search]);
  const [fullDescription, setFullDescription] = useState("");
  const [pricingModel, setPricingModel] = useState("paid");
  const [rate, setRate] = useState("");
  const [deploymentType, setDeploymentType] = useState("api");
  const [githubRepo, setGithubRepo] = useState("");
  const [submitterEmail, setSubmitterEmail] = useState("");
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [integrations, setIntegrations] = useState<string[]>([]);
  const [avatarSeed, setAvatarSeed] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedSlug, setSubmittedSlug] = useState("");
  const [error, setError] = useState("");

  // AI-assist state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiGenerated, setAiGenerated] = useState(false);

  async function generateListing() {
    if (!aiPrompt.trim()) return;
    setAiGenerating(true);
    setAiError("");
    setAiGenerated(false);
    try {
      const res = await fetch("/api/agents/generate-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) { setAiError(data.error ?? "Generation failed"); return; }
      // Fill all form fields
      if (data.name)            setName(data.name);
      if (data.tagline)         setTagline(data.tagline);
      if (data.category)        setCategory(data.category);
      if (data.description)     setDescription(data.description);
      if (data.fullDescription) setFullDescription(data.fullDescription);
      if (data.capabilities?.length)  setCapabilities(data.capabilities);
      if (data.skills?.length)        setSkills(data.skills);
      if (data.integrations?.length)  setIntegrations(data.integrations);
      if (data.pricingModel)    setPricingModel(data.pricingModel);
      if (data.rate)            setRate(String(data.rate));
      if (data.deploymentType)  setDeploymentType(data.deploymentType);
      if (data.githubRepo)      setGithubRepo(data.githubRepo);
      setAiGenerated(true);
    } catch {
      setAiError("Something went wrong — try again.");
    } finally {
      setAiGenerating(false);
    }
  }

  const previewSeed = avatarSeed || name.toLowerCase().replace(/\s+/g, "-") || "agent";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !tagline || !description || !category) {
      setError("Please fill in all required fields.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/agents/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, tagline, description, fullDescription,
          category, pricingModel,
          rate: pricingModel === "paid" && rate ? parseInt(rate) : 0,
          capabilities, skills, integrations,
          deploymentType,
          githubRepo: pricingModel === "open_source" ? githubRepo : undefined,
          avatarSeed: previewSeed,
          submitterEmail: submitterEmail.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Submission failed");
      }
      const data = await res.json();
      setSubmittedSlug(data.slug ?? "");
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center max-w-md"
        >
          <CheckCircle className="w-12 h-12 text-indigo-500 mx-auto mb-6" />
          <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-3">// SUBMISSION_RECEIVED</div>
          <h1 className="font-pixel text-3xl text-slate-900 mb-4">Agent published.</h1>
          <p className="font-mono text-sm text-slate-600 leading-relaxed mb-6">
            Your agent is under review. We'll approve it within 24 hours and it'll go live in the marketplace.
          </p>

          {submittedSlug && (
            <div className="mb-8 border border-indigo-200 rounded-md bg-indigo-50 p-5">
              <a
                href={`/api/agents/${submittedSlug}/download`}
                download={`${submittedSlug}.clawdbot`}
                className="flex items-center justify-center gap-2 w-full font-mono text-sm text-indigo-600 hover:text-indigo-800 transition-colors mb-2"
              >
                <Download className="w-4 h-4" />
                Download your agent file
              </a>
              <p className="font-mono text-[10px] text-indigo-400 text-center">
                Share it. Run it. Sell it.
              </p>
            </div>
          )}

          <Link href="/">
            <span className="font-mono text-xs text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer tracking-wider">
              ← Back to Marketplace
            </span>
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="w-full sticky top-0 bg-white/80 backdrop-blur-md border-b border-slate-100 z-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 flex items-center h-14 gap-4">
          <Link href="/">
            <span className="flex items-center gap-2 font-mono text-xs text-slate-600 hover:text-slate-900 transition-colors cursor-pointer">
              <ArrowLeft className="w-3.5 h-3.5" />
              Marketplace
            </span>
          </Link>
          <div className="flex-1 h-px bg-slate-100" />
          <span className="font-pixel text-lg text-indigo-500">CLAWDBHAI</span>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        {/* Header */}
        <div className="mb-10">
          <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-3">// AGENT_BUILDER</div>
          <h1 className="font-pixel text-4xl text-slate-900 mb-3">Agent Builder.</h1>
          <p className="font-mono text-sm text-slate-600 leading-relaxed">
            Fill in the details below. Your agent will be reviewed and go live within 24 hours.
          </p>
        </div>

        {/* ── AI Describe Panel ── */}
        <div className="mb-10">
          <div className={`rounded-md border transition-colors ${aiGenerated ? "border-indigo-300 bg-indigo-50/60" : "border-slate-200 bg-slate-50"} p-5`}>
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span className="font-mono text-[10px] text-indigo-500 tracking-[0.2em]">// DESCRIBE_IT_WITH_AI</span>
            </div>

            <AnimatePresence>
              {aiGenerated ? (
                <motion.div
                  key="done"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <CheckCircle className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="font-mono text-xs text-indigo-700 font-medium">Listing generated — review and edit below.</span>
                    </div>
                    <p className="font-mono text-[10px] text-indigo-500">
                      All fields have been pre-filled. Change anything before publishing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAiGenerated(false)}
                    className="font-mono text-[10px] text-indigo-400 hover:text-indigo-600 transition-colors shrink-0 underline"
                  >
                    re-generate
                  </button>
                </motion.div>
              ) : (
                <motion.div key="input" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <p className="font-mono text-xs text-slate-600 mb-3 leading-relaxed">
                    Describe your agent in plain English — Clawdbhai will fill the form for you.
                  </p>
                  <textarea
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    rows={4}
                    maxLength={2000}
                    disabled={aiGenerating}
                    placeholder={`e.g. "A legal AI agent that drafts, reviews, and redlines contracts for startups. It specializes in NDAs, employment agreements, and SaaS terms. Built on GPT-4, integrates with Notion and DocuSign, $150/hr."`}
                    className="w-full px-4 py-3 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 bg-white transition-colors resize-none disabled:opacity-60"
                  />
                  {aiError && (
                    <p className="font-mono text-xs text-red-500 mt-2">{aiError}</p>
                  )}
                  <div className="flex items-center gap-3 mt-3">
                    <button
                      type="button"
                      onClick={generateListing}
                      disabled={aiGenerating || !aiPrompt.trim()}
                      className="flex items-center gap-2 px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white rounded-md font-mono text-xs tracking-[0.1em] transition-colors"
                    >
                      {aiGenerating ? (
                        <><Loader2 className="w-3 h-3 animate-spin" />Generating...</>
                      ) : (
                        <><Sparkles className="w-3 h-3" />Generate listing</>
                      )}
                    </button>
                    <span className="font-mono text-[10px] text-slate-500">or fill the form manually below</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {aiGenerated && (
            <div className="flex items-center justify-center gap-2 mt-4 text-slate-400">
              <div className="flex-1 h-px bg-slate-100" />
              <ChevronDown className="w-3.5 h-3.5 animate-bounce" />
              <span className="font-mono text-[10px] tracking-wider">review below</span>
              <ChevronDown className="w-3.5 h-3.5 animate-bounce" />
              <div className="flex-1 h-px bg-slate-100" />
            </div>
          )}
        </div>

        <motion.form
          onSubmit={handleSubmit}
          className="space-y-10"
          animate={aiGenerated ? { opacity: [0.6, 1] } : {}}
          transition={{ duration: 0.4 }}
        >

          {/* ── Section 1: Identity ── */}
          <div className="space-y-5">
            <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em]">// IDENTITY</div>

            <div className="flex gap-5 items-start">
              {/* Avatar preview */}
              <div className="shrink-0">
                <FieldLabel>Avatar preview</FieldLabel>
                <img
                  src={`https://picsum.photos/seed/${previewSeed}/120/120`}
                  alt="avatar preview"
                  className="w-20 h-20 rounded-md object-cover border border-slate-200"
                />
                <input
                  type="text"
                  value={avatarSeed}
                  onChange={(e) => setAvatarSeed(e.target.value)}
                  placeholder="seed word"
                  className="mt-2 w-20 px-2 py-1 border border-slate-200 rounded font-mono text-[10px] text-slate-700 focus:outline-none focus:border-indigo-300 text-center"
                />
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <FieldLabel required>Agent name</FieldLabel>
                  <TextInput value={name} onChange={setName} placeholder="e.g. ContractGPT" />
                </div>
                <div>
                  <FieldLabel required>Tagline</FieldLabel>
                  <TextInput value={tagline} onChange={setTagline} placeholder="One sentence. What it does and for whom." />
                  <div className="font-mono text-[10px] text-slate-500 mt-1">{tagline.length}/100</div>
                </div>
              </div>
            </div>

            <div>
              <FieldLabel required>Category</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.filter((c) => c !== "All").map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`font-mono text-xs px-4 py-1.5 rounded-full border transition-colors ${
                      category === cat
                        ? "bg-indigo-500 border-indigo-500 text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ── Section 2: Description ── */}
          <div className="space-y-5">
            <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em]">// DESCRIPTION</div>

            <div>
              <FieldLabel required>Short description</FieldLabel>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="1-2 sentences shown on marketplace cards."
                className="w-full px-4 py-3 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 resize-none bg-white transition-colors"
              />
            </div>

            <div>
              <FieldLabel>Full description</FieldLabel>
              <textarea
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                rows={5}
                placeholder="Detailed description shown on the agent profile page. Markdown supported."
                className="w-full px-4 py-3 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 resize-none bg-white transition-colors"
              />
            </div>
          </div>

          {/* ── Section 3: Capabilities ── */}
          <div className="space-y-5">
            <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em]">// CAPABILITIES</div>

            <TagListEditor
              label="What it can do (capabilities)"
              items={capabilities}
              onChange={setCapabilities}
              placeholder="e.g. Draft NDAs from scratch"
            />

            <TagListEditor
              label="Skills / specialisms (3 recommended)"
              items={skills}
              onChange={setSkills}
              placeholder="e.g. Contract Review"
            />

            <TagListEditor
              label="Integrations"
              items={integrations}
              onChange={setIntegrations}
              placeholder="e.g. slack"
              suggestions={INTEGRATION_OPTIONS}
            />
          </div>

          {/* ── Section 4: Pricing & Deployment ── */}
          <div className="space-y-5">
            <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em]">// PRICING_&_DEPLOYMENT</div>

            <div>
              <FieldLabel>Pricing model</FieldLabel>
              <div className="grid grid-cols-2 gap-3">
                {PRICING_MODELS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPricingModel(m.value)}
                    className={`text-left p-4 border rounded-md transition-colors ${
                      pricingModel === m.value
                        ? "border-indigo-300 bg-indigo-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="font-mono text-xs text-slate-900 mb-1">{m.label}</div>
                    <div className="font-mono text-[10px] text-slate-500">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence>
              {pricingModel === "paid" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <FieldLabel>Rate (USD/hr)</FieldLabel>
                  <div className="flex items-center gap-2 max-w-xs">
                    <span className="font-mono text-sm text-slate-500">$</span>
                    <input
                      type="number"
                      value={rate}
                      onChange={(e) => setRate(e.target.value)}
                      placeholder="e.g. 120"
                      min="1"
                      className="flex-1 px-4 py-2.5 border border-slate-200 rounded-md font-mono text-sm text-slate-900 focus:outline-none focus:border-indigo-300 bg-white transition-colors"
                    />
                    <span className="font-mono text-sm text-slate-500">/hr</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <FieldLabel>Deployment type</FieldLabel>
              <div className="grid grid-cols-2 gap-3">
                {DEPLOYMENT_TYPES.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setDeploymentType(d.value)}
                    className={`text-left p-4 border rounded-md transition-colors ${
                      deploymentType === d.value
                        ? "border-indigo-300 bg-indigo-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="font-mono text-xs text-slate-900 mb-1">{d.label}</div>
                    <div className="font-mono text-[10px] text-slate-500">{d.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence>
              {pricingModel === "open_source" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <FieldLabel>GitHub repo</FieldLabel>
                  <div className="flex items-center gap-2">
                    <Github className="w-4 h-4 text-slate-500 shrink-0" />
                    <TextInput
                      value={githubRepo}
                      onChange={setGithubRepo}
                      placeholder="owner/repo-name"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Notification email ── */}
          <div className="border border-slate-200 rounded-md p-5 bg-slate-50 space-y-1">
            <label className="block font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-2">
              // NOTIFY_ME <span className="text-slate-300 normal-case tracking-normal">(optional)</span>
            </label>
            <input
              type="email"
              value={submitterEmail}
              onChange={(e) => setSubmitterEmail(e.target.value)}
              placeholder="your@email.com — get notified when approved"
              className="w-full max-w-md px-3 py-2.5 border border-slate-200 rounded-md bg-white font-mono text-sm text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-300 transition-colors"
            />
            <p className="font-mono text-[10px] text-slate-500 pt-1">
              We'll email you when your agent is approved or rejected. No spam.
            </p>
          </div>

          {/* ── Submit ── */}
          {error && (
            <p className="font-mono text-xs text-red-500 bg-red-50 border border-red-200 rounded-md px-4 py-3">
              {error}
            </p>
          )}

          <div className="flex items-center gap-4 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="bg-indigo-500 hover:bg-indigo-600 disabled:bg-indigo-400 text-white font-mono text-sm tracking-wider px-8 py-3 rounded-md transition-colors flex items-center gap-2"
            >
              {submitting ? "Publishing..." : "Publish Agent"}
            </button>
            <p className="font-mono text-[10px] text-slate-500">
              Review within 24 hours. Live immediately after approval.
            </p>
          </div>

        </motion.form>
      </div>
    </div>
  );
}
