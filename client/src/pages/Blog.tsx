import { useState, useMemo } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { AsciiBackground } from "@/components/AsciiCloud";
import { ArrowRight, Search, Clock, ChevronRight } from "lucide-react";
import { BLOG_ARTICLES, BLOG_CATEGORIES, type BlogArticle } from "@/data/blog";
import { usePageMeta } from "@/hooks/usePageMeta";

// ── Category badge colour map ────────────────────────────────────────────────
const CATEGORY_COLORS: Record<string, string> = {
  Guide:    "border-indigo-200 bg-indigo-50 text-indigo-600",
  Strategy: "border-violet-200 bg-violet-50 text-violet-600",
  Product:  "border-sky-200 bg-sky-50 text-sky-600",
  Workflow: "border-emerald-200 bg-emerald-50 text-emerald-600",
  Infra:    "border-amber-200 bg-amber-50 text-amber-600",
  Security: "border-rose-200 bg-rose-50 text-rose-600",
};

function CategoryBadge({ category }: { category: string }) {
  const cls = CATEGORY_COLORS[category] ?? "border-slate-200 bg-slate-50 text-slate-600";
  return (
    <span className={`font-mono text-[10px] tracking-[0.15em] uppercase px-2.5 py-0.5 rounded-full border ${cls}`}>
      {category}
    </span>
  );
}

// ── Section header — same pattern as MarketplaceSections ────────────────────
function SectionHeader({ index, label, count }: { index: string; label: string; count?: number }) {
  return (
    <div className="flex items-center gap-4 mb-6">
      <span className="font-mono text-xs text-slate-500 tracking-[0.2em] shrink-0">
        [{index}] // {label}
        {count !== undefined && (
          <span className="ml-2 text-slate-400">({count})</span>
        )}
      </span>
      <div className="flex-1 h-px bg-slate-100" />
    </div>
  );
}

