import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Key, Trash2, CheckCircle, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { TopNav } from "@/components/TopNav";

// ── Groq key section ───────────────────────────────────────────────────────────

function GroqKeySection() {
  const [info, setInfo]         = useState<{ hasGroqKey: boolean; groqKeyMasked: string | null } | null>(null);
  const [loading, setLoading]   = useState(true);
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey]   = useState(false);
  const [saving, setSaving]     = useState(false);
  const [removing, setRemoving] = useState(false);
  const [notice, setNotice]     = useState<{ type: "ok" | "error"; msg: string } | null>(null);

  const fetchInfo = async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/settings", { credentials: "include" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setInfo(await r.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchInfo(); }, []);

  const showNotice = (type: "ok" | "error", msg: string) => {
    setNotice({ type, msg });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleSave = async () => {
    if (!keyInput.trim()) return;
    setSaving(true);
    try {
      const r = await fetch("/api/settings/groq-key", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: keyInput.trim() }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Failed to save key");
      setKeyInput("");
      setShowKey(false);
      await fetchInfo();
      showNotice("ok", "Groq API key saved. Quota limits bypassed.");
    } catch (e: any) {
      showNotice("error", e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await fetch("/api/settings/groq-key", { method: "DELETE", credentials: "include" });
      await fetchInfo();
      showNotice("ok", "Groq API key removed.");
    } catch {
      showNotice("error", "Failed to remove key.");
    } finally {
      setRemoving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Notice */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-mono ${
              notice.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            {notice.type === "ok"
              ? <CheckCircle className="w-4 h-4 shrink-0" />
              : <AlertCircle className="w-4 h-4 shrink-0" />}
            {notice.msg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Current key status */}
      {info?.hasGroqKey ? (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50">
          <div className="flex items-center gap-2.5">
            <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
            <div>
              <p className="font-mono text-sm text-emerald-800">Key active</p>
              {info.groqKeyMasked && (
                <p className="font-mono text-xs text-emerald-600 mt-0.5">{info.groqKeyMasked}</p>
              )}
            </div>
          </div>
          <button
            onClick={handleRemove}
            disabled={removing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 hover:border-rose-300 hover:bg-rose-50 text-emerald-700 hover:text-rose-600 font-mono text-xs transition-all disabled:opacity-40"
          >
            {removing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
            Remove
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50">
          <Key className="w-4 h-4 text-slate-400 shrink-0" />
          <p className="font-mono text-sm text-slate-500">No Groq API key configured — using platform quota</p>
        </div>
      )}

      {/* Input to add / replace key */}
      <div className="space-y-2">
        <label className="font-mono text-xs text-slate-500">
          {info?.hasGroqKey ? "Replace key" : "Add key"}
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type={showKey ? "text" : "password"}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              placeholder="gsk_..."
              className="w-full font-mono text-sm px-3 py-2.5 pr-10 rounded-xl border border-slate-200 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 bg-white placeholder:text-slate-300"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <button
            onClick={handleSave}
            disabled={saving || !keyInput.trim()}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white font-mono text-sm transition-all"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Save
          </button>
        </div>
        <p className="font-mono text-[11px] text-slate-400">
          Get your key at <span className="text-indigo-500">console.groq.com</span>. Stored encrypted, never shared.
        </p>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function Settings() {
  usePageMeta("Settings — Clawdbhai", "Manage your Clawdbhai settings", { noindex: true });

  const { user, loading: authLoading } = useAuth();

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

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <TopNav active="settings" />

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-10">
        <div className="mb-8">
          <h1 className="font-pixel text-sm text-slate-800 tracking-wider mb-1">SETTINGS</h1>
          <p className="font-mono text-xs text-slate-400">Manage your account configuration</p>
        </div>

        {/* Groq API Key card */}
        <div className="border border-slate-200 rounded-2xl p-6 bg-white mb-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-7 h-7 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center">
              <Key className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <div>
              <h2 className="font-mono text-sm font-semibold text-slate-800">Groq API Key</h2>
              <p className="font-mono text-[11px] text-slate-400">Bring your own key to bypass usage quotas</p>
            </div>
          </div>
          <GroqKeySection />
        </div>
      </main>
    </div>
  );
}
