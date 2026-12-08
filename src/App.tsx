/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Columns2, Minimize2, Monitor, RefreshCw, Search } from 'lucide-react';
import { DesktopViewport } from './components/DesktopViewport';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SideRail } from './components/SideRail';
import { Toolbar } from './components/Toolbar';
import {
  DEFAULT_BOOKMARKS,
  TARGET_URL,
  deriveTabTitle,
  shouldDefaultSmartFind,
  type ActivePane,
  type AutoRefreshInterval,
  type BrowserTab,
  type DesktopWidth,
  type PortalPreferences,
  type SavedBookmark,
  type ScaleMode,
  type ViewMode,
} from './types/browser';

const PREFS_STORAGE_KEY = 'r2y2_portal_prefs_v1';
const BOOKMARKS_STORAGE_KEY = 'r2y2_portal_bookmarks_v1';

const DEFAULT_PREFS: PortalPreferences = {
  viewMode: 'desktop',
  desktopWidth: 1440,
  scaleMode: 'fit',
  autoRefreshSeconds: 0,
};

function createTab(
  url: string | null,
  viewMode: ViewMode = 'desktop',
  forceSmartFind?: boolean
): BrowserTab {
  const id = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    title: deriveTabTitle(url),
    url,
    history: [url],
    historyIndex: 0,
    reloadNonce: 1,
    isLoading: url !== null,
    loadStartTime: performance.now(),
    lastLoadMs: null,
    viewMode,
    smartFindEnabled: forceSmartFind ?? shouldDefaultSmartFind(url),
    findQuery: '',
    findMatchCount: 0,
    findCurrentIndex: -1,
    lastDetectedHint: null,
  };
}