// ── Article card — mirrors AgentCard structure ───────────────────────────────
function ArticleCard({ article, delay = 0 }: { article: BlogArticle; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay }}
    >
      <Link href={`/blog/${article.slug}`}>
        <div className="border border-slate-200 rounded-md p-5 bg-white hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer group h-full flex flex-col">
          {/* Top row: category + reading time */}
          <div className="flex items-center justify-between mb-4">
            <CategoryBadge category={article.category} />
            <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400 tracking-wider">
              <Clock className="w-3 h-3" />
              {article.readingTime}
            </span>
          </div>

          {/* Title */}
          <h3 className="font-pixel text-lg text-slate-900 mb-2 leading-snug group-hover:text-indigo-600 transition-colors">
            {article.title}
          </h3>

          {/* Excerpt */}
          <p className="font-mono text-xs text-slate-600 leading-relaxed line-clamp-3 flex-1 mb-4">
            {article.excerpt}
          </p>

          {/* Footer: author · date + read link */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="font-mono text-[10px] text-slate-400 tracking-wider">
              {article.author} · {article.date}
            </span>
            <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-indigo-500 group-hover:text-indigo-700 transition-colors flex items-center gap-1">
              Read <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

// ── Blog listing page ────────────────────────────────────────────────────────
export default function Blog() {
  usePageMeta(
    "Blog — Clawdbhai",
    "Insights, guides, and ideas on AI agents, OpenClaw, workflows, and the future of agentic software.",
    { canonical: "https://clawdbhai.com/blog" }
  );

  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    let list = BLOG_ARTICLES;
    if (activeCategory !== "All") {
      list = list.filter((a) => a.category === activeCategory);
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.excerpt.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
      );
    }
    return list;
  }, [activeCategory, query]);

  return (
    <div className="min-h-screen bg-white text-foreground font-sans flex flex-col">
      <AsciiBackground noPlane />

      {/* ── Header — same as Landing ── */}
      <header className="w-full py-6 sm:py-8 px-4 sm:px-6 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/landing">
            <span className="font-pixel text-2xl sm:text-3xl tracking-wider text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">
              CLAWDBHAI
            </span>
          </Link>
          <div className="flex items-center gap-5">
            <Link href="/agent-marketplace">
              <span className="font-mono text-[11px] tracking-[0.15em] uppercase text-slate-500 hover:text-slate-800 transition-colors cursor-pointer hidden sm:block">
                Marketplace
              </span>
            </Link>
            <Link href="/login">
              <span className="font-mono text-[11px] tracking-[0.15em] uppercase text-slate-500 hover:text-indigo-500 transition-colors cursor-pointer flex items-center gap-1">
                Sign in <ArrowRight className="w-3 h-3" />
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero — mirrors Marketplace hero pattern exactly ── */}
      <section className="relative pt-12 pb-2 px-4 sm:px-6 text-center">
        <div className="relative z-10">
          <div className="font-mono text-[10px] tracking-[0.3em] text-slate-500 mb-3">
            [CLAWDBHAI] // BLOG
          </div>
          <h1 className="font-pixel text-4xl sm:text-5xl text-slate-900 mb-4 leading-tight">
            Insights, guides, and ideas<br className="hidden sm:block" />
            <span className="text-indigo-500"> on AI agents.</span>
          </h1>
          <p className="font-mono text-sm text-slate-600 max-w-lg mx-auto leading-relaxed mb-6">
            Articles on building AI agents, using OpenClaw online, hiring
            specialists, automation workflows, and the future of agentic
            software.
          </p>

          {/* Stats row — same structure as Marketplace */}
          <div className="flex items-center justify-center gap-3 sm:gap-6 mb-8 flex-wrap">
            {[
              { value: String(BLOG_ARTICLES.length), label: "articles" },
              { value: String(BLOG_CATEGORIES.length - 1), label: "categories" },
              { value: "~5 min", label: "avg read" },
            ].map(({ value, label }) => (
              <div key={label} className="flex items-center gap-2">
                <span className="font-pixel text-lg text-slate-900">{value}</span>
                <span className="font-mono text-[10px] text-slate-500 tracking-wider">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Browse section — mirrors MarketplaceSections pattern ── */}
      <div className="flex-1 px-4 sm:px-6 pb-24 max-w-6xl mx-auto w-full">

        {/* Search bar — mirrors Marketplace finder bar */}
        <div className="max-w-2xl mx-auto mb-8">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search articles…"
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-md font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 bg-white transition-colors"
            />
          </div>
        </div>

        {/* Category filter — same pill pattern as Marketplace category filter */}
        <div className="flex flex-wrap gap-2 mb-8 justify-center">
          {BLOG_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`font-mono text-[10px] tracking-[0.15em] uppercase px-3.5 py-1.5 rounded-md border transition-colors ${
                activeCategory === cat
                  ? "bg-indigo-500 border-indigo-500 text-white"
                  : "bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Section header */}
        <SectionHeader
          index="01"
          label={activeCategory === "All" ? "ALL_ARTICLES" : activeCategory.toUpperCase()}
          count={filtered.length}
        />

        {/* Article grid — same 3-col responsive grid as Marketplace */}
        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((article, i) => (
              <ArticleCard key={article.slug} article={article} delay={i * 0.06} />
            ))}
          </div>
        ) : (
          <div className="py-20 text-center border border-slate-100 rounded-md bg-slate-50">
            <div className="font-mono text-xs text-slate-400 tracking-[0.2em] mb-2">// NO_RESULTS</div>
            <p className="font-mono text-sm text-slate-500">No articles match your search.</p>
            <button
              onClick={() => { setQuery(""); setActiveCategory("All"); }}
              className="mt-4 font-mono text-[11px] tracking-wider text-indigo-500 hover:text-indigo-700 transition-colors uppercase"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* ── Footer — same as Landing ── */}
      <footer className="py-16 border-t border-slate-100 px-6 bg-slate-50">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start gap-8">
            <div>
              <span className="font-pixel text-2xl tracking-wider text-indigo-500 block mb-6">CLAWDBHAI</span>
              <div className="font-mono text-[10px] text-slate-500 tracking-[0.15em] uppercase leading-relaxed">
                <p>&copy; {new Date().getFullYear()} clawdbhai. All rights reserved.</p>
                <p>Vibe coded by yours truly with <span className="text-slate-900 font-bold">Claude Code</span></p>
              </div>
            </div>
            <div className="font-mono text-[10px] text-slate-500 tracking-[0.15em] uppercase text-right leading-loose">
              <Link href="/agent-marketplace">
                <span className="hover:text-black transition-colors block cursor-pointer">Marketplace</span>
              </Link>
              <Link href="/login">
                <span className="hover:text-black transition-colors block cursor-pointer">OpenClaw Online</span>
              </Link>
              <Link href="/landing">
                <span className="hover:text-black transition-colors block cursor-pointer">About</span>
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
