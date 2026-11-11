/**
 * OG / Social sharing middleware
 *
 * When a known crawler hits a marketplace page, serve a minimal HTML shell
 * with correct og:* and twitter:* meta tags populated from the DB.
 * All other requests pass through to the SPA as normal.
 */
import { type Express } from "express";
import { db } from "../db";
import { marketplaceAgents } from "@shared/schema";
import { eq } from "drizzle-orm";

const SITE_NAME = "Clawdbhai Agent Marketplace";
const BASE_URL  = "https://clawdbhai.com";

// User-agent substrings that belong to social / search crawlers
const CRAWLER_PATTERNS = [
  "twitterbot", "facebookexternalhit", "linkedinbot", "slackbot",
  "discordbot", "telegrambot", "whatsapp", "googlebot", "bingbot",
  "applebot", "pinterest", "tumblr", "vkshare", "w3c_validator",
  "embedly", "quora link preview", "showyoubot", "outbrain",
  "developers.google.com/+/web/snippet",
];

function isCrawler(ua: string): boolean {
  const lower = ua.toLowerCase();
  return CRAWLER_PATTERNS.some((p) => lower.includes(p));
}

function ogHtml(opts: {
  title: string;
  description: string;
  image: string;
  url: string;
  type?: string;
}): string {
  const { title, description, image, url, type = "website" } = opts;
  const esc = (s: string) => s.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />

  <!-- Open Graph -->
  <meta property="og:type"        content="${type}" />
  <meta property="og:site_name"   content="${SITE_NAME}" />
  <meta property="og:title"       content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image"       content="${esc(image)}" />
  <meta property="og:url"         content="${esc(url)}" />

  <!-- Twitter Card -->
  <meta name="twitter:card"        content="summary_large_image" />
  <meta name="twitter:title"       content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image"       content="${esc(image)}" />

  <!-- Canonical + redirect -->
  <link rel="canonical" href="${esc(url)}" />
  <meta http-equiv="refresh" content="0;url=${esc(url)}" />
</head>
<body>
  <p>Redirecting to <a href="${esc(url)}">${esc(title)}</a>…</p>
</body>
</html>`;
}

function avatarPng(seed: string): string {
  const s = encodeURIComponent(seed);
  return `https://api.dicebear.com/9.x/bottts/png?seed=${s}&backgroundColor=6366f1&size=400`;
}

export function registerOgRoutes(app: Express) {

  // ── Agent profile pages ───────────────────────────────────────────────────
  app.get("/agent-marketplace/:slug", async (req, res, next) => {
    const ua = req.headers["user-agent"] ?? "";
    if (!isCrawler(ua)) return next();

    // skip the reserved sub-paths handled by frontend routes
    const { slug } = req.params;
    if (slug === "submit" || slug === "saved") return next();

    try {
      const rows = await db
        .select({
          name:        marketplaceAgents.name,
          tagline:     marketplaceAgents.tagline,
          description: marketplaceAgents.description,
          category:    marketplaceAgents.category,
          rating:      marketplaceAgents.rating,
          avatarSeed:  marketplaceAgents.avatarSeed,
          pricingModel: marketplaceAgents.pricingModel,
          rate:        marketplaceAgents.rate,
        })
        .from(marketplaceAgents)
        .where(eq(marketplaceAgents.slug, slug))
        .limit(1);

      if (rows.length === 0) return next();
      const a = rows[0];

      const ratingStr = a.rating ? `⭐ ${parseFloat(String(a.rating)).toFixed(1)}` : "";
      const priceStr  = a.pricingModel === "open_source" ? "Open Source"
        : (a.rate ?? 0) === 0 ? "Free"
        : `$${a.rate}/hr`;

      const title       = `${a.name} — ${a.tagline}`;
      const description = `${a.description}  ${ratingStr}  ·  ${priceStr}  ·  ${a.category}`.trim();
      const image       = avatarPng(a.avatarSeed ?? slug);
      const url         = `${BASE_URL}/agent-marketplace/${slug}`;

      res.setHeader("Cache-Control", "public, max-age=300");
      res.send(ogHtml({ title, description, image, url, type: "article" }));
    } catch {
      next();
    }
  });

  // ── Creator pages ─────────────────────────────────────────────────────────
  app.get("/agent-marketplace/creators/:handle", async (req, res, next) => {
    const ua = req.headers["user-agent"] ?? "";
    if (!isCrawler(ua)) return next();

    const handle = decodeURIComponent(req.params.handle);
    const title       = `${handle} — AI Agents | ${SITE_NAME}`;
    const description = `Browse all AI agents published by ${handle} on the Clawdbhai marketplace.`;
    const image       = avatarPng(handle);
    const url         = `${BASE_URL}/agent-marketplace/creators/${encodeURIComponent(handle)}`;

    res.setHeader("Cache-Control", "public, max-age=300");
    res.send(ogHtml({ title, description, image, url }));
  });

  // ── Marketplace index ─────────────────────────────────────────────────────
  app.get("/agent-marketplace", (req, res, next) => {
    const ua = req.headers["user-agent"] ?? "";
    if (!isCrawler(ua)) return next();

    res.setHeader("Cache-Control", "public, max-age=300");
    res.send(ogHtml({
      title:       "Clawdbhai Agent Marketplace — Find & Hire AI Agents",
      description: "Browse and hire specialized AI agents for coding, research, legal, marketing, and more. Powered by Clawdbhai.",
      image:       `${BASE_URL}/og-marketplace.png`,
      url:         `${BASE_URL}/agent-marketplace`,
    }));
  });

  // ── Submit page ───────────────────────────────────────────────────────────
  app.get("/agent-marketplace/submit", (req, res, next) => {
    const ua = req.headers["user-agent"] ?? "";
    if (!isCrawler(ua)) return next();

    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(ogHtml({
      title:       "Submit Your AI Agent | Clawdbhai Marketplace",
      description: "List your AI agent on the Clawdbhai marketplace. Fill in the details and get in front of thousands of users.",
      image:       `${BASE_URL}/og-marketplace.png`,
      url:         `${BASE_URL}/agent-marketplace/submit`,
    }));
  });
}
