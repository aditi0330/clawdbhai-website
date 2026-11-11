import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { AsciiBackground } from "@/components/AsciiCloud";
import { SubscribeForm } from "@/components/SubscribeForm";
import {
  ArrowRight, Zap, Users, Check,
  Scale, BarChart2, Search, Code2,
  Megaphone, Briefcase, FileText,
} from "lucide-react";
import { usePageMeta } from "@/hooks/usePageMeta";

// ── Use-case card data (shared with section [03] marketplace callout) ────────
const USE_CASES = [
  { icon: Scale,     name: "Legal",       desc: "Contract review, compliance, legal research" },
  { icon: BarChart2, name: "Finance",      desc: "Invoicing, financial modeling, reporting" },
  { icon: Search,    name: "Research",     desc: "Market analysis, competitor intel, deep dives" },
  { icon: Code2,     name: "Engineering",  desc: "Code review, architecture docs, debugging" },
  { icon: Megaphone, name: "Marketing",    desc: "Copy, campaign briefs, SEO content" },
  { icon: Briefcase, name: "Operations",   desc: "Workflow automation, task routing, summaries" },
  { icon: FileText,  name: "Writing",      desc: "Blog posts, proposals, email sequences" },
  { icon: Users,     name: "Recruiting",   desc: "Candidate sourcing, outreach, screening" },
];

// ── Shared primitives ────────────────────────────────────────────────────────
function SectionLabel({ index, name }: { index: string; name: string }) {
  return (
    <div className="font-mono text-xs text-slate-500 mb-3 tracking-[0.2em]">
      [{index}] // {name}
    </div>
  );
}

function PrimaryBtn({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href}>
      <span className="inline-flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 active:bg-indigo-700 text-white font-mono text-sm tracking-[0.1em] uppercase px-6 py-3 rounded-md transition-colors cursor-pointer">
        {children}
      </span>
    </Link>
  );
}

function SecondaryBtn({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href}>
      <span className="inline-flex items-center gap-2 border border-slate-300 hover:border-indigo-400 hover:text-indigo-600 text-slate-700 font-mono text-sm tracking-[0.1em] uppercase px-6 py-3 rounded-md transition-colors cursor-pointer">
        {children}
      </span>
    </Link>
  );
}