function loadPreferences(): PortalPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PortalPreferences>;
    return {
      viewMode:
        parsed.viewMode === 'desktop' || parsed.viewMode === 'auto' || parsed.viewMode === 'mobile'
          ? parsed.viewMode
          : DEFAULT_PREFS.viewMode,
      desktopWidth:
        parsed.desktopWidth === 1280 || parsed.desktopWidth === 1440 || parsed.desktopWidth === 1920
          ? parsed.desktopWidth
          : DEFAULT_PREFS.desktopWidth,
      scaleMode:
        parsed.scaleMode === 'fit' ||
        parsed.scaleMode === '100' ||
        parsed.scaleMode === '75' ||
        parsed.scaleMode === '125'
          ? parsed.scaleMode
          : DEFAULT_PREFS.scaleMode,
      autoRefreshSeconds:
        parsed.autoRefreshSeconds === 0 ||
        parsed.autoRefreshSeconds === 30 ||
        parsed.autoRefreshSeconds === 60 ||
        parsed.autoRefreshSeconds === 300
          ? parsed.autoRefreshSeconds
          : DEFAULT_PREFS.autoRefreshSeconds,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadBookmarks(): SavedBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOOKMARKS;
    const parsed = JSON.parse(raw) as SavedBookmark[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return DEFAULT_BOOKMARKS;
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

export default function App() {
  const [prefs, setPrefs] = useState<PortalPreferences>(loadPreferences);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(loadBookmarks);

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    createTab(TARGET_URL, loadPreferences().viewMode),
  ]);
  const [leftTabId, setLeftTabId] = useState<string>(() => tabs[0].id);
  const [rightTabId, setRightTabId] = useState<string | null>(null);
  const [isSplitView, setIsSplitView] = useState<boolean>(false);
  const [activePane, setActivePane] = useState<ActivePane>('left');

  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isFindBarOpen, setIsFindBarOpen] = useState<boolean>(false);
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(
    prefs.autoRefreshSeconds > 0 ? prefs.autoRefreshSeconds : null
  );

  const iframeRefs = useRef<Record<string, HTMLIFrameElement | null>>({});

  const registerIframe = useCallback((tabId: string, el: HTMLIFrameElement | null) => {
    iframeRefs.current[tabId] = el;
  }, []);

  // Persist preferences & bookmarks
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage quota errors
    }
  }, [bookmarks]);

  const activeTabId = useMemo(() => {
    if (isSplitView && activePane === 'right' && rightTabId) {
      return rightTabId;
    }
    return leftTabId;
  }, [activePane, isSplitView, leftTabId, rightTabId]);

  const activeTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  }, [activeTabId, tabs]);

  const navigateTab = useCallback((tabId: string, rawUrl: string) => {
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== tabId) return tab;
        const nextHistory = tab.history.slice(0, tab.historyIndex + 1);
        nextHistory.push(rawUrl);
        return {
          ...tab,
          url: rawUrl,
          title: deriveTabTitle(rawUrl),
          history: nextHistory,
          historyIndex: nextHistory.length - 1,
          reloadNonce: tab.reloadNonce + 1,
          isLoading: true,
          loadStartTime: performance.now(),
          smartFindEnabled: tab.smartFindEnabled || shouldDefaultSmartFind(rawUrl),
          findMatchCount: 0,
          findCurrentIndex: -1,
        };
      })
    );
  }, []);

  const handleRefreshTab = useCallback(
    (tabId: string, hard = false) => {
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== tabId || !tab.url) return tab;
          let nextUrl = tab.url;
          if (hard) {
            try {
              const u = new URL(tab.url);
              u.searchParams.set('_t', String(Date.now()));
              nextUrl = u.toString();
            } catch {
              nextUrl = tab.url;
            }
          }
          return {
            ...tab,
            url: nextUrl,
            reloadNonce: tab.reloadNonce + 1,
            isLoading: true,
            loadStartTime: performance.now(),
          };
        })
      );
      setCountdownSeconds((prev) => (prev !== null ? prefs.autoRefreshSeconds : null));
    },
    [prefs.autoRefreshSeconds]
  );

  const handleLoadComplete = useCallback((tabId: string, durationMs: number) => {
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === tabId ? { ...tab, isLoading: false, lastLoadMs: durationMs } : tab
      )
    );
  }, []);

  const handleBack = useCallback(() => {
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id || tab.historyIndex <= 0) return tab;
        const nextIndex = tab.historyIndex - 1;
        const targetUrl = tab.history[nextIndex];
        return {
          ...tab,
          url: targetUrl,
          title: deriveTabTitle(targetUrl),
          historyIndex: nextIndex,
          reloadNonce: tab.reloadNonce + 1,
          isLoading: targetUrl !== null,
          loadStartTime: performance.now(),
        };
      })
    );
  }, [activeTab.id]);

  const handleForward = useCallback(() => {
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id || tab.historyIndex >= tab.history.length - 1) {
          return tab;
        }
        const nextIndex = tab.historyIndex + 1;
        const targetUrl = tab.history[nextIndex];
        return {
          ...tab,
          url: targetUrl,
          title: deriveTabTitle(targetUrl),
          historyIndex: nextIndex,
          reloadNonce: tab.reloadNonce + 1,
          isLoading: targetUrl !== null,
          loadStartTime: performance.now(),
        };
      })
    );
  }, [activeTab.id]);

  const handleNewTab = useCallback(
    (initialUrl: string | null = null) => {
      const fresh = createTab(initialUrl, prefs.viewMode);
      setTabs((prev) => [...prev, fresh]);
      if (isSplitView && activePane === 'right') {
        setRightTabId(fresh.id);
      } else {
        setLeftTabId(fresh.id);
        setActivePane('left');
      }
    },
    [activePane, isSplitView, prefs.viewMode]
  );

  const handleSelectTab = useCallback(
    (tabId: string) => {
      if (isSplitView) {
        if (tabId === leftTabId) {
          setActivePane('left');
          return;
        }
        if (tabId === rightTabId) {
          setActivePane('right');
          return;
        }
        if (activePane === 'right') {
          setRightTabId(tabId);
        } else {
          setLeftTabId(tabId);
        }
      } else {
        setLeftTabId(tabId);
        setActivePane('left');
      }
    },
    [activePane, isSplitView, leftTabId, rightTabId]
  );

  const handleCloseTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const idx = prev.findIndex((t) => t.id === tabId);
        const remaining = prev.filter((t) => t.id !== tabId);
        const fallback = remaining[Math.max(0, idx - 1)] ?? remaining[0];

        if (isSplitView) {
          if (tabId === rightTabId) {
            const another = remaining.find((t) => t.id !== leftTabId) ?? null;
            if (another) {
              setRightTabId(another.id);
            } else {
              setIsSplitView(false);
              setRightTabId(null);
              setActivePane('left');
            }
          } else if (tabId === leftTabId) {
            const another = remaining.find((t) => t.id !== rightTabId);
            if (another) {
              setLeftTabId(another.id);
            } else if (rightTabId) {
              setLeftTabId(rightTabId);
              setRightTabId(null);
              setIsSplitView(false);
              setActivePane('left');
            }
          }
        } else if (tabId === leftTabId) {
          setLeftTabId(fallback.id);
        }

        return remaining;
      });
    },
    [isSplitView, leftTabId, rightTabId]
  );

  const handleToggleSplitView = useCallback(() => {
    if (isSplitView) {
      const keepId = activePane === 'right' && rightTabId ? rightTabId : leftTabId;
      setLeftTabId(keepId);
      setRightTabId(null);
      setIsSplitView(false);
      setActivePane('left');
      return;
    }

    const otherTab = tabs.find((t) => t.id !== leftTabId);
    if (otherTab) {
      setRightTabId(otherTab.id);
      setIsSplitView(true);
      setActivePane('right');
    } else {
      const secondTab = createTab(null, prefs.viewMode);
      setTabs((prev) => [...prev, secondTab]);
      setRightTabId(secondTab.id);
      setIsSplitView(true);
      setActivePane('right');
    }
  }, [activePane, isSplitView, leftTabId, prefs.viewMode, rightTabId, tabs]);

  const handleOpenInSplit = useCallback(
    (url: string) => {
      const newRightTab = createTab(url, prefs.viewMode);
      setTabs((prev) => [...prev, newRightTab]);
      setRightTabId(newRightTab.id);
      setIsSplitView(true);
      setActivePane('right');
    },
    [prefs.viewMode]
  );

  const handleToggleTabViewMode = useCallback((tabId: string, mode: ViewMode) => {
    setPrefs((prev) => ({ ...prev, viewMode: mode }));
    setTabs((prev) =>
      prev.map((tab) => (tab.id === tabId ? { ...tab, viewMode: mode } : tab))
    );
  }, []);

  const handleToggleTabSmartFind = useCallback((tabId: string) => {
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== tabId) return tab;
        const nextEnabled = !tab.smartFindEnabled;
        return {
          ...tab,
          smartFindEnabled: nextEnabled,
          reloadNonce: tab.reloadNonce + 1,
          isLoading: tab.url !== null,
          loadStartTime: performance.now(),
          findMatchCount: nextEnabled ? tab.findMatchCount : 0,
          findCurrentIndex: nextEnabled ? tab.findCurrentIndex : -1,
        };
      })
    );
  }, []);

  const handleFindQueryChange = useCallback(
    (query: string, autoScroll = true) => {
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTab.id ? { ...tab, findQuery: query } : tab
        )
      );

      const frameWin = iframeRefs.current[activeTab.id]?.contentWindow;
      if (frameWin && activeTab.smartFindEnabled) {
        if (!query.trim()) {
          frameWin.postMessage({ type: 'R2Y2_FIND_CLEAR' }, '*');
        } else {
          frameWin.postMessage(
            { type: 'R2Y2_FIND_SET', query, autoScroll },
            '*'
          );
        }
      }
    },
    [activeTab.id, activeTab.smartFindEnabled]
  );

  const handleFindStep = useCallback(
    (direction: 1 | -1) => {
      const frameWin = iframeRefs.current[activeTab.id]?.contentWindow;
      if (frameWin && activeTab.smartFindEnabled) {
        frameWin.postMessage({ type: 'R2Y2_FIND_STEP', direction }, '*');
      }
    },
    [activeTab.id, activeTab.smartFindEnabled]
  );

  const handleScanHint = useCallback(() => {
    const frameWin = iframeRefs.current[activeTab.id]?.contentWindow;
    if (frameWin && activeTab.smartFindEnabled) {
      frameWin.postMessage({ type: 'R2Y2_SCAN_HINT' }, '*');
    }
  }, [activeTab.id, activeTab.smartFindEnabled]);

  const handleCloseFindBar = useCallback(() => {
    setIsFindBarOpen(false);
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id
          ? { ...tab, findQuery: '', findMatchCount: 0, findCurrentIndex: -1 }
          : tab
      )
    );
    const frameWin = iframeRefs.current[activeTab.id]?.contentWindow;
    if (frameWin) {
      frameWin.postMessage({ type: 'R2Y2_FIND_CLEAR' }, '*');
    }
  }, [activeTab.id]);

  // Listen for postMessage events from Smart Find iframes
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      // Identify which tab sent this message
      const matchedEntry = Object.entries(iframeRefs.current).find(
        ([, el]) => el?.contentWindow === event.source
      );
      if (!matchedEntry) return;
      const [senderTabId] = matchedEntry;

      if (data.type === 'R2Y2_HINT_DETECTED' && typeof data.query === 'string') {
        setTabs((prev) =>
          prev.map((tab) =>
            tab.id === senderTabId
              ? {
                  ...tab,
                  findQuery: data.query,
                  lastDetectedHint: data.rawHint ?? data.query,
                }
              : tab
          )
        );
        setIsFindBarOpen(true);
      } else if (data.type === 'R2Y2_FIND_RESULTS') {
        setTabs((prev) =>
          prev.map((tab) =>
            tab.id === senderTabId
              ? {
                  ...tab,
                  findQuery: typeof data.query === 'string' ? data.query : tab.findQuery,
                  findMatchCount: typeof data.total === 'number' ? data.total : 0,
                  findCurrentIndex:
                    typeof data.currentIndex === 'number' ? data.currentIndex : -1,
                }
              : tab
          )
        );
      } else if (data.type === 'R2Y2_NAVIGATE' && typeof data.url === 'string') {
        navigateTab(senderTabId, data.url);
      } else if (data.type === 'R2Y2_OPEN_FIND') {
        if (isSplitView) {
          if (senderTabId === rightTabId) setActivePane('right');
          else if (senderTabId === leftTabId) setActivePane('left');
        }
        setIsFindBarOpen(true);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isSplitView, leftTabId, navigateTab, rightTabId]);

  const handleAddBookmark = useCallback((title: string, url: string) => {
    setBookmarks((prev) => [
      ...prev,
      { id: `bm_${Date.now()}`, title, url },
    ]);
  }, []);

  const handleRemoveBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((bm) => bm.id !== id));
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    try {
      if (next && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen?.();
      }
    } catch {
      // Cinema-mode fullscreen remains active even if native Fullscreen API is blocked
    }
  }, [isFullscreen]);

  // Auto-refresh timer on active tab
  useEffect(() => {
    if (prefs.autoRefreshSeconds <= 0) {
      setCountdownSeconds(null);
      return;
    }

    setCountdownSeconds(prefs.autoRefreshSeconds);
    const interval = window.setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev === null || prev <= 1) {
          handleRefreshTab(activeTab.id, false);
          return prefs.autoRefreshSeconds;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [activeTab.id, handleRefreshTab, prefs.autoRefreshSeconds]);

  // Keyboard shortcuts: Ctrl+F (Find), Alt+R (Refresh), Alt+D (PC Mode), Alt+T (New Tab), Alt+S (Split), Alt+F (Fullscreen)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setIsFindBarOpen(true);
        return;
      }

      if (!event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'r') {
        event.preventDefault();
        handleRefreshTab(activeTab.id, event.shiftKey);
      } else if (key === 'd') {
        event.preventDefault();
        handleToggleTabViewMode(
          activeTab.id,
          activeTab.viewMode === 'desktop' ? 'mobile' : 'desktop'
        );
      } else if (key === 't') {
        event.preventDefault();
        handleNewTab(null);
      } else if (key === 's') {
        event.preventDefault();
        handleToggleSplitView();
      } else if (key === 'f') {
        event.preventDefault();
        void handleToggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab.id,
    activeTab.viewMode,
    handleNewTab,
    handleRefreshTab,
    handleToggleFullscreen,
    handleToggleSplitView,
    handleToggleTabViewMode,
  ]);

  return (
    <div className="flex flex-col w-screen h-screen bg-[#0c101b] text-slate-100 overflow-hidden">
      {!isFullscreen && (
        <Toolbar
          tabs={tabs}
          activeTab={activeTab}
          isSplitView={isSplitView}
          leftTabId={leftTabId}
          rightTabId={rightTabId}
          activePane={activePane}
          desktopWidth={prefs.desktopWidth}
          scaleMode={prefs.scaleMode}
          autoRefreshSeconds={prefs.autoRefreshSeconds}
          countdownSeconds={countdownSeconds}
          isFullscreen={isFullscreen}
          isFindBarOpen={isFindBarOpen}
          onSelectTab={handleSelectTab}
          onCloseTab={handleCloseTab}
          onNewTab={() => handleNewTab(null)}
          onToggleSplitView={handleToggleSplitView}
          onBack={handleBack}
          onForward={handleForward}
          onRefresh={(hard) => handleRefreshTab(activeTab.id, hard)}
          onNavigateUrl={(url) => navigateTab(activeTab.id, url)}
          onViewModeChange={(mode) => handleToggleTabViewMode(activeTab.id, mode)}
          onDesktopWidthChange={(desktopWidth: DesktopWidth) =>
            setPrefs((prev) => ({ ...prev, desktopWidth }))
          }
          onScaleModeChange={(scaleMode: ScaleMode) =>
            setPrefs((prev) => ({ ...prev, scaleMode }))
          }
          onAutoRefreshChange={(autoRefreshSeconds: AutoRefreshInterval) =>
            setPrefs((prev) => ({ ...prev, autoRefreshSeconds }))
          }
          onToggleFullscreen={handleToggleFullscreen}
          onToggleSmartFind={() => handleToggleTabSmartFind(activeTab.id)}
          onToggleFindBar={() => setIsFindBarOpen((v) => !v)}
          onFindQueryChange={handleFindQueryChange}
          onFindStep={handleFindStep}
          onScanHint={handleScanHint}
          onCloseFindBar={handleCloseFindBar}
        />
      )}

      <div className="relative flex-1 flex min-h-0 min-w-0">
        {!isFullscreen && (
          <SideRail
            bookmarks={bookmarks}
            activeUrl={activeTab.url}
            isSplitView={isSplitView}
            onOpenUrl={(url) => navigateTab(activeTab.id, url)}
            onNewTab={() => handleNewTab(null)}
            onToggleSplitView={handleToggleSplitView}
          />
        )}

        <main className="relative flex-1 flex flex-row min-h-0 min-w-0 divide-x divide-slate-800/90">
          {tabs.map((tab) => {
            const isLeft = tab.id === leftTabId;
            const isRight = isSplitView && tab.id === rightTabId;
            const isVisible = isLeft || isRight;
            const isFocusedPane = isSplitView
              ? (activePane === 'left' && isLeft) || (activePane === 'right' && isRight)
              : isLeft;

            return (
              <div
                key={tab.id}
                className={
                  isVisible
                    ? `flex-1 flex flex-col min-w-0 min-h-0 ${isRight ? 'order-2' : 'order-1'}`
                    : 'hidden'
                }
              >
                <DesktopViewport
                  tab={tab}
                  desktopWidth={prefs.desktopWidth}
                  scaleMode={prefs.scaleMode}
                  isSplitView={isSplitView}
                  isFocusedPane={isFocusedPane}
                  paneLabel={isRight ? 'Right' : 'Left'}
                  bookmarks={bookmarks}
                  onRegisterIframe={registerIframe}
                  onFocusPane={() => setActivePane(isRight ? 'right' : 'left')}
                  onLoadComplete={handleLoadComplete}
                  onRefresh={handleRefreshTab}
                  onNavigate={navigateTab}
                  onOpenInSplit={handleOpenInSplit}
                  onTogglePaneViewMode={handleToggleTabViewMode}
                  onTogglePaneSmartFind={handleToggleTabSmartFind}
                  onClosePane={
                    isSplitView
                      ? () => {
                          if (isRight) {
                            setIsSplitView(false);
                            setRightTabId(null);
                            setActivePane('left');
                          } else if (rightTabId) {
                            setLeftTabId(rightTabId);
                            setRightTabId(null);
                            setIsSplitView(false);
                            setActivePane('left');
                          }
                        }
                      : undefined
                  }
                  onAddBookmark={handleAddBookmark}
                  onRemoveBookmark={handleRemoveBookmark}
                />
              </div>
            );
          })}

          {isFullscreen && (
            <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 p-1.5 rounded-xl bg-[#141722]/95 backdrop-blur-md border border-slate-700/80 shadow-2xl">
              {activeTab.url && (
                <button
                  type="button"
                  onClick={() => handleRefreshTab(activeTab.id, false)}
                  title="Refresh"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${activeTab.isLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  setIsFindBarOpen(true);
                }}
                title="Find in Page"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-red-500/20 text-red-200 border border-red-400/50 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Find</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSplitView}
                title="Toggle Side-by-Side Split View"
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isSplitView
                    ? 'bg-violet-500/20 text-violet-200 border border-violet-400/50'
                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleToggleTabViewMode(
                    activeTab.id,
                    activeTab.viewMode === 'desktop' ? 'mobile' : 'desktop'
                  )
                }
                title="Toggle PC Desktop Mode"
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab.viewMode === 'desktop'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{activeTab.viewMode === 'desktop' ? 'PC Mode' : 'Mobile'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                title="Exit Fullscreen"
                aria-label="Exit Fullscreen"
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </main>
      </div>
      <OfflineIndicator />
    </div>
  );
}
