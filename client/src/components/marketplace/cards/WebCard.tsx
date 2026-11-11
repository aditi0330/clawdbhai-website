interface WebResult {
  title: string;
  url: string;
  description: string;
  favicon?: string;
}

interface Props {
  web: WebResult;
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return url;
  }
}

export function WebCard({ web }: Props) {
  return (
    <div className="border border-slate-200 bg-white rounded-md p-4 mt-2">
      <div className="flex items-start gap-3 mb-2">
        <div className="w-10 h-10 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
          {web.favicon ? (
            <img src={web.favicon} alt="" className="w-5 h-5 object-contain" />
          ) : (
            <span className="font-mono text-xs text-slate-500">🌐</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-bold text-slate-900 truncate">
              {web.title}
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-full text-slate-500 tracking-wider">
              WEB
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-500">{hostname(web.url)}</span>
        </div>
      </div>

      {web.description && (
        <p className="font-mono text-xs text-slate-600 leading-relaxed mb-3 line-clamp-2">
          {web.description}
        </p>
      )}

      <div className="pt-3 border-t border-slate-100 flex justify-end">
        <a
          href={web.url}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-[10px] tracking-wider text-slate-600 hover:text-slate-900 transition-colors"
        >
          Visit Site →
        </a>
      </div>
    </div>
  );
}
