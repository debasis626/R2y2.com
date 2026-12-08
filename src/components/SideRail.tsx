import { Columns2, Globe, Home, Plus, Zap } from 'lucide-react';
import type { SavedBookmark } from '../types/browser';

interface SideRailProps {
  bookmarks: SavedBookmark[];
  activeUrl: string | null;
  isSplitView: boolean;
  onOpenUrl: (url: string) => void;
  onNewTab: () => void;
  onToggleSplitView: () => void;
}

export function SideRail({
  bookmarks,
  activeUrl,
  isSplitView,
  onOpenUrl,
  onNewTab,
  onToggleSplitView,
}: SideRailProps) {
  return (
    <aside
      aria-label="Quick Site Rail"
      className="hidden sm:flex flex-col items-center justify-between w-12 py-2.5 bg-[#121622] border-r border-slate-800/90 shrink-0 select-none"
    >
      <div className="flex flex-col items-center gap-2">
        {bookmarks.slice(0, 5).map((bm) => {
          const isActive = activeUrl === bm.url;
          const isR2Y2 = bm.url.includes('r2y2.com');
          return (
            <button
              key={bm.id}
              type="button"
              onClick={() => onOpenUrl(bm.url)}
              title={`${bm.title} (${bm.url})`}
              aria-label={bm.title}
              className={`flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isActive
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 border border-transparent'
              }`}
            >
              {isR2Y2 ? (
                bm.url.endsWith('/sites') ? (
                  <Zap className="w-4 h-4" />
                ) : (
                  <Home className="w-4 h-4" />
                )
              ) : (
                <Globe className="w-4 h-4" />
              )}
            </button>
          );
        })}

        <div className="w-6 h-px bg-slate-800 my-1" />

        <button
          type="button"
          onClick={onNewTab}
          title="Open New Tab (Alt+T)"
          aria-label="Open New Tab"
          className="flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onToggleSplitView}
          title={isSplitView ? 'Exit Side-by-Side Split View' : 'Side-by-Side Split View'}
          aria-label="Toggle Side-by-Side Split View"
          className={`flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            isSplitView
              ? 'bg-violet-500/20 text-violet-300 border border-violet-400/50'
              : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 border border-transparent'
          }`}
        >
          <Columns2 className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
