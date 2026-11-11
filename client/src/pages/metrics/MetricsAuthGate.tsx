import { useState } from "react";
import { useMetricsAuth } from "./hooks/useMetricsAuth";

interface MetricsAuthGateProps {
  children: React.ReactNode;
}

export function MetricsAuthGate({ children }: MetricsAuthGateProps) {
  const { isAuthed, login } = useMetricsAuth();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (isAuthed) return <>{children}</>;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (trimmed.length < 50) {
      setError("Token must be at least 50 characters.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/metrics/providers", {
        headers: { Authorization: `Bearer ${trimmed}` },
      });
      if (res.status === 401) {
        setError("Invalid token.");
        setLoading(false);
        return;
      }
      login(trimmed);
    } catch {
      setError("Could not reach server.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-6 py-5 space-y-1">
          <h1 className="text-xl font-semibold text-foreground">
            Metrics Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your access token to view metrics.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="metrics-token"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Access token
            </label>
            <input
              id="metrics-token"
              type="password"
              className="flex h-11 w-full rounded-lg border border-border bg-background px-4 text-sm text-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="Paste token"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoFocus
              disabled={loading}
            />
          </div>
          {error && (
            <p className="text-sm text-red-500">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loading ? "Verifying..." : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
