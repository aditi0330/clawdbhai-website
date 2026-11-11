export interface AgentDraft {
  name: string;
  tagline: string;
  category: string;
  soul: string;
  tools: string[];
  capabilities: string[];
  skills: string[];
  pricingModel: string;
  rate: number;
  avatarSeed: string;
}

export interface ParsedContent {
  type: "text" | "agent_draft";
  preText: string;
  postText: string;
  draft?: AgentDraft;
}

const PATTERN = /AGENT_DRAFT_START\n([\s\S]*?)\nAGENT_DRAFT_END/;

function toStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String).filter(Boolean);
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

export function parseAgentDraft(content: string): ParsedContent {
  const match = content.match(PATTERN);

  if (!match) {
    return { type: "text", preText: content, postText: "" };
  }

  try {
    const raw = JSON.parse(match[1]);

    const draft: AgentDraft = {
      name:         String(raw.name ?? "Untitled Agent"),
      tagline:      String(raw.tagline ?? ""),
      category:     String(raw.category ?? "Other"),
      soul:         String(raw.soul ?? ""),
      tools:        toStringArray(raw.tools),
      capabilities: toStringArray(raw.capabilities),
      skills:       toStringArray(raw.skills),
      pricingModel: raw.pricingModel === "paid" ? "paid" : "free",
      rate:         typeof raw.rate === "number" ? raw.rate : 0,
      avatarSeed:   String(raw.avatarSeed ?? raw.name?.split(" ")[0]?.toLowerCase() ?? "agent"),
    };

    if (!draft.name.trim()) {
      return { type: "text", preText: content, postText: "" };
    }

    const preText  = content.slice(0, match.index).trim();
    const postText = content.slice(match.index! + match[0].length).trim();

    return { type: "agent_draft", preText, postText, draft };
  } catch {
    return { type: "text", preText: content, postText: "" };
  }
}
