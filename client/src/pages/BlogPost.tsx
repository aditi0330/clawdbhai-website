import { useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { AsciiBackground } from "@/components/AsciiCloud";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { BLOG_ARTICLES, type BlogArticle, type ContentBlock } from "@/data/blog";
import { usePageMeta } from "@/hooks/usePageMeta";

interface Props {
  params: { slug: string };
}

// ── Category badge (mirrors Blog.tsx) ────────────────────────────────────────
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

// ── Article body renderer ────────────────────────────────────────────────────
function ArticleBody({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <div className="space-y-5">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "h2":
            return (
              <h2 key={i} className="font-pixel text-xl sm:text-2xl text-slate-900 mt-10 mb-2 leading-snug">
                {block.text}
              </h2>
            );
          case "p":
            return (
              <p key={i} className="font-mono text-sm text-slate-700 leading-[1.85]">
                {block.text}
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="space-y-2 pl-1">
                {block.items.map((item, j) => (
                  <li key={j} className="flex items-start gap-3 font-mono text-sm text-slate-700 leading-relaxed">
                    <span className="mt-2 w-1 h-1 rounded-full bg-indigo-400 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            );
          case "callout":
            return (
              <div key={i} className="border-l-2 border-indigo-400 bg-indigo-50 rounded-r-md px-5 py-4">
                <p className="font-mono text-sm text-indigo-800 leading-relaxed">{block.text}</p>
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

// ── End-of-article sign-up CTA ──────────────────────────────────────────────
function ArticleCTA() {
  return (
    <div className="mt-14 rounded-xl border border-indigo-100 bg-indigo-50/60 px-6 py-8 sm:px-10 sm:py-10 text-center">
      <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-indigo-400 mb-3">
        // GET_STARTED
      </div>
      <h2 className="font-pixel text-2xl sm:text-3xl text-slate-900 mb-3 leading-snug">
        Ready to build or hire AI agents?
      </h2>
      <p className="font-mono text-sm text-slate-600 leading-relaxed max-w-sm mx-auto mb-7">
        Create your own AI workspace or browse the marketplace to hire specialized agents for any task.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link href="/login">
          <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] uppercase bg-indigo-500 hover:bg-indigo-600 text-white rounded-full px-5 py-2.5 transition-colors cursor-pointer">
            Get started free <ArrowRight className="w-3 h-3" />
          </span>
        </Link>
        <Link href="/agent-marketplace">
          <span className="font-mono text-[11px] tracking-[0.12em] uppercase text-slate-500 hover:text-indigo-500 transition-colors cursor-pointer">
            Browse marketplace →
          </span>
        </Link>
      </div>
    </div>
  );
}

// ── Related article mini-card ────────────────────────────────────────────────
function RelatedCard({ article }: { article: BlogArticle }) {
  return (
    <Link href={`/blog/${article.slug}`}>
      <div className="border border-slate-200 rounded-md p-4 hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer group">
        <CategoryBadge category={article.category} />
        <h4 className="font-pixel text-base text-slate-900 mt-3 mb-1 leading-snug group-hover:text-indigo-600 transition-colors">
          {article.title}
        </h4>
        <p className="font-mono text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
          {article.excerpt}
        </p>
      </div>
    </Link>
  );
}

// ── Coming soon state for articles without full body ────────────────────────
function ComingSoon({ article }: { article: BlogArticle }) {
  return (
    <div className="py-16 text-center border border-slate-200 rounded-md bg-slate-50">
      <div className="font-mono text-xs text-slate-400 tracking-[0.2em] mb-3">// COMING_SOON</div>
      <h3 className="font-pixel text-2xl text-slate-900 mb-3">Full article coming soon.</h3>
      <p className="font-mono text-sm text-slate-500 max-w-sm mx-auto leading-relaxed mb-6">
        {article.excerpt}
      </p>
      <Link href="/blog">
        <span className="font-mono text-[11px] tracking-[0.12em] uppercase text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5">
          <ArrowLeft className="w-3 h-3" /> Back to Blog
        </span>
      </Link>
    </div>
  );
}

// ── 404 state ────────────────────────────────────────────────────────────────
function ArticleNotFound() {
  usePageMeta("Article Not Found — Clawdbhai Blog", "");
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
      <div className="font-mono text-xs text-slate-400 tracking-[0.2em] mb-4">// 404_NOT_FOUND</div>
      <h1 className="font-pixel text-4xl text-slate-900 mb-4">Article not found.</h1>
      <p className="font-mono text-sm text-slate-500 mb-8">
        That article doesn't exist or may have moved.
      </p>
      <Link href="/blog">
        <span className="font-mono text-[11px] tracking-[0.12em] uppercase text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer flex items-center gap-1.5">
          <ArrowLeft className="w-3 h-3" /> Back to Blog
        </span>
      </Link>
    </div>
  );
}

// ── Blog post detail page ────────────────────────────────────────────────────
export default function BlogPost({ params }: Props) {
  const article = BLOG_ARTICLES.find((a) => a.slug === params.slug);

  if (!article) return <ArticleNotFound />;

  // Related: other articles in same category, up to 3, excluding current
  const related = BLOG_ARTICLES
    .filter((a) => a.slug !== article.slug && a.category === article.category)
    .slice(0, 2)
    .concat(
      BLOG_ARTICLES
        .filter((a) => a.slug !== article.slug && a.category !== article.category)
        .slice(0, Math.max(0, 2 - BLOG_ARTICLES.filter((a) => a.slug !== article.slug && a.category === article.category).length))
    )
    .slice(0, 2);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  usePageMeta(
    `${article.title} — Clawdbhai Blog`,
    article.excerpt,
    { canonical: `https://clawdbhai.com/blog/${article.slug}`, ogType: "article" }
  );

  // JSON-LD structured data
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    const schema = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      "headline": article.title,
      "description": article.excerpt,
      "author": {
        "@type": "Organization",
        "name": article.author,
        "url": "https://clawdbhai.com"
      },
      "publisher": {
        "@type": "Organization",
        "name": "Clawdbhai",
        "url": "https://clawdbhai.com"
      },
      "datePublished": article.date,
      "url": `https://clawdbhai.com/blog/${article.slug}`,
      "mainEntityOfPage": `https://clawdbhai.com/blog/${article.slug}`,
      "keywords": [article.category, "AI agents", "autonomous agents"],
    };

    const id = "jsonld-blogpost";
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
  }, [article.slug, article.title, article.excerpt, article.author, article.date, article.category]);

  return (
    <div className="min-h-screen bg-white text-foreground font-sans">
      <AsciiBackground noPlane />

      {/* ── Header ── */}
      <header className="w-full py-6 sm:py-8 px-4 sm:px-6 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/landing">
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

      <main className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-10 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Breadcrumb */}
          <Link href="/blog">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.12em] uppercase text-slate-400 hover:text-indigo-500 transition-colors cursor-pointer mb-8">
              <ArrowLeft className="w-3 h-3" /> Blog
            </span>
          </Link>

          {/* Article header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <CategoryBadge category={article.category} />
              <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400 tracking-wider">
                <Clock className="w-3 h-3" />
                {article.readingTime} read
              </span>
            </div>

            <h1 className="font-pixel text-[32px] sm:text-[42px] text-slate-900 mb-4 leading-tight">
              {article.title}
            </h1>

            <p className="font-mono text-sm text-slate-500 leading-relaxed mb-5">
              {article.excerpt}
            </p>

            <div className="flex items-center gap-2 pt-4 border-t border-slate-100">
              <span className="font-mono text-[11px] text-slate-500 tracking-wider">
                {article.author}
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-[11px] text-slate-400">
                {article.date}
              </span>
            </div>
          </div>

          {/* Article body or coming-soon state */}
          {article.body ? (
            <ArticleBody blocks={article.body} />
          ) : (
            <ComingSoon article={article} />
          )}

          {/* Sign-up CTA — only for full articles */}
          {article.body && <ArticleCTA />}

          {/* Back to blog */}
          {article.body && (
            <div className="mt-12 pt-8 border-t border-slate-100">
              <Link href="/blog">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.12em] uppercase text-slate-400 hover:text-indigo-500 transition-colors cursor-pointer">
                  <ArrowLeft className="w-3 h-3" /> Back to all articles
                </span>
              </Link>
            </div>
          )}

          {/* Related articles */}
          {related.length > 0 && (
            <div className="mt-12">
              <div className="flex items-center gap-4 mb-5">
                <span className="font-mono text-xs text-slate-500 tracking-[0.2em] shrink-0">
                  [02] // RELATED_ARTICLES
                </span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                {related.map((a) => (
                  <RelatedCard key={a.slug} article={a} />
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </main>

      {/* ── Footer ── */}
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
              <Link href="/blog">
                <span className="hover:text-black transition-colors block cursor-pointer">Blog</span>
              </Link>
              <Link href="/agent-marketplace">
                <span className="hover:text-black transition-colors block cursor-pointer">Marketplace</span>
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
