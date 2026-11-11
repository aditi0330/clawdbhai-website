export interface AgentReview {
  id: string;
  agentId: string;
  reviewer: string;
  rating: number;
  text: string | null;
  verifiedUse: boolean | null;
  createdAt: string | null;
}

// Agent type matches the Drizzle/PostgreSQL response from /api/agents
export interface Agent {
  id: string;          // UUID from DB
  slug: string;
  name: string;
  creator: string | null;
  tagline: string;
  description: string;
  fullDescription: string | null;
  category: string;
  subcategory: string | null;
  pricingModel: string;
  rate: number | null;
  capabilities: string[] | null;
  skills: string[] | null;
  integrations: string[] | null;
  deploymentType: string;
  githubRepo: string | null;
  githubStars: number | null;
  githubForks: number | null;
  githubLicense: string | null;
  avatarSeed: string | null;
  avatarUrl: string | null;
  currentTask: string | null;
  avgResponseTime: string | null;
  tags: string[] | null;
  status: string | null;
  verifiedBadge: boolean | null;
  featured: boolean | null;
  isNew: boolean | null;
  isOpenSource: boolean | null;
  rating: string | null;   // numeric comes back as string from pg
  jobsCount: number | null;
  viewCount: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  reviews?: AgentReview[];    // populated when fetching single agent
  installCount?: number;      // populated on list endpoint
  weeklyViews?: number;       // populated on single agent + trending endpoints
}

export const CATEGORIES = [
  "All",
  "Legal",
  "Financial Modeling",
  "Creative Production",
  "Engineering",
  "Marketing",
  "Research",
];

export const JOB_HISTORY = [
  {
    agent: "Lexa — Corporate Counsel",
    task: "NDA review for enterprise pilot",
    duration: "1m 12s",
    cost: "$2.40",
    avatarSeed: "lexa",
  },
  {
    agent: "DeepResearch",
    task: "Market sizing report — vertical SaaS",
    duration: "3m 08s",
    cost: "$6.50",
    avatarSeed: "research",
  },
  {
    agent: "GrowthOS",
    task: "Landing page copy — 3 variants",
    duration: "0m 55s",
    cost: "$1.70",
    avatarSeed: "growth",
  },
];
