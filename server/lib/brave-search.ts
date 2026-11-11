export interface WebResult {
  title: string;
  url: string;
  description: string;
  favicon?: string;
}

export async function searchWeb(query: string, limit = 3): Promise<WebResult[]> {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY;
  if (!apiKey) return [];

  try {
    const params = new URLSearchParams({
      q: query,
      count: String(limit),
      text_decorations: "false",
      search_lang: "en",
    });

    const response = await fetch(
      `https://api.search.brave.com/res/v1/web/search?${params}`,
      {
        headers: {
          "Accept": "application/json",
          "Accept-Encoding": "identity",
          "X-Subscription-Token": apiKey,
        },
      }
    );

    if (!response.ok) return [];

    const data = await response.json();
    const results: WebResult[] = (data.web?.results ?? []).map((r: any) => ({
      title: r.title ?? "",
      url: r.url ?? "",
      description: r.description ?? r.extra_snippets?.[0] ?? "",
      favicon: r.meta_url?.favicon ?? undefined,
    }));

    return results;
  } catch (err) {
    console.error("[brave-search] error:", err);
    return [];
  }
}
