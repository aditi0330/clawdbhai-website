const OPENAI_ADMIN_KEY = process.env.OPENAI_ADMIN_KEY || "";
const BASE = "https://api.openai.com/v1/organization";

async function openaiGet(path: string): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${OPENAI_ADMIN_KEY}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI API ${res.status}: ${text}`);
  }
  return res.json();
}

interface OpenAIDailyCost {
  date: string;
  cost: number;
}

interface OpenAIModelCost {
  model: string;
  cost: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  requests: number;
}

interface OpenAIUsageResult {
  daily: OpenAIDailyCost[];
  byModel: OpenAIModelCost[];
  totalCost: number;
  totalTokens: number;
  totalRequests: number;
}

export async function fetchOpenAIUsage(days: number): Promise<OpenAIUsageResult> {
  if (!OPENAI_ADMIN_KEY) {
    return { daily: [], byModel: [], totalCost: 0, totalTokens: 0, totalRequests: 0 };
  }

  const startTime = Math.floor((Date.now() - days * 86_400_000) / 1000);

  // Fetch daily costs, per-model costs, and token usage in parallel
  const [costsData, costsByModel, completionsData] = await Promise.all([
    openaiGet(`/costs?start_time=${startTime}&bucket_width=1d&limit=180`),
    openaiGet(`/costs?start_time=${startTime}&bucket_width=1d&group_by=line_item&limit=180`),
    openaiGet(`/usage/completions?start_time=${startTime}&bucket_width=1d&group_by=model&limit=31`),
  ]);

  // Parse daily costs
  const daily: OpenAIDailyCost[] = [];
  let totalCost = 0;
  for (const bucket of costsData.data || []) {
    const dayCost = (bucket.results || []).reduce(
      (s: number, r: any) => s + parseFloat(r.amount?.value || "0"),
      0,
    );
    totalCost += dayCost;
    daily.push({
      date: (bucket.start_time_iso as string).slice(0, 10),
      cost: Number(dayCost.toFixed(4)),
    });
  }

  // Parse per-model costs from line_item breakdown
  // line_items look like "gpt-4o-2024-08-06, input" / "gpt-4o-2024-08-06, cached input" / "gpt-4o-2024-08-06, output"
  const modelCosts = new Map<string, number>();
  for (const bucket of costsByModel.data || []) {
    for (const r of bucket.results || []) {
      const lineItem = r.line_item || "";
      const model = lineItem.split(",")[0].trim();
      if (!model) continue;
      const amount = parseFloat(r.amount?.value || "0");
      modelCosts.set(model, (modelCosts.get(model) || 0) + amount);
    }
  }

  // Parse token usage by model
  const modelTokens = new Map<string, { input: number; output: number; requests: number }>();
  let totalTokens = 0;
  let totalRequests = 0;
  for (const bucket of completionsData.data || []) {
    for (const r of bucket.results || []) {
      const m = r.model || "unknown";
      const entry = modelTokens.get(m) || { input: 0, output: 0, requests: 0 };
      entry.input += r.input_tokens || 0;
      entry.output += r.output_tokens || 0;
      entry.requests += r.num_model_requests || 0;
      totalTokens += (r.input_tokens || 0) + (r.output_tokens || 0);
      totalRequests += r.num_model_requests || 0;
      modelTokens.set(m, entry);
    }
  }

  // Merge cost + token data per model
  const allModels = new Set([...modelCosts.keys(), ...modelTokens.keys()]);
  const byModel: OpenAIModelCost[] = [];
  for (const model of allModels) {
    const cost = modelCosts.get(model) || 0;
    const tokens = modelTokens.get(model) || { input: 0, output: 0, requests: 0 };
    if (cost > 0 || tokens.input + tokens.output > 0) {
      byModel.push({
        model,
        cost: Number(cost.toFixed(4)),
        input_tokens: tokens.input,
        output_tokens: tokens.output,
        total_tokens: tokens.input + tokens.output,
        requests: tokens.requests,
      });
    }
  }
  byModel.sort((a, b) => b.cost - a.cost);

  return {
    daily,
    byModel,
    totalCost: Number(totalCost.toFixed(2)),
    totalTokens,
    totalRequests,
  };
}
