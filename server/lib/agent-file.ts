/**
 * Agent File Generator
 * Produces a .clawdbot JSON file from a marketplace agent row.
 * The file is a portable, runnable agent definition for OpenClaw.
 */
import { groq, SEARCH_MODEL } from "./groq";
import type { MarketplaceAgent } from "@shared/schema";

export interface ClawdbotFile {
  clawdbhai_agent: "1.0";
  name: string;
  slug: string;
  version: string;
  author: string;
  category: string;
  description: string;
  soul: string;
  model: string;
  tools: string[];
  skills: string[];
  integrations: string[];
  example_tasks: string[];
  marketplace_url: string;
}

// Default tools per category
const CATEGORY_TOOLS: Record<string, string[]> = {
  "Legal":               ["web_search", "web_fetch", "exec"],
  "Financial Modeling":  ["web_search", "web_fetch", "exec"],
  "Creative Production": ["web_search", "web_fetch"],
  "Engineering":         ["web_search", "web_fetch", "exec"],
  "Marketing":           ["web_search", "web_fetch"],
  "Research":            ["web_search", "web_fetch", "exec"],
};

async function generateSoul(agent: MarketplaceAgent): Promise<string> {
  const capabilities = (agent.capabilities as string[] | null) ?? [];
  const skills = (agent.skills as string[] | null) ?? [];

  const response = await groq.chat.completions.create({
    model: SEARCH_MODEL,
    messages: [
      {
        role: "system",
        content: `Write a concise, powerful system prompt (soul) for an AI agent.
Rules:
- 3-5 sentences max
- First person, present tense ("You are...")
- Establish who they are, depth of expertise, working style, output quality bar
- Be specific to the domain — not generic AI assistant boilerplate
- No disclaimers, no "I'm an AI" caveats
Return only the system prompt text, nothing else.`,
      },
      {
        role: "user",
        content: `Agent name: ${agent.name}
Category: ${agent.category}
Description: ${agent.description}
${agent.fullDescription ? `Full description: ${agent.fullDescription}` : ""}
Capabilities: ${capabilities.join(", ")}
Skills: ${skills.join(", ")}`,
      },
    ],
    temperature: 0.35,
    max_tokens: 220,
  });

  return (
    response.choices[0].message.content?.trim() ??
    `You are ${agent.name}, an expert AI agent specializing in ${agent.category}. You deliver precise, high-quality work on every task.`
  );
}

export async function generateAgentFile(agent: MarketplaceAgent): Promise<ClawdbotFile> {
  const soul = await generateSoul(agent);
  const tools = CATEGORY_TOOLS[agent.category] ?? ["web_search", "web_fetch"];
  const skills = (agent.skills as string[] | null) ?? [];
  const integrations = (agent.integrations as string[] | null) ?? [];
  const capabilities = (agent.capabilities as string[] | null) ?? [];

  // Use first 3 capabilities as example tasks, or fall back to a generic one
  const exampleTasks =
    capabilities.slice(0, 3).length > 0
      ? capabilities.slice(0, 3)
      : [`Help me with a ${agent.category.toLowerCase()} task`];

  return {
    clawdbhai_agent: "1.0",
    name: agent.name,
    slug: agent.slug,
    version: "1.0.0",
    author: agent.creator ?? "community",
    category: agent.category,
    description: agent.description,
    soul,
    model: "claude-sonnet",
    tools,
    skills,
    integrations,
    example_tasks: exampleTasks,
    marketplace_url: `https://clawdbhai.com/agent-marketplace/${agent.slug}`,
  };
}