export default function Landing() {
  const [, navigate] = useLocation();
  const [agentCount, setAgentCount] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/agents?limit=1")
      .then((r) => r.json())
      .then((d) => { if (typeof d.total === "number") setAgentCount(d.total); })
      .catch(() => {});
  }, []);

  usePageMeta(
    "Clawdbhai — Build, Hire, and Deploy AI Agents",
    "Build your own AI agents or hire specialized agents from the marketplace. Clawdbhai is the platform for autonomous AI agents that do real work.",
    {
      canonical: "https://clawdbhai.com/landing",
      ogType: "website",
    }
  );

  useEffect(() => {
    const schema = [
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "Clawdbhai",
        "url": "https://clawdbhai.com",
        "description": "AI agent platform for building, hiring, and deploying autonomous agents",
        "sameAs": ["https://clawdbhai.com/landing"],
      },
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": "Clawdbhai",
        "url": "https://clawdbhai.com",
        "potentialAction": {
          "@type": "SearchAction",
          "target": "https://clawdbhai.com/blog?q={search_term_string}",
          "query-input": "required name=search_term_string",
        },
      },
    ];

    const id = "jsonld-landing";
    let tag = document.getElementById(id) as HTMLScriptElement | null;
    if (!tag) {
      tag = document.createElement("script");
      tag.id = id;
      tag.type = "application/ld+json";
      document.head.appendChild(tag);
    }
    tag.textContent = JSON.stringify(schema);

    return () => {
      document.getElementById(id)?.remove();
    };
  }, []);

  return (
    <div className="min-h-screen bg-white text-foreground font-sans">
      <AsciiBackground planeTop={660} />

      {/* ── HEADER ── */}
      <header className="w-full py-6 sm:py-8 px-4 sm:px-6 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/">
            <span className="font-pixel text-2xl sm:text-3xl tracking-wider text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">
              CLAWDBHAI
            </span>
          </Link>
          <Link href="/login">
            <span className="font-mono text-[11px] tracking-[0.15em] uppercase text-slate-500 hover:text-indigo-500 transition-colors cursor-pointer flex items-center gap-1">
              Sign in <ArrowRight className="w-3 h-3" />
            </span>
          </Link>
        </div>
      </header>

      {/* ── [01] HERO ── */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-28 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            {/* Badge pill */}
            <div className="inline-flex items-center gap-2 mb-8 px-4 py-1.5 border border-indigo-300 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <span className="font-pixel text-sm sm:text-base tracking-widest text-indigo-500">
                AI AGENT PLATFORM
              </span>
            </div>

            {/* Headline */}
            <h1 className="font-pixel text-[40px] sm:text-[52px] md:text-[64px] tracking-tight text-black mb-6 leading-[1.08]">
              Build AI agents online.<br />
              <span className="text-indigo-500">Or hire one now.</span>
            </h1>

            {/* Outcome-first subheadline */}
            <p className="font-mono text-base sm:text-lg text-gray-500 mb-10 max-w-xl mx-auto leading-relaxed">
              Build and run your own agents online — no local setup, no
              infrastructure. Or hire a specialist from the marketplace for
              any task, right now.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <PrimaryBtn href="/login">
                Build Your Agent <ArrowRight className="w-4 h-4" />
              </PrimaryBtn>
              <SecondaryBtn href="/agent-marketplace">
                Hire an Agent
              </SecondaryBtn>
            </div>

            {/* Trust line — moved here from section [05] where it was invisible */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 mt-6">
              {["Free to start", "No local setup", "Ready in minutes"].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5 font-mono text-[11px] text-gray-400 tracking-[0.15em] uppercase">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-400"></span>
                  </span>
                  {item}
                </span>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── [02] DUAL-PATH — merged value prop + how it works ── */}
      <section className="bg-white py-20 px-4 sm:px-6 border-t border-slate-100">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <SectionLabel index="02" name="HOW_IT_WORKS" />
            <h2 className="font-pixel text-2xl sm:text-3xl md:text-4xl tracking-tight text-black">
              Two paths. One platform.
            </h2>
            <p className="font-mono text-sm text-slate-500 mt-3 max-w-md mx-auto leading-relaxed">
              Choose based on what you need right now. Switch any time.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 sm:gap-8 max-w-3xl mx-auto">
            {/* Card 1 — Build */}
            <div className="border border-slate-200 rounded-md p-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 border border-indigo-300 rounded-full mb-6">
                <Zap className="w-3 h-3 text-indigo-500" />
                <span className="font-mono text-[10px] tracking-[0.15em] text-indigo-500 uppercase">
                  Build
                </span>
              </div>
              <h3 className="font-pixel text-xl text-slate-900 mb-3">
                Create AI Agents Online
              </h3>
              <p className="font-mono text-sm text-slate-600 leading-relaxed mb-5">
                Use OpenClaw directly in the cloud. Build agents, configure
                tools, manage skills, and run workflows — without setting
                anything up locally.
              </p>
              <ul className="space-y-2 mb-6">
                {[
                  "Your workspace lives in the cloud",
                  "Add capabilities without writing code",
                  "Agents run 24/7 without your laptop",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 font-mono text-xs text-slate-600">
                    <Check className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="pt-4 border-t border-slate-100">
                <Link href="/login">
                  <span className="font-mono text-[11px] tracking-[0.12em] uppercase text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer flex items-center gap-1.5">
                    Open my workspace <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>
            </div>

            {/* Card 2 — Hire */}
            <div className="border border-slate-200 rounded-md p-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 border border-slate-200 rounded-full mb-6">
                <Users className="w-3 h-3 text-slate-500" />
                <span className="font-mono text-[10px] tracking-[0.15em] text-slate-500 uppercase">
                  Hire
                </span>
              </div>
              <h3 className="font-pixel text-xl text-slate-900 mb-3">
                Hire AI Agents
              </h3>
              <p className="font-mono text-sm text-slate-600 leading-relaxed mb-5">
                Skip the setup entirely. Browse specialized agents already
                built for legal, finance, engineering, marketing, research,
                and more.
              </p>
              <ul className="space-y-2 mb-6">
                {[
                  "Ready-to-use agents for any task",
                  "Describe your task, we find the right one",
                  "No configuration required",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 font-mono text-xs text-slate-600">
                    <Check className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="pt-4 border-t border-slate-100">
                <Link href="/agent-marketplace">
                  <span className="font-mono text-[11px] tracking-[0.12em] uppercase text-slate-500 hover:text-slate-700 transition-colors cursor-pointer flex items-center gap-1.5">
                    Find an agent <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── [03] MARKETPLACE CALLOUT ── */}
      <section className="py-24 px-4 sm:px-6 bg-slate-50 border-y border-slate-200">
        <div className="max-w-3xl mx-auto text-center">
          <SectionLabel index="03" name="MARKETPLACE" />

          <div className="bg-white border border-slate-200 rounded-md px-8 py-16">
            <h2 className="font-pixel text-3xl sm:text-4xl md:text-5xl mb-4 text-black">
              Specialized agents<br />
              <span className="text-indigo-500">for every function.</span>
            </h2>
            <p className="text-slate-600 text-sm mb-4 max-w-lg mx-auto font-mono leading-relaxed">
              Browse specialized AI agents for legal, finance, engineering,
              marketing, and more. Describe your task and we'll find the
              right one.
            </p>

            {/* Live agent count — social proof */}
            <p className="font-mono text-[11px] text-slate-400 tracking-[0.15em] uppercase mb-8">
              {agentCount !== null && agentCount >= 10 ? (
                <><span className="text-indigo-500 font-bold">{agentCount}+</span> agents in the marketplace</>
              ) : (
                <>Agents across 8 domains</>
              )}
            </p>

            <PrimaryBtn href="/agent-marketplace">
              See All Agents <ArrowRight className="w-4 h-4" />
            </PrimaryBtn>

            {/* Use-case cards — replacing flat pills */}
            <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-3 text-left">
              {USE_CASES.map(({ icon: Icon, name, desc }) => (
                <Link key={name} href="/agent-marketplace">
                  <div className="border border-slate-200 bg-white rounded-md p-4 hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer group h-full">
                    <Icon className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-colors mb-3" />
                    <div className="font-pixel text-sm text-slate-900 mb-1">{name}</div>
                    <div className="font-mono text-[10px] text-slate-500 leading-relaxed">{desc}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── [04] FINAL CTA ── */}
      <section className="py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center">
          <SectionLabel index="04" name="GET_STARTED" />

          <h2 className="font-pixel text-3xl sm:text-4xl md:text-5xl tracking-tight text-black mb-4 leading-tight">
            Your agent is<br />
            3 minutes away.
          </h2>

          <p className="font-mono text-sm text-slate-500 mb-10 max-w-md mx-auto leading-relaxed">
            Create your free account — workspace is ready in seconds.
          </p>

          <div className="max-w-md mx-auto">
            <SubscribeForm
              source="landing"
              buttonText="Create Free Account"
              placeholder="Enter your email"
              onSuccess={() => navigate("/login")}
            />
            <p className="font-mono text-[10px] text-slate-400 tracking-[0.12em] uppercase mt-3">
              Free to start — no credit card required
            </p>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="py-16 border-t border-slate-100 px-6 bg-slate-50">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start gap-8">
            <div>
              <span className="font-pixel text-2xl tracking-wider text-indigo-500 block mb-6">
                CLAWDBHAI
              </span>
              <div className="font-mono text-[10px] text-slate-500 tracking-[0.15em] uppercase leading-relaxed">
                <p>&copy; {new Date().getFullYear()} clawdbhai. All rights reserved.</p>
                <p className="mt-1">The platform for AI agents.</p>
                <p>Build, run, and hire in the cloud.</p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-4">
              <div className="flex gap-2">
                <a
                  href="https://x.com/clawdbhai"
                  target="_blank"
                  rel="noreferrer"
                  className="w-8 h-8 border border-slate-200 rounded-md flex items-center justify-center text-slate-500 hover:text-black transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
                <a
                  href="https://www.instagram.com/clawdbhai"
                  target="_blank"
                  rel="noreferrer"
                  className="w-8 h-8 border border-slate-200 rounded-md flex items-center justify-center text-slate-500 hover:text-black transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <rect x="2" y="2" width="20" height="20" rx="5" />
                    <circle cx="12" cy="12" r="5" />
                    <circle cx="17.5" cy="6.5" r="1.5" />
                  </svg>
                </a>
              </div>
              <div className="font-mono text-[10px] text-slate-500 tracking-[0.15em] uppercase text-right leading-loose">
                <Link href="/agent-marketplace">
                  <span className="hover:text-black transition-colors block cursor-pointer">
                    Marketplace
                  </span>
                </Link>
                <Link href="/blog">
                  <span className="hover:text-black transition-colors block cursor-pointer">
                    Blog
                  </span>
                </Link>
                <Link href="/login">
                  <span className="hover:text-black transition-colors block cursor-pointer">
                    OpenClaw Online
                  </span>
                </Link>
                <Link href="/login">
                  <span className="hover:text-black transition-colors block cursor-pointer">
                    Sign In
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
