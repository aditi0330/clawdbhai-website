import { Octokit } from "@octokit/rest";

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

export interface GitHubResult {
  name: string;
  fullName: string;
  description: string | null;
  url: string;
  stars: number;
  forks: number;
  license: string | null;
  language: string | null;
  lastCommit: string | null;
  topics: string[];
  hasAgentJson: boolean;
}

export async function searchGitHub(query: string, limit = 4): Promise<GitHubResult[]> {
  try {
    // Run two searches in parallel: topic-scoped + general keyword
    const [topicRes, keywordRes] = await Promise.all([
      octokit.search.repos({
        q: `${query} topic:ai-agent`,
        sort: "stars",
        order: "desc",
        per_page: Math.ceil(limit / 2),
      }).catch(() => ({ data: { items: [] } })),
      octokit.search.repos({
        q: `${query} agent in:name,description`,
        sort: "stars",
        order: "desc",
        per_page: limit,
      }).catch(() => ({ data: { items: [] } })),
    ]);

    // Merge and deduplicate by full_name
    const seen = new Set<string>();
    const merged = [...topicRes.data.items, ...keywordRes.data.items].filter((r) => {
      if (seen.has(r.full_name)) return false;
      seen.add(r.full_name);
      return true;
    }).slice(0, limit);

    return merged.map((repo) => ({
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description ?? null,
      url: repo.html_url,
      stars: repo.stargazers_count ?? 0,
      forks: repo.forks_count ?? 0,
      license: repo.license?.spdx_id ?? null,
      language: repo.language ?? null,
      lastCommit: repo.pushed_at ?? null,
      topics: repo.topics ?? [],
      hasAgentJson: (repo.topics ?? []).includes("agent-json"), // infer from topics, no extra API call
    }));
  } catch (err) {
    console.error("[github-search] error:", (err as Error).message);
    return [];
  }
}
