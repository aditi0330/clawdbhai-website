import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { Github, Chrome, Loader2, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { AsciiBackground } from "@/components/AsciiCloud";

export default function Login() {
  usePageMeta("Sign In — Clawdbhai", "Sign in to the Clawdbhai Agent Marketplace", { noindex: true });

  const { user, demoLogin, loading } = useAuth();
  const [, navigate] = useLocation();
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState("");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoPassword, setDemoPassword] = useState("");

  // Parse error from URL query params set by OAuth callbacks
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const e = params.get("error");
    if (e === "github_not_configured") setError("GitHub OAuth is not yet configured on this server.");
    else if (e === "google_not_configured") setError("Google OAuth is not yet configured on this server.");
    else if (e === "github_failed") setError("GitHub login failed. Please try again.");
    else if (e === "google_failed") setError("Google login failed. Please try again.");
  }, []);

  // Redirect once authenticated
  useEffect(() => {
    if (!loading && user) {
      const params = new URLSearchParams(window.location.search);
      navigate(params.get("next") ?? "/dashboard");
    }
  }, [user, loading, navigate]);

  async function handleDemo(e: React.FormEvent) {
    e.preventDefault();
    if (!demoEmail.trim() || !demoPassword) {
      setError("Please enter both email and password.");
      return;
    }
    setDemoLoading(true);
    setError("");
    try {
      await demoLogin(demoEmail.trim(), demoPassword);
    } catch (err: any) {
      setError(err.message ?? "Admin login failed.");
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-foreground font-sans">
      <AsciiBackground noPlane />

      {/* ── Header ── */}
      <header className="w-full py-6 sm:py-8 px-4 sm:px-6 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-4xl mx-auto flex justify-center">
          <Link href="/landing">
            <span className="font-pixel text-2xl sm:text-3xl tracking-wider text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">
              CLAWDBHAI
            </span>
          </Link>
        </div>
      </header>

      {/* ── Auth card ── */}
      <section className="relative pt-12 pb-24 px-4 sm:px-6">
        <div className="max-w-sm mx-auto relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            {/* Badge pill */}
            <div className="flex justify-center mb-8">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 border border-indigo-300 rounded-full">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                </span>
                <span className="font-pixel text-sm tracking-widest text-indigo-500">
                  SIGN IN
                </span>
              </div>
            </div>

            {/* Heading */}
            <div className="text-center mb-8">
              <h1 className="font-pixel text-[36px] tracking-tight text-black mb-3 leading-tight">
                Welcome back.
              </h1>
              <p className="font-mono text-sm text-slate-500 leading-relaxed">
                Sign in to access your workspace, saved agents,<br className="hidden sm:block" /> and your dashboard.
              </p>
            </div>

            {/* Auth card */}
            <div className="border border-slate-200 rounded-md bg-white p-8 space-y-5">

              {/* OAuth buttons */}
              <div className="space-y-3">
                <a
                  href="/auth/github"
                  className="flex items-center justify-center gap-3 w-full py-3 rounded-md border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all font-mono text-sm text-slate-700 group"
                >
                  <Github className="w-4 h-4 group-hover:text-indigo-500 transition-colors" />
                  Continue with GitHub
                </a>
                <a
                  href="/auth/google"
                  className="flex items-center justify-center gap-3 w-full py-3 rounded-md border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all font-mono text-sm text-slate-700 group"
                >
                  <Chrome className="w-4 h-4 group-hover:text-rose-500 transition-colors" />
                  Continue with Google
                </a>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-slate-100" />
                <span className="font-mono text-[10px] text-slate-400 tracking-widest uppercase">or</span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>

              {/* Admin login form */}
              <form onSubmit={handleDemo} className="space-y-2.5">
                <div className="font-mono text-[10px] text-slate-400 tracking-[0.2em] uppercase mb-1">
                  Admin Access
                </div>
                <input
                  type="email"
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder="Admin email"
                  disabled={demoLoading}
                  className="w-full px-3 py-2.5 rounded-md border border-slate-200 bg-white font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all disabled:opacity-50"
                />
                <input
                  type="password"
                  value={demoPassword}
                  onChange={(e) => setDemoPassword(e.target.value)}
                  placeholder="Admin password"
                  disabled={demoLoading}
                  className="w-full px-3 py-2.5 rounded-md border border-slate-200 bg-white font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={demoLoading || !demoEmail.trim() || !demoPassword}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-md bg-indigo-500 hover:bg-indigo-600 active:bg-indigo-700 text-white font-mono text-sm tracking-[0.08em] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {demoLoading
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <ArrowRight className="w-4 h-4" />
                  }
                  Sign in as Admin
                </button>
              </form>

              {/* Error message */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="font-mono text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2.5 text-center"
                >
                  {error}
                </motion.div>
              )}
            </div>

            {/* Footer note */}
            <p className="font-mono text-[10px] text-slate-400 text-center mt-5 leading-relaxed">
              By signing in you agree to our{" "}
              <Link href="/landing">
                <span className="text-slate-600 hover:text-indigo-500 transition-colors cursor-pointer underline underline-offset-2">
                  terms
                </span>
              </Link>
              .{" "}
              <Link href="/landing">
                <span className="text-slate-500 hover:text-indigo-500 transition-colors cursor-pointer">
                  ← Back
                </span>
              </Link>
            </p>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
