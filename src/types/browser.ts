export type ViewMode = 'desktop' | 'auto' | 'mobile';

export type DesktopWidth = 1280 | 1440 | 1920;

export type ScaleMode = 'fit' | '100' | '75' | '125';

export type AutoRefreshInterval = 0 | 30 | 60 | 300;

export type ActivePane = 'left' | 'right';

export interface PortalPreferences {
  viewMode: ViewMode;
  desktopWidth: DesktopWidth;
  scaleMode: ScaleMode;
  autoRefreshSeconds: AutoRefreshInterval;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string | null; // null represents the New Tab launcher
  history: (string | null)[];
  historyIndex: number;
  reloadNonce: number;
  isLoading: boolean;
  loadStartTime: number;
  lastLoadMs: number | null;
  viewMode: ViewMode;
  smartFindEnabled: boolean;
  findQuery: string;
  findMatchCount: number;
  findCurrentIndex: number;
  lastDetectedHint: string | null;
}

export interface SavedBookmark {
  id: string;
  title: string;
  url: string;
}

export const TARGET_URL = 'https://r2y2.com/sites';
export const BASE_ORIGIN = 'https://r2y2.com';

export const DEFAULT_BOOKMARKS: SavedBookmark[] = [
  { id: 'r2y2-sites', title: 'R2Y2 Sites', url: 'https://r2y2.com/sites' },
  { id: 'r2y2-home', title: 'R2Y2 Home', url: 'https://r2y2.com' },
  { id: 'wiki', title: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page' },
];

export function shouldDefaultSmartFind(url: string | null): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    // Keep r2y2.com in direct mode by default so auth/SvelteKit session works natively;
    // enable Smart Find proxy automatically for external target websites.
    return host !== 'r2y2.com' && !host.endsWith('.r2y2.com');
  } catch {
    return false;
  }
}

/**
 * Extracts target search text from a hint sentence containing quotes like
 * `The article title starts with “Gates of Olympus:...”` -> `Gates of Olympus`.
 * If no quotes exist, returns the trimmed input cleanly.
 */
export function extractHintQuery(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';

  const patterns = [
    /\u201C([^\u201D]+)\u201D/, // “...”
    /"([^"]+)"/, // "..."
    /\u2018([^\u2019]+)\u2019/, // ‘...’
    /\u00AB([^\u00BB]+)\u00BB/, // «...»
    /`([^`]+)`/, // `...`
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      let extracted = match[1].trim();
      if (/(\.{2,}|\u2026)$/.test(extracted)) {
        extracted = extracted.replace(/(\.{2,}|\u2026)+$/, '').trim();
        extracted = extracted.replace(/[:;\-\u2013\u2014,.]+$/, '').trim();
      }
      if (extracted.length > 0) {
        return extracted;
      }
    }
  }

  return trimmed;
}

/**
 * Normalizes and validates user-entered URLs, restricting strictly to http/https schemes.
 */
export function normalizeAndValidateUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return null;
  }

  const hasProtocol = /^https?:\/\//i.test(trimmed);
  const candidate = hasProtocol
    ? trimmed
    : trimmed.includes('.') && !trimmed.includes(' ')
      ? `https://${trimmed}`
      : `https://r2y2.com/${trimmed.replace(/^\/+/, '')}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function deriveTabTitle(url: string | null): string {
  if (!url) return 'New Tab';
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'r2y2.com') {
      if (parsed.pathname === '/sites' || parsed.pathname === '/sites/') {
        return 'R2Y2 Sites';
      }
      if (parsed.pathname === '/' || !parsed.pathname) {
        return 'R2Y2 Home';
      }
      return `R2Y2 · ${parsed.pathname.replace(/^\//, '')}`;
    }
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'Web Page';
  }
}
