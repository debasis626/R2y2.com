import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Columns2,
  ExternalLink,
  Globe,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import { normalizeAndValidateUrl, type SavedBookmark } from '../types/browser';

interface NewTabLauncherProps {
  bookmarks: SavedBookmark[];
  isSplitView: boolean;
  onNavigate: (url: string) => void;
  onOpenInSplit: (url: string) => void;
  onAddBookmark: (title: string, url: string) => void;
  onRemoveBookmark: (id: string) => void;
}

export function NewTabLauncher({
  bookmarks,
  isSplitView,
  onNavigate,
  onOpenInSplit,
  onAddBookmark,
  onRemoveBookmark,
}: NewTabLauncherProps) {
  const [inputUrl, setInputUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addingBookmark, setAddingBookmark] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validUrl = normalizeAndValidateUrl(inputUrl);
    if (!validUrl) {
      setErrorMsg('Enter a valid http or https website address.');
      return;
    }
    setErrorMsg(null);
    onNavigate(validUrl);
  };

  const handleAddBookmarkSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validUrl = normalizeAndValidateUrl(newUrl);
    if (!validUrl) {
      setErrorMsg('Shortcut URL must be a valid http or https address.');
      return;
    }
    const cleanTitle = newTitle.trim() || new URL(validUrl).hostname.replace(/^www\./, '');
    onAddBookmark(cleanTitle, validUrl);
    setNewTitle('');
    setNewUrl('');
    setAddingBookmark(false);
    setErrorMsg(null);
  };

  return (
    <div className="flex-1 w-full h-full overflow-y-auto bg-[#0c101b] text-slate-100 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-2xl space-y-8">
        {/* Clean Centered Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#151c2f] border border-slate-800 text-sky-400 mb-1">
            <Zap className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-100">
            R2Y2 Speed Workspace
          </h1>
          <p className="text-sm text-slate-400">
            Open any web page in this tab or launch two pages side-by-side in PC Desktop mode.
          </p>
        </div>

        {/* Center Omnibox Input */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex items-center gap-2 h-12 px-4 rounded-full bg-[#151b2b] border border-slate-700/80 focus-within:border-sky-400/70 focus-within:ring-2 focus-within:ring-sky-500/20 transition-all">
            <Globe className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => {
                setInputUrl(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Enter website URL (e.g. https://r2y2.com/sites)"
              aria-label="Website URL"
              className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Open</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {errorMsg && (
            <p className="text-xs text-rose-400 px-4">{errorMsg}</p>
          )}
        </form>

        {/* Quick Sites & Bookmarks Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-medium text-slate-400">
              Quick Launch Shortcuts
            </h2>
            <button
              type="button"
              onClick={() => setAddingBookmark((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addingBookmark ? 'Cancel' : 'Add Shortcut'}</span>
            </button>
          </div>

          {addingBookmark && (
            <form
              onSubmit={handleAddBookmarkSubmit}
              className="p-3.5 rounded-xl bg-[#131929] border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Label (e.g. R2Y2)"
                className="sm:col-span-4 h-9 px-3 rounded-lg bg-[#0b101b] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.com"
                className="sm:col-span-6 h-9 px-3 rounded-lg bg-[#0b101b] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="sm:col-span-2 h-9 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                Save
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="group flex items-center justify-between gap-2 p-3 rounded-xl bg-[#131929] border border-slate-800/90 hover:border-slate-700 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(bm.url)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#0b101b] border border-slate-800 text-sky-400 shrink-0">
                    {bm.url.includes('r2y2.com') ? (
                      <Zap className="w-4 h-4" />
                    ) : (
                      <Globe className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">
                      {bm.title}
                    </div>
                    <div className="text-xs text-slate-400 font-mono-tabular truncate">
                      {bm.url.replace(/^https?:\/\//, '')}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {!isSplitView && (
                    <button
                      type="button"
                      onClick={() => onOpenInSplit(bm.url)}
                      title="Open Side-by-Side"
                      aria-label={`Open ${bm.title} side by side`}
                      className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open in External Browser"
                    aria-label={`Open ${bm.title} externally`}
                    className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {bm.id !== 'r2y2-sites' && (
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(bm.id)}
                      title="Remove shortcut"
                      aria-label={`Remove ${bm.title}`}
                      className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          Note: Websites with strict embed policies can always be launched directly via the external link icon.
        </p>
      </div>
    </div>
  );
}
