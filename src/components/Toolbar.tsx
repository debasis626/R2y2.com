import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Columns2,
  Copy,
  ExternalLink,
  Globe,
  Highlighter,
  Maximize2,
  Minimize2,
  Monitor,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import {
  normalizeAndValidateUrl,
  type ActivePane,
  type AutoRefreshInterval,
  type BrowserTab,
  type DesktopWidth,
  type ScaleMode,
  type ViewMode,
} from '../types/browser';
import { FindBar } from './FindBar';
import { PWAInstallButton } from './PWAInstallButton';

interface ToolbarProps {
  tabs: BrowserTab[];
  activeTab: BrowserTab;
  isSplitView: boolean;
  leftTabId: string;
  rightTabId: string | null;
  activePane: ActivePane;
  desktopWidth: DesktopWidth;
  scaleMode: ScaleMode;
  autoRefreshSeconds: AutoRefreshInterval;
  countdownSeconds: number | null;
  isFullscreen: boolean;
  isFindBarOpen: boolean;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onToggleSplitView: () => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: (hard?: boolean) => void;
  onNavigateUrl: (url: string) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onDesktopWidthChange: (width: DesktopWidth) => void;
  onScaleModeChange: (scale: ScaleMode) => void;
  onAutoRefreshChange: (seconds: AutoRefreshInterval) => void;
  onToggleFullscreen: () => void;
  onToggleSmartFind: () => void;
  onToggleFindBar: () => void;
  onFindQueryChange: (query: string, autoScroll?: boolean) => void;
  onFindStep: (direction: 1 | -1) => void;
  onScanHint: () => void;
  onCloseFindBar: () => void;
}

const DESKTOP_WIDTHS: DesktopWidth[] = [1280, 1440, 1920];
const SCALE_OPTIONS: { value: ScaleMode; label: string }[] = [
  { value: 'fit', label: 'Auto Fit' },
  { value: '100', label: '100%' },
  { value: '75', label: '75%' },
  { value: '125', label: '125%' },
];
const AUTO_REFRESH_OPTIONS: { value: AutoRefreshInterval; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
  { value: 300, label: '5m' },
];

