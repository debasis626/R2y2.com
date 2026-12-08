import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Highlighter,
  Monitor,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  BrowserTab,
  DesktopWidth,
  SavedBookmark,
  ScaleMode,
  ViewMode,
} from '../types/browser';
import { NewTabLauncher } from './NewTabLauncher';

interface DesktopViewportProps {
  tab: BrowserTab;
  desktopWidth: DesktopWidth;
  scaleMode: ScaleMode;
  isSplitView: boolean;
  isFocusedPane: boolean;
  paneLabel?: 'Left' | 'Right';
  bookmarks: SavedBookmark[];
  onRegisterIframe: (tabId: string, el: HTMLIFrameElement | null) => void;
  onFocusPane: () => void;
  onLoadComplete: (tabId: string, durationMs: number) => void;
  onRefresh: (tabId: string, hard?: boolean) => void;
  onNavigate: (tabId: string, url: string) => void;
  onOpenInSplit: (url: string) => void;
  onTogglePaneViewMode: (tabId: string, mode: ViewMode) => void;
  onTogglePaneSmartFind: (tabId: string) => void;
  onClosePane?: () => void;
  onAddBookmark: (title: string, url: string) => void;
  onRemoveBookmark: (id: string) => void;
}

export function DesktopViewport({
  tab,
  desktopWidth,
  scaleMode,
  isSplitView,
  isFocusedPane,
  paneLabel,
  bookmarks,
  onRegisterIframe,
  onFocusPane,
  onLoadComplete,
  onRefresh,
  onNavigate,
  onOpenInSplit,
  onTogglePaneViewMode,
  onTogglePaneSmartFind,
  onClosePane,
  onAddBookmark,
  onRemoveBookmark,
}: DesktopViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [showSlowNotice, setShowSlowNotice] = useState(false);

  useEffect(() => {
    onRegisterIframe(tab.id, iframeRef.current);
    return () => onRegisterIframe(tab.id, null);
  }, [onRegisterIframe, tab.id, tab.url, tab.reloadNonce, tab.smartFindEnabled]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize({
        width: Math.floor(rect.width),
        height: Math.floor(rect.height),
      });
    };

    updateSize();

    const observer = new ResizeObserver(() => {
      updateSize();
    });
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!tab.isLoading || !tab.url) {
      setShowSlowNotice(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setShowSlowNotice(true);
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [tab.isLoading, tab.reloadNonce, tab.url]);

  const iframeSrc = useMemo(() => {
    if (!tab.url) return '';
    if (!tab.smartFindEnabled) return tab.url;
    const uaParam = tab.viewMode === 'mobile' ? 'mobile' : 'desktop';
    return `/api/proxy?url=${encodeURIComponent(tab.url)}&ua=${uaParam}`;
  }, [tab.smartFindEnabled, tab.url, tab.viewMode]);

  const layout = useMemo(() => {
    const cw = containerSize.width || 1280;
    const ch = containerSize.height || 800;

    if (tab.viewMode === 'auto') {
      return {
        isScaled: false,
        scrollable: false,
        wrapperWidth: cw,
        wrapperHeight: ch,
        frameWidth: cw,
        frameHeight: ch,
        scale: 1,
      };
    }

    if (tab.viewMode === 'mobile') {
      const mobileTarget = Math.min(390, cw);
      return {
        isScaled: false,
        scrollable: false,
        wrapperWidth: mobileTarget,
        wrapperHeight: ch,
        frameWidth: mobileTarget,
        frameHeight: ch,
        scale: 1,
      };
    }

    // PC Desktop Mode
    if (scaleMode === 'fit') {
      if (cw >= desktopWidth) {
        return {
          isScaled: false,
          scrollable: false,
          wrapperWidth: cw,
          wrapperHeight: ch,
          frameWidth: cw,
          frameHeight: ch,
          scale: 1,
        };
      }
      const scale = Math.max(0.2, cw / desktopWidth);
      const scaledHeight = Math.ceil(ch / scale);
      return {
        isScaled: true,
        scrollable: false,
        wrapperWidth: cw,
        wrapperHeight: ch,
        frameWidth: desktopWidth,
        frameHeight: scaledHeight,
        scale,
      };
    }

    const numericScale = Number(scaleMode) / 100;
    const scaledWidth = Math.ceil(desktopWidth * numericScale);
    const scaledHeight = Math.max(ch, Math.ceil(ch / numericScale));

    return {
      isScaled: numericScale !== 1,
      scrollable: true,
      wrapperWidth: scaledWidth,
      wrapperHeight: Math.ceil(scaledHeight * numericScale),
      frameWidth: desktopWidth,
      frameHeight: scaledHeight,
      scale: numericScale,
    };
  }, [containerSize.height, containerSize.width, desktopWidth, scaleMode, tab.viewMode]);

  const handleIframeLoad = () => {
    const elapsed = Math.max(1, Math.round(performance.now() - tab.loadStartTime));
    setShowSlowNotice(false);
    onLoadComplete(tab.id, elapsed);

    if (tab.smartFindEnabled && iframeRef.current?.contentWindow) {
      if (tab.findQuery) {
        iframeRef.current.contentWindow.postMessage(
          { type: 'R2Y2_FIND_SET', query: tab.findQuery, autoScroll: false },
          '*'
        );
      }
      iframeRef.current.contentWindow.postMessage({ type: 'R2Y2_SCAN_HINT' }, '*');
    }
  };

  return (
    <section
      onMouseDown={onFocusPane}
      className={`relative flex flex-col flex-1 min-w-0 min-h-0 bg-[#0c101b] ${
        isSplitView
          ? isFocusedPane
            ? 'ring-1 ring-inset ring-violet-400/70'
            : 'ring-1 ring-inset ring-slate-800'
          : ''
      }`}
    >
      {/* Compact Split-Pane Header Bar when Side-by-Side mode is active */}
      {isSplitView && (
        <div
          className={`flex items-center justify-between gap-2 h-9 px-2.5 border-b shrink-0 ${
            isFocusedPane
              ? 'bg-[#1a1e2e] border-violet-500/40 text-slate-100'
              : 'bg-[#121622] border-slate-800 text-slate-400'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-mono-tabular uppercase tracking-wide text-violet-300 shrink-0">
              {paneLabel}
            </span>
            <span className="text-xs font-medium truncate">
              {tab.title}
            </span>
            {tab.findMatchCount > 0 && (
              <span className="text-[11px] font-mono-tabular text-red-400 shrink-0">
                · {tab.findMatchCount} found
              </span>
            )}
            {tab.lastLoadMs !== null && !tab.isLoading && tab.url && (
              <span className="hidden sm:inline text-[11px] font-mono-tabular text-slate-500 shrink-0">
                · {tab.lastLoadMs}ms
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {tab.url && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePaneSmartFind(tab.id);
                  }}
                  title={
                    tab.smartFindEnabled
                      ? 'Smart Find & Red Highlight ON'
                      : 'Enable Smart Find & Red Highlight'
                  }
                  aria-label="Toggle Smart Find"
                  className={`flex items-center justify-center w-7 h-7 rounded transition-colors cursor-pointer ${
                    tab.smartFindEnabled
                      ? 'text-red-300 bg-red-500/20'
                      : 'text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRefresh(tab.id, e.shiftKey);
                  }}
                  title="Refresh this pane"
                  aria-label={`Refresh ${tab.title}`}
                  className="flex items-center justify-center w-7 h-7 rounded hover:bg-slate-800 text-slate-300 hover:text-sky-300 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${tab.isLoading ? 'animate-spin text-sky-400' : ''}`} />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePaneViewMode(
                  tab.id,
                  tab.viewMode === 'desktop' ? 'mobile' : 'desktop'
                );
              }}
              title="Toggle PC Desktop Mode for this pane"
              aria-label="Toggle PC Desktop Mode"
              className={`flex items-center justify-center w-7 h-7 rounded transition-colors cursor-pointer ${
                tab.viewMode === 'desktop'
                  ? 'text-sky-300 bg-sky-500/15'
                  : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              {tab.viewMode === 'desktop' ? (
                <Monitor className="w-3.5 h-3.5" />
              ) : (
                <Smartphone className="w-3.5 h-3.5" />
              )}
            </button>

            {onClosePane && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClosePane();
                }}
                title="Close split pane"
                aria-label="Close split pane"
                className="flex items-center justify-center w-7 h-7 rounded hover:bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Viewport Area */}
      <div
        ref={containerRef}
        className={`relative flex-1 w-full h-full bg-[#0c101b] ${
          tab.url === null
            ? 'overflow-hidden'
            : layout.scrollable
              ? 'overflow-auto'
              : 'overflow-hidden'
        } ${tab.viewMode === 'mobile' && tab.url ? 'flex justify-center bg-[#080b13]' : ''}`}
      >
        {tab.url === null ? (
          <NewTabLauncher
            bookmarks={bookmarks}
            isSplitView={isSplitView}
            onNavigate={(url) => onNavigate(tab.id, url)}
            onOpenInSplit={onOpenInSplit}
            onAddBookmark={onAddBookmark}
            onRemoveBookmark={onRemoveBookmark}
          />
        ) : (
          <>
            {tab.isLoading && (
              <div
                aria-hidden="true"
                className="absolute top-0 left-0 right-0 h-[2px] z-30 overflow-hidden bg-slate-800/70"
              >
                <div className="h-full w-1/2 bg-sky-400 animate-loading-sweep" />
              </div>
            )}

            {tab.isLoading && showSlowNotice && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-3.5 py-2 bg-[#141b2d] border border-slate-700/80 rounded-lg shadow-xl text-xs text-slate-200 max-w-[92%]">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">Taking longer or blocked by site frame policy.</span>
                <button
                  type="button"
                  onClick={() => onRefresh(tab.id, false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
                <a
                  href={tab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  Open
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            <div
              className={`relative ${
                tab.viewMode === 'mobile'
                  ? 'border-x border-slate-800/90 shadow-2xl bg-[#0c101b]'
                  : ''
              }`}
              style={{
                width: layout.scrollable
                  ? `${layout.wrapperWidth}px`
                  : tab.viewMode === 'mobile'
                    ? `${layout.wrapperWidth}px`
                    : '100%',
                height: layout.scrollable ? `${layout.wrapperHeight}px` : '100%',
              }}
            >
              <iframe
                ref={iframeRef}
                key={`${tab.id}::${iframeSrc}::${tab.reloadNonce}`}
                src={iframeSrc}
                title={tab.title}
                loading="eager"
                onLoad={handleIframeLoad}
                allow="clipboard-read; clipboard-write; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                className="border-0 bg-[#0c101b] block"
                style={{
                  width: `${layout.frameWidth}px`,
                  height: `${layout.frameHeight}px`,
                  transform: layout.isScaled ? `scale(${layout.scale})` : undefined,
                  transformOrigin: 'top left',
                }}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
