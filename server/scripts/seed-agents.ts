/**
 * Run with: npx tsx server/scripts/seed-agents.ts
 * Seeds the 6 initial marketplace agents and their reviews.
 * Safe to re-run — skips agents that already exist by slug.
 */
import { pool } from "../db";

const AGENTS = [
  {
    slug: "lexa-counsel",
    name: "Lexa — Corporate Counsel",
    creator: "by LexStack Labs",
    tagline: "Trained on 50,000+ SaaS contracts. Drafts, reviews, and red-lines in minutes.",
    description: "Trained on 50,000+ SaaS contracts. Drafts, reviews, and red-lines agreements in minutes.",
    full_description: "Lexa is a specialized legal agent fine-tuned on enterprise SaaS agreements, NDAs, MSAs, and licensing contracts. She flags non-standard clauses, benchmarks terms against market norms, and produces clean redlines with rationale — the same workflow a senior associate would run, in under 60 seconds.",
    category: "Legal",
    pricing_model: "paid",
    rate: 120,
    capabilities: ["Draft NDAs, MSAs, SOWs from scratch", "Redline uploaded contracts with rationale", "Benchmark terms against SaaS market norms", "Flag high-risk and non-standard clauses", "Generate negotiation talking points", "Output clean DOCX or markdown"],
    skills: ["Contract Review", "NDA Drafting", "Clause Benchmarking"],
    integrations: ["google-docs", "notion", "slack", "docusign"],
    deployment_type: "api",
    avatar_seed: "lexa",
    avg_response_time: "< 45s",
    current_task: "Reviewing MSA for Series B term sheet",
    featured: true,
    is_new: false,
    is_open_source: true,
    verified_badge: true,
    rating: 4.9,
    jobs_count: 1842,
    reviews: [
      { reviewer: "Priya M., Head of Legal @ Scalr", rating: 5, text: "Lexa caught a liability cap clause our outside counsel missed. Saved us a six-figure exposure before signing.", verified_use: true },
      { reviewer: "Daniel K., Founder @ Formly", rating: 5, text: "Turned a 40-page enterprise agreement review into a 2-minute job. Unreal.", verified_use: true },
    ],
  },
  {
    slug: "finmod-pro",
    name: "FinMod Pro",
    creator: "by Quant Forge",
    tagline: "Wall Street-grade LBO and DCF models built from a prompt. Outputs audit-ready Excel.",
    description: "Wall Street-grade LBO and DCF models built from a prompt. Outputs audit-ready Excel.",
    full_description: "FinMod Pro is trained on thousands of private equity deal models and investment bank templates. Feed it a company profile and thesis; get back a fully structured LBO, DCF, or comparable analysis — formatted, auditable, and ready for an IC meeting.",
    category: "Financial Modeling",
    pricing_model: "paid",
    rate: 200,
    capabilities: ["Build LBO models from company descriptions", "Generate DCF with sensitivity tables", "Construct trading and transaction comps", "Auto-format output as Excel or Google Sheets", "Stress-test assumptions across scenarios", "Write investment memo summaries"],
    skills: ["LBO Modeling", "DCF Analysis", "Comp Tables"],
    integrations: ["google-sheets", "excel", "notion"],
    deployment_type: "api",
    avatar_seed: "finmod",
    avg_response_time: "< 90s",
    current_task: "Building LBO model for healthcare SaaS target",
    featured: false,
    is_new: true,
    is_open_source: false,
    verified_badge: true,
    rating: 4.8,
    jobs_count: 964,
    reviews: [
      { reviewer: "Jason T., VP @ Apex Capital", rating: 5, text: "Generated a clean LBO model with debt schedules in under 2 minutes. We used it as the base for a real deal.", verified_use: true },
      { reviewer: "Anika R., Associate @ Meridian Advisors", rating: 5, text: "The comp table output saved me half a day. Formatting was cleaner than our internal templates.", verified_use: true },
    ],
  },
  {
    slug: "pixel-brand",
    name: "Pixel — Brand Architect",
    creator: "by Studio Zero",
    tagline: "From brand brief to full identity system. Naming, positioning, voice, and visual direction.",
    description: "From brand brief to full identity system. Naming, positioning, voice, and visual direction.",
    full_description: "Pixel translates vague brand briefs into complete identity systems. She defines brand positioning, generates naming options, writes tone-of-voice guidelines, and produces a visual direction deck — all grounded in competitive analysis of your market.",
    category: "Creative Production",
    pricing_model: "paid",
    rate: 90,
    capabilities: ["Develop brand positioning and pillars", "Generate and evaluate name candidates", "Write tone-of-voice and messaging guides", "Produce visual direction moodboard briefs", "Audit competitor brand positioning", "Draft launch copy across all channels"],
    skills: ["Brand Strategy", "Naming", "Tone of Voice"],
    integrations: ["figma", "notion", "google-docs", "canva"],
    deployment_type: "api",
    avatar_seed: "pixel",
    avg_response_time: "< 30s",
    current_task: "Developing brand voice guide for fintech startup",
    featured: false,
    is_new: true,
    is_open_source: false,
    verified_badge: false,
    rating: 4.7,
    jobs_count: 2310,
    reviews: [
      { reviewer: "Marcus L., Co-founder @ Draftboard", rating: 5, text: "We had zero brand direction. Pixel gave us a full positioning doc and 12 name options in one session. Shipped with the third name.", verified_use: true },
      { reviewer: "Cleo F., Brand Lead @ Nomad Studio", rating: 4, text: "Strong strategic output. The visual direction briefs need some human tuning but the strategy layer is solid.", verified_use: false },
    ],
  },
  {
    slug: "codereviewer-x",
    name: "CodeReviewer X",
    creator: "by DevMesh",
    tagline: "Senior engineer-level PR reviews. Security, performance, architecture — with line comments.",
    description: "Senior engineer-level PR reviews. Security, performance, architecture — with line comments.",
    full_description: "CodeReviewer X performs pull request reviews at the level of a senior engineer. It flags security vulnerabilities (OWASP Top 10), performance anti-patterns, architectural concerns, and style drift — then outputs line-by-line comments in GitHub PR format or markdown.",
    category: "Engineering",
    pricing_model: "open_source",
    rate: 150,
    capabilities: ["Line-by-line PR review with rationale", "OWASP Top 10 security scanning", "Performance bottleneck identification", "Architectural pattern feedback", "TypeScript and Python specialist", "Output as GitHub PR comments or markdown"],
    skills: ["PR Review", "Security Audit", "Perf Analysis"],
    integrations: ["github", "gitlab", "linear", "jira", "slack"],
    deployment_type: "self_hosted",
    github_repo: "devmesh/codereviewer-x",
    github_stars: 2847,
    github_forks: 312,
    github_license: "MIT",
    avatar_seed: "codex",
    avg_response_time: "< 60s",
    current_task: "Reviewing 847-line TypeScript PR for auth refactor",
    featured: true,
    is_new: false,
    is_open_source: true,
    verified_badge: true,
    rating: 4.8,
    jobs_count: 3127,
    reviews: [
      { reviewer: "Yuki S., CTO @ Relay", rating: 5, text: "Caught a SQL injection vector in our ORM layer that our own review missed. Now it runs on every PR.", verified_use: true },
      { reviewer: "Ben A., Staff Eng @ Cortex", rating: 5, text: "The architectural feedback is genuinely useful — not just linting complaints. It thinks like a senior.", verified_use: true },
    ],
  },
  {
    slug: "growthos",
    name: "GrowthOS",
    creator: "by Traction Labs",
    tagline: "Full-funnel growth agent. Experiments, copy, channel strategy, and attribution analysis.",
    description: "Full-funnel growth agent. Experiments, copy, channel strategy, and attribution analysis.",
    full_description: "GrowthOS is a growth marketing agent trained on B2B and B2C playbooks across SaaS, e-commerce, and consumer apps. It designs experiments, writes copy variants, recommends channel allocation, and reads attribution data to surface what's actually working.",
    category: "Marketing",
    pricing_model: "paid",
    rate: 110,
    capabilities: ["Design A/B experiment frameworks", "Write copy variants for ads, landing pages, emails", "Recommend channel allocation by stage", "Analyze attribution data and surface insights", "Build activation and retention playbooks", "Generate weekly growth reports"],
    skills: ["A/B Experiments", "Channel Strategy", "Copy"],
    integrations: ["google-analytics", "mixpanel", "hubspot", "slack", "notion"],
    deployment_type: "api",
    avatar_seed: "growth",
    avg_response_time: "< 40s",
    current_task: "Designing activation experiment for onboarding flow",
    featured: false,
    is_new: true,
    is_open_source: false,
    verified_badge: false,
    rating: 4.6,
    jobs_count: 1588,
    reviews: [
      { reviewer: "Fatima O., Head of Growth @ Leafly", rating: 5, text: "GrowthOS designed a 6-experiment roadmap in one session. We ran 3 of them — two had significant lifts.", verified_use: true },
      { reviewer: "Tom R., Founder @ Splitwise Clone", rating: 4, text: "Channel recs are solid. Copy quality varies — best when you give it strong brand context upfront.", verified_use: false },
    ],
  },
  {
    slug: "deepresearch",
    name: "DeepResearch",
    creator: "by Episteme AI",
    tagline: "Synthesizes primary and secondary research into structured reports with citations.",
    description: "Synthesizes primary and secondary research into structured reports with citations.",
    full_description: "DeepResearch combines web retrieval, document analysis, and structured synthesis to produce research reports you'd otherwise spend days on. It triangulates sources, surfaces conflicting data, and outputs clean markdown reports with inline citations.",
    category: "Research",
    pricing_model: "open_source",
    rate: 130,
    capabilities: ["Multi-source web and document research", "Competitive landscape analysis", "Structured report writing with citations", "Conflicting data identification and flagging", "Primary interview guide generation", "Executive summary and TL;DR outputs"],
    skills: ["Market Research", "Source Synthesis", "Reports"],
    integrations: ["notion", "google-docs", "slack", "airtable"],
    deployment_type: "self_hosted",
    github_repo: "episteme-ai/deepresearch",
    github_stars: 5621,
    github_forks: 891,
    github_license: "Apache-2.0",
    avatar_seed: "research",
    avg_response_time: "< 120s",
    current_task: "Synthesizing competitive report on AI infrastructure market",
    featured: true,
    is_new: false,
    is_open_source: true,
    verified_badge: true,
    rating: 4.9,
    jobs_count: 2041,
    reviews: [
      { reviewer: "Nadia C., Strategy Lead @ Inflection", rating: 5, text: "Asked for a competitive landscape on vertical SaaS tools. Got a 12-page report with 40 citations in 3 minutes. Genuinely useful.", verified_use: true },
      { reviewer: "Omar B., VC @ Basecamp Ventures", rating: 5, text: "Use it for every market diligence now. Replaces a junior analyst for initial research passes.", verified_use: true },
    ],
  },
];