export function Toolbar({
  tabs,
  activeTab,
  isSplitView,
  leftTabId,
  rightTabId,
  activePane,
  desktopWidth,
  scaleMode,
  autoRefreshSeconds,
  countdownSeconds,
  isFullscreen,
  isFindBarOpen,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onToggleSplitView,
  onBack,
  onForward,
  onRefresh,
  onNavigateUrl,
  onViewModeChange,
  onDesktopWidthChange,
  onScaleModeChange,
  onAutoRefreshChange,
  onToggleFullscreen,
  onToggleSmartFind,
  onToggleFindBar,
  onFindQueryChange,
  onFindStep,
  onScanHint,
  onCloseFindBar,
}: ToolbarProps) {
  const [addressInput, setAddressInput] = useState(activeTab.url ?? '');
  const [urlError, setUrlError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tabsPopoverOpen, setTabsPopoverOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const tabsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAddressInput(activeTab.url ?? '');
    setUrlError(false);
  }, [activeTab.id, activeTab.url]);

  useEffect(() => {
    if (!menuOpen && !tabsPopoverOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (tabsMenuRef.current && !tabsMenuRef.current.contains(target)) {
        setTabsPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen, tabsPopoverOpen]);

  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;

  const handleAddressSubmit = (e: FormEvent) => {
    e.preventDefault();
    const valid = normalizeAndValidateUrl(addressInput);
    if (!valid) {
      setUrlError(true);
      return;
    }
    setUrlError(false);
    setAddressInput(valid);
    onNavigateUrl(valid);
  };

  const handleCopyUrl = async () => {
    if (!activeTab.url) return;
    try {
      await navigator.clipboard.writeText(activeTab.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <header className="relative z-40 flex flex-col bg-[#141722] border-b border-slate-800/90 shrink-0 select-none">
      {/* Row 1: Desktop Browser Tab Strip */}
      <div className="flex items-center justify-between gap-2 h-11 px-2 sm:px-3 bg-[#11131d] border-b border-slate-800/70">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 py-1">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            const isLeft = isSplitView && tab.id === leftTabId;
            const isRight = isSplitView && tab.id === rightTabId;
            const isR2Y2 = tab.url?.includes('r2y2.com');

            return (
              <div
                key={tab.id}
                className={`group flex items-center gap-1.5 h-8 pl-2.5 pr-1.5 rounded-full max-w-[210px] min-w-[115px] transition-colors shrink-0 ${
                  isActive
                    ? 'bg-[#222536] border border-violet-400/70 text-slate-100'
                    : 'bg-transparent border border-transparent hover:bg-slate-800/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <span className="shrink-0 flex items-center justify-center">
                    {isR2Y2 ? (
                      <Zap className={`w-3.5 h-3.5 ${isActive ? 'text-sky-400' : 'text-slate-400'}`} />
                    ) : (
                      <Globe className={`w-3.5 h-3.5 ${isActive ? 'text-violet-300' : 'text-slate-400'}`} />
                    )}
                  </span>
                  <span className="text-xs font-medium truncate">
                    {tab.title}
                  </span>
                  {(isLeft || isRight) && (
                    <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                      {isLeft ? 'L' : 'R'}
                    </span>
                  )}
                </button>

                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    title={`Close ${tab.title}`}
                    aria-label={`Close ${tab.title}`}
                    className="flex items-center justify-center w-5 h-5 rounded-full text-slate-400 hover:text-slate-100 hover:bg-slate-700/80 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={onNewTab}
            title="New Tab (Alt+T)"
            aria-label="New Tab"
            className="flex items-center justify-center w-8 h-8 rounded-full text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Install App, Smart Find Toggle & Side-by-Side Split View */}
        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton />
          {activeTab.url && (
            <button
              type="button"
              onClick={onToggleSmartFind}
              title={
                activeTab.smartFindEnabled
                  ? 'Smart Find Active (Auto-reads Hint box & marks matches in red)'
                  : 'Enable Smart Find Mode (Auto-reads Hint box & highlights matches in red)'
              }
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab.smartFindEnabled
                  ? 'bg-red-500/20 text-red-200 border border-red-400/60'
                  : 'bg-[#1a1f2e] text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {activeTab.smartFindEnabled ? 'Smart Find On' : 'Smart Find'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSplitView}
            title={
              isSplitView
                ? 'Close Side-by-Side Split View'
                : 'Open Two Pages Side-by-Side (Split View)'
            }
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSplitView
                ? 'bg-violet-500/20 text-violet-200 border border-violet-400/60'
                : 'bg-[#1a1f2e] text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {isSplitView ? 'Split On' : 'Side by Side'}
            </span>
          </button>
        </div>
      </div>

      {/* Row 2: Navigation Controls, Rounded Omnibox & Desktop Options */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 h-12 px-2 sm:px-3 bg-[#171a26]">
        {/* Back / Forward / Refresh */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            title="Back"
            aria-label="Back"
            className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors shrink-0 ${
              canGoBack
                ? 'text-slate-200 hover:bg-slate-800 cursor-pointer'
                : 'text-slate-600 cursor-not-allowed'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            title="Forward"
            aria-label="Forward"
            className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors shrink-0 ${
              canGoForward
                ? 'text-slate-200 hover:bg-slate-800 cursor-pointer'
                : 'text-slate-600 cursor-not-allowed'
            }`}
          >
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => onRefresh(e.shiftKey)}
            disabled={!activeTab.url}
            title="Refresh active page (Alt+R) · Shift+Click for hard reload"
            aria-label="Refresh"
            className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors shrink-0 ${
              activeTab.url
                ? 'text-slate-100 hover:bg-sky-500/20 hover:text-sky-300 cursor-pointer'
                : 'text-slate-600 cursor-not-allowed'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${activeTab.isLoading ? 'animate-spin text-sky-400' : ''}`} />
          </button>
        </div>

        {/* Center Rounded Pill Address Bar */}
        <form
          onSubmit={handleAddressSubmit}
          className={`flex items-center gap-2 flex-1 max-w-3xl h-9 px-3 rounded-full bg-[#242736] border transition-colors min-w-0 ${
            urlError
              ? 'border-rose-500/80'
              : 'border-slate-700/70 focus-within:border-violet-400/70'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-slate-300 shrink-0" />
          {isSplitView && (
            <span className="hidden sm:inline text-[11px] font-mono-tabular text-violet-300 shrink-0">
              {activePane === 'left' ? 'Left' : 'Right'} ·
            </span>
          )}
          <input
            type="text"
            value={addressInput}
            onChange={(e) => {
              setAddressInput(e.target.value);
              if (urlError) setUrlError(false);
            }}
            placeholder="Search or enter website URL (e.g. https://r2y2.com/sites)"
            aria-label="Address bar"
            className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0"
          />

          {activeTab.lastLoadMs !== null && !activeTab.isLoading && activeTab.url && (
            <span className="hidden lg:inline font-mono-tabular text-[11px] text-slate-400 shrink-0">
              {activeTab.lastLoadMs}ms
            </span>
          )}

          {autoRefreshSeconds > 0 && countdownSeconds !== null && (
            <span className="hidden md:inline font-mono-tabular text-[11px] text-sky-400 shrink-0">
              {countdownSeconds}s
            </span>
          )}

          {activeTab.url && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyUrl}
                title="Copy URL"
                aria-label="Copy URL"
                className="flex items-center justify-center w-7 h-7 rounded-full text-slate-400 hover:text-white hover:bg-slate-700/70 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={activeTab.url}
                target="_blank"
                rel="noopener noreferrer"
                title="Open externally"
                aria-label="Open externally"
                className="hidden sm:flex items-center justify-center w-7 h-7 rounded-full text-slate-400 hover:text-white hover:bg-slate-700/70 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </form>

        {/* Right Controls: Find in Page, PC Desktop Mode, Tab Count Box, More Menu */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Find in Page Toggle */}
          <button
            type="button"
            onClick={onToggleFindBar}
            title="Find in Page (Ctrl+F)"
            aria-label="Find in Page"
            className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isFindBarOpen || activeTab.findQuery
                ? 'bg-red-500/20 text-red-200 border border-red-400/50'
                : 'bg-[#242736] text-slate-300 border border-slate-700/70 hover:text-white'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Find</span>
            {activeTab.findMatchCount > 0 && (
              <span className="font-mono-tabular text-[11px] text-red-300">
                {activeTab.findMatchCount}
              </span>
            )}
          </button>

          {/* Quick PC Desktop Mode Toggle */}
          <button
            type="button"
            onClick={() =>
              onViewModeChange(activeTab.viewMode === 'desktop' ? 'mobile' : 'desktop')
            }
            title="Toggle PC Desktop Mode (Alt+D)"
            className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab.viewMode === 'desktop'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                : 'bg-[#242736] text-slate-300 border border-slate-700/70 hover:text-white'
            }`}
          >
            {activeTab.viewMode === 'desktop' ? (
              <Monitor className="w-3.5 h-3.5" />
            ) : (
              <Smartphone className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {activeTab.viewMode === 'desktop' ? 'PC Desktop' : 'Mobile'}
            </span>
          </button>

          {/* [ N ] Open Tabs Switcher Button */}
          <div ref={tabsMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setTabsPopoverOpen((v) => !v)}
              title="Open Tabs"
              aria-label="Open Tabs"
              className="flex items-center justify-center w-9 h-9 rounded-lg text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center justify-center w-5 h-5 rounded border-[1.5px] border-slate-300 font-mono-tabular text-[11px] font-semibold leading-none">
                {tabs.length}
              </span>
            </button>

            {tabsPopoverOpen && (
              <div className="absolute right-0 mt-2 w-64 p-2 rounded-xl bg-[#181b28] border border-slate-700/90 shadow-2xl z-50 space-y-1">
                <div className="flex items-center justify-between px-2 py-1.5 text-xs font-medium text-slate-400">
                  <span>Open Pages ({tabs.length})</span>
                  <button
                    type="button"
                    onClick={() => {
                      onNewTab();
                      setTabsPopoverOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New
                  </button>
                </div>
                {tabs.map((tab) => (
                  <div
                    key={tab.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                      tab.id === activeTab.id
                        ? 'bg-violet-500/20 text-slate-100'
                        : 'text-slate-300 hover:bg-slate-800/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTab(tab.id);
                        setTabsPopoverOpen(false);
                      }}
                      className="flex-1 text-left truncate cursor-pointer"
                    >
                      {tab.title}
                    </button>
                    {tabs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onCloseTab(tab.id)}
                        aria-label={`Close ${tab.title}`}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3-Dot Desktop Settings Menu */}
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="Desktop & Browser Settings"
              aria-label="Desktop & Browser Settings"
              aria-expanded={menuOpen}
              className="flex items-center justify-center w-9 h-9 rounded-full text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-72 p-4 rounded-xl bg-[#181b28] border border-slate-700/90 shadow-2xl z-50 space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-300 mb-2">
                    <span>PC Desktop Resolution</span>
                    <span className="font-mono-tabular text-slate-400">{desktopWidth}px</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DESKTOP_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          onViewModeChange('desktop');
                          onDesktopWidthChange(w);
                        }}
                        className={`h-9 rounded-lg font-mono-tabular text-xs font-medium transition-colors cursor-pointer ${
                          activeTab.viewMode === 'desktop' && desktopWidth === w
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                            : 'bg-[#10131e] text-slate-300 border border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-300 mb-2">
                    <span>Desktop Zoom</span>
                    <span className="font-mono-tabular text-slate-400">
                      {scaleMode === 'fit' ? 'Auto Fit' : `${scaleMode}%`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SCALE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onViewModeChange('desktop');
                          onScaleModeChange(opt.value);
                        }}
                        className={`h-9 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          scaleMode === opt.value
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                            : 'bg-[#10131e] text-slate-300 border border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-300 mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-slate-400" />
                      Auto Refresh
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      {autoRefreshSeconds === 0 ? 'Off' : `Every ${autoRefreshSeconds}s`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {AUTO_REFRESH_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onAutoRefreshChange(opt.value)}
                        className={`h-9 rounded-lg font-mono-tabular text-xs font-medium transition-colors cursor-pointer ${
                          autoRefreshSeconds === opt.value
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                            : 'bg-[#10131e] text-slate-300 border border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onRefresh(true);
                      setMenuOpen(false);
                    }}
                    className="h-9 rounded-lg bg-[#10131e] border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Hard Reload
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleFullscreen();
                      setMenuOpen(false);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-[#10131e] border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="w-3.5 h-3.5" />
                        <span>Exit Full</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Fullscreen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Collapsible Find-in-Page Bar (auto-opens on Hint detection or Ctrl+F) */}
      {isFindBarOpen && (
        <FindBar
          tab={activeTab}
          onQueryChange={onFindQueryChange}
          onStep={onFindStep}
          onScanHint={onScanHint}
          onEnableSmartFind={onToggleSmartFind}
          onClose={onCloseFindBar}
        />
      )}
    </header>
  );
}
