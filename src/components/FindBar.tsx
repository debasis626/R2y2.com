import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Lightbulb,
  Search,
  X,
} from 'lucide-react';
import { extractHintQuery, type BrowserTab } from '../types/browser';

interface FindBarProps {
  tab: BrowserTab;
  onQueryChange: (query: string, autoScroll?: boolean) => void;
  onStep: (direction: 1 | -1) => void;
  onScanHint: () => void;
  onEnableSmartFind: () => void;
  onClose: () => void;
}

export function FindBar({
  tab,
  onQueryChange,
  onStep,
  onScanHint,
  onEnableSmartFind,
  onClose,
}: FindBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [tab.id]);

  const handleInputChange = (raw: string) => {
    // If user pastes a full Hint sentence with quotes like `The article title starts with “Gates of Olympus:...”`,
    // automatically extract the clean phrase inside quotes.
    const hasQuotes = /[\u201C"\u2018\u00AB`]/.test(raw);
    const cleaned = hasQuotes ? extractHintQuery(raw) : raw;
    onQueryChange(cleaned, true);
  };

  const handlePasteHint = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setPasteNotice('Clipboard empty');
        window.setTimeout(() => setPasteNotice(null), 1500);
        return;
      }
      const extracted = extractHintQuery(clip);
      onQueryChange(extracted, true);
      setPasteNotice(null);
    } catch {
      setPasteNotice('Paste directly in box');
      window.setTimeout(() => setPasteNotice(null), 1800);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 bg-[#121521] border-t border-slate-800/80 text-xs">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-1 max-w-xl h-8 px-3 rounded-lg bg-[#1d2130] border border-red-500/40 focus-within:border-red-400 transition-colors min-w-0">
          <Search className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={tab.findQuery}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onStep(e.shiftKey ? -1 : 1);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Find in page (or paste Hint text with quotes)..."
            aria-label="Find in page"
            className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0"
          />

          {tab.findQuery && (
            <span className="font-mono-tabular text-[11px] text-slate-300 shrink-0">
              {tab.smartFindEnabled
                ? tab.findMatchCount > 0
                  ? `${tab.findCurrentIndex + 1}/${tab.findMatchCount}`
                  : '0/0'
                : 'Off'}
            </span>
          )}
        </div>

        {/* Prev / Next Match Buttons */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onStep(-1)}
            disabled={!tab.smartFindEnabled || tab.findMatchCount === 0}
            title="Previous match (Shift+Enter)"
            aria-label="Previous match"
            className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:text-slate-600 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            disabled={!tab.smartFindEnabled || tab.findMatchCount === 0}
            title="Next match (Enter)"
            aria-label="Next match"
            className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:text-slate-600 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hint Auto-Scan & Smart Find Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {pasteNotice && (
          <span className="text-[11px] text-amber-300 px-1 whitespace-nowrap">
            {pasteNotice}
          </span>
        )}

        {!tab.smartFindEnabled && tab.url ? (
          <button
            type="button"
            onClick={onEnableSmartFind}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-red-500/20 border border-red-400/50 text-red-200 hover:bg-red-500/30 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
            <span>Enable Red Highlight</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onScanHint}
            disabled={!tab.url}
            title="Re-scan yellow Hint box on page"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#1d2130] border border-amber-400/40 text-amber-200 hover:bg-amber-500/15 disabled:opacity-40 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Auto Hint</span>
          </button>
        )}

        <button
          type="button"
          onClick={handlePasteHint}
          title="Paste Hint text from clipboard & auto-extract quote"
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#1d2130] border border-slate-700/80 text-slate-200 hover:border-slate-600 hover:text-white font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Paste Hint</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          title="Clear & close Find bar (Esc)"
          aria-label="Close Find bar"
          className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
