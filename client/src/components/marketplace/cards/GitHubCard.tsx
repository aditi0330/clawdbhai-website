import { Star, GitFork, Zap } from "lucide-react";

interface GitHubResult {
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

interface Props {
  repo: GitHubResult;
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "unknown";
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function GitHubCard({ repo }: Props) {
  return (
    <div className="border border-slate-200 bg-white rounded-md p-4 mt-2">
      <div className="flex items-start gap-3 mb-2">
        {/* GitHub icon */}
        <div className="w-10 h-10 rounded-md bg-slate-900 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.2 11.38.6.11.82-.26.82-.58v-2.03c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.21.09 1.85 1.24 1.85 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 013-.4c1.02 0 2.04.13 3 .4 2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58C20.57 21.8 24 17.3 24 12c0-6.63-5.37-12-12-12z"/>
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-bold text-slate-900 truncate">
              {repo.fullName}
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-full text-slate-600 tracking-wider">
              GITHUB
            </span>
            {repo.hasAgentJson && (
              <span className="font-mono text-[10px] px-2 py-0.5 bg-yellow-50 border border-yellow-200 rounded-full text-yellow-600 tracking-wider flex items-center gap-1">
                <Zap className="w-2.5 h-2.5" /> agent.json
              </span>
            )}
          </div>
          {repo.license && (
            <span className="font-mono text-[10px] text-slate-500">{repo.license}</span>
          )}
        </div>
      </div>

      {repo.description && (
        <p className="font-mono text-xs text-slate-600 leading-relaxed mb-3 line-clamp-2">
          {repo.description}
        </p>
      )}

      {repo.topics.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {repo.topics.slice(0, 4).map((t) => (
            <span
              key={t}
              className="font-mono text-[10px] px-2 py-0.5 border border-slate-200 rounded-full bg-slate-50 text-slate-600"
            >
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
        <div className="flex items-center gap-4 font-mono text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <Star className="w-3 h-3" />{repo.stars.toLocaleString()}
          </span>
          <span className="flex items-center gap-1">
            <GitFork className="w-3 h-3" />{repo.forks.toLocaleString()}
          </span>
          {repo.language && <span>{repo.language}</span>}
          <span>Updated {timeAgo(repo.lastCommit)}</span>
        </div>
        <div className="flex gap-3">
          <a
            href={repo.url}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[10px] tracking-wider text-slate-600 hover:text-slate-900 transition-colors"
          >
            View on GitHub →
          </a>
          <button className="font-mono text-[10px] tracking-wider text-indigo-500 hover:text-indigo-700 transition-colors">
            + Add to Marketplace
          </button>
        </div>
      </div>
    </div>
  );
}