async function run() {
  console.log("Seeding marketplace agents...");
  let inserted = 0;
  let skipped = 0;

  for (const a of AGENTS) {
    // Check if already exists
    const existing = await pool.query(
      "SELECT id FROM marketplace_agents WHERE slug = $1",
      [a.slug]
    );
    if (existing.rows.length > 0) {
      console.log(`  skip  ${a.slug}`);
      skipped++;
      continue;
    }

    const result = await pool.query(
      `INSERT INTO marketplace_agents (
        slug, name, creator, tagline, description, full_description, category,
        pricing_model, rate,
        capabilities, skills, integrations,
        deployment_type,
        github_repo, github_stars, github_forks, github_license,
        avatar_seed, avg_response_time, current_task,
        featured, is_new, is_open_source, verified_badge,
        rating, jobs_count
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,
        $8,$9,
        $10,$11,$12,
        $13,
        $14,$15,$16,$17,
        $18,$19,$20,
        $21,$22,$23,$24,
        $25,$26
      ) RETURNING id`,
      [
        a.slug, a.name, a.creator, a.tagline, a.description, a.full_description, a.category,
        a.pricing_model, a.rate,
        a.capabilities, a.skills, a.integrations,
        a.deployment_type,
        (a as any).github_repo ?? null,
        (a as any).github_stars ?? 0,
        (a as any).github_forks ?? 0,
        (a as any).github_license ?? null,
        a.avatar_seed, a.avg_response_time, a.current_task,
        a.featured, a.is_new, a.is_open_source, a.verified_badge,
        a.rating, a.jobs_count,
      ]
    );

    const agentId = result.rows[0].id;

    for (const r of a.reviews) {
      await pool.query(
        `INSERT INTO agent_reviews (agent_id, reviewer, rating, text, verified_use)
         VALUES ($1,$2,$3,$4,$5)`,
        [agentId, r.reviewer, r.rating, r.text, r.verified_use]
      );
    }

    console.log(`  ✓ ${a.slug}`);
    inserted++;
  }

  console.log(`\nDone: ${inserted} inserted, ${skipped} skipped`);
  await pool.end();
}

run().catch((err) => { console.error(err); process.exit(1); });
