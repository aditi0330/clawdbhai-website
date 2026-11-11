import { useQuery } from "@tanstack/react-query";
import { getMetricsToken } from "./useMetricsAuth";

async function authedFetch(url: string) {
  const token = getMetricsToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
  return res.json();
}

export function useTokenMetrics(days = 1) {
  return useQuery({
    queryKey: ["metrics", "tokens", days],
    queryFn: () => authedFetch(`/api/metrics/tokens?days=${days}`),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

export function useProviderStatus() {
  return useQuery({
    queryKey: ["metrics", "providers"],
    queryFn: () => authedFetch("/api/metrics/providers"),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function usePerfMetrics(days = 1) {
  return useQuery({
    queryKey: ["metrics", "perf", days],
    queryFn: () => authedFetch(`/api/metrics/perf?days=${days}`),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

export function useCronRuns(limit = 50, offset = 0) {
  return useQuery({
    queryKey: ["metrics", "cron-runs", limit, offset],
    queryFn: () => authedFetch(`/api/metrics/cron-runs?limit=${limit}&offset=${offset}`),
    staleTime: 30_000,
  });
}
