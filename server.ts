import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 5 * 1024 * 1024; // 5MB cap

function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.replace(/^::ffff:/i, '');
  const version = net.isIP(cleaned);

  if (version === 4) {
    const parts = cleaned.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (version === 6) {
    const lower = cleaned.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // fc00::/7 unique local
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (lower.startsWith('ff')) return true; // multicast
    return false;
  }

  return true;
}

async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local and internal hostnames are blocked.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or reserved IP addresses are blocked.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Hostname could not be resolved.');
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Resolved IP address is private or reserved.');
    }
  }

  return parsed;
}

async function fetchSafelyWithRedirects(
  initialUrl: string,
  userAgent: string
): Promise<{ response: globalThis.Response; finalUrl: string }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const validated = await validateExternalUrl(currentUrl);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(validated.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': userAgent,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          throw new Error('Redirect missing location header.');
        }
        currentUrl = new URL(location, validated.toString()).toString();
        continue;
      }

      return { response: res, finalUrl: validated.toString() };
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error('Too many redirects.');
}

const SMART_FIND_SCRIPT = `(() => {
  if (window.__r2y2SmartFindLoaded) return;
  window.__r2y2SmartFindLoaded = true;

  const MARK_ATTR = 'data-r2y2-find';
  const ACTIVE_ATTR = 'data-r2y2-active';
  const STYLE_ID = 'r2y2-find-style';
  let currentQuery = '';
  let marks = [];
  let activeIndex = -1;
  let lastAutoHintQuery = '';
  let hintTimer = null;
  let rehighlightTimer = null;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = \`
      mark[\${MARK_ATTR}="true"] {
        background-color: rgba(220, 38, 38, 0.36) !important;
        color: inherit !important;
        border-bottom: 2.5px solid #ef4444 !important;
        box-shadow: 0 1px 0 0 #ef4444 !important;
        border-radius: 2px !important;
        padding: 0 1px !important;
        text-decoration: none !important;
      }
      mark[\${MARK_ATTR}="true"][\${ACTIVE_ATTR}="true"] {
        background-color: rgba(239, 68, 68, 0.65) !important;
        border-bottom: 3px solid #fca5a5 !important;
        outline: 1px solid #ef4444 !important;
      }
    \`;
    (document.head || document.documentElement).appendChild(style);
  }

  function extractQuotedHint(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const patterns = [
      /\\u201C([^\\u201D]+)\\u201D/,
      /"([^"]+)"/,
      /\\u2018([^\\u2019]+)\\u2019/,
      /\\u00AB([^\\u00BB]+)\\u00BB/,
      /\`([^\`]+)\`/
    ];
    for (const pattern of patterns) {
      const m = raw.match(pattern);
      if (m && m[1]) {
        let extracted = m[1].trim();
        if (/(\\.{2,}|\\u2026)$/.test(extracted)) {
          extracted = extracted.replace(/(\\.{2,}|\\u2026)+$/, '').trim();
          extracted = extracted.replace(/[:;\\-\\u2013\\u2014,.]+$/, '').trim();
        }
        if (extracted.length >= 2) {
          return extracted;
        }
      }
    }
    return '';
  }

  function isYellowishColor(colorStr) {
    if (!colorStr) return false;
    const m = colorStr.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/i);
    if (!m) return false;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    return r >= 160 && g >= 120 && b <= 110;
  }

  function isHintWidgetNode(el) {
    if (!el || el.nodeType !== 1) return false;
    const txt = (el.innerText || el.textContent || '').trim();
    if (!txt) return false;
    if (/Treasure\\s*Hunt/i.test(txt) && /Hint\\s*\\d+\\s*\\/\\s*\\d+/i.test(txt)) {
      return true;
    }
    return false;
  }

  function collectRoots(root, list) {
    list.push(root);
    const all = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (let i = 0; i < all.length; i++) {
      if (all[i].shadowRoot) {
        collectRoots(all[i].shadowRoot, list);
      }
    }
  }

  function scanForHintBox() {
    const roots = [];
    collectRoots(document, roots);

    for (const root of roots) {
      const candidates = root.querySelectorAll ? root.querySelectorAll('div, section, aside, p, span') : [];
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        const text = (el.innerText || el.textContent || '').trim();
        if (!text || text.length > 500) continue;

        const looksLikeHintLabel = /Hint\\s*\\d+\\s*\\/\\s*\\d+/i.test(text);
        let hasYellowBorder = false;
        try {
          const cs = window.getComputedStyle(el);
          hasYellowBorder = isYellowishColor(cs.borderTopColor) || isYellowishColor(cs.borderColor);
        } catch {}

        if (looksLikeHintLabel || (hasYellowBorder && /[\\u201C"]/.test(text))) {
          const query = extractQuotedHint(text);
          if (query && query !== lastAutoHintQuery) {
            lastAutoHintQuery = query;
            window.parent.postMessage({
              type: 'R2Y2_HINT_DETECTED',
              query,
              rawHint: text
            }, '*');
            applyFind(query, true);
            return;
          }
        }
      }
    }
  }

  function clearMarks() {
    const existing = document.querySelectorAll('mark[' + MARK_ATTR + '="true"]');
    for (let i = 0; i < existing.length; i++) {
      const mark = existing[i];
      const parent = mark.parentNode;
      if (!parent) continue;
      parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
      parent.normalize();
    }
    marks = [];
    activeIndex = -1;
  }

  function shouldSkipNode(node) {
    let el = node.parentElement;
    while (el) {
      const tag = el.tagName;
      if (
        tag === 'SCRIPT' ||
        tag === 'STYLE' ||
        tag === 'NOSCRIPT' ||
        tag === 'TEXTAREA' ||
        tag === 'INPUT' ||
        tag === 'SELECT' ||
        tag === 'SVG' ||
        tag === 'CANVAS' ||
        tag === 'MARK'
      ) {
        return true;
      }
      if (isHintWidgetNode(el)) {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  function setActiveMark(index, scroll) {
    if (marks.length === 0) {
      activeIndex = -1;
      return;
    }
    for (let i = 0; i < marks.length; i++) {
      marks[i].removeAttribute(ACTIVE_ATTR);
    }
    activeIndex = ((index % marks.length) + marks.length) % marks.length;
    const target = marks[activeIndex];
    target.setAttribute(ACTIVE_ATTR, 'true');
    if (scroll) {
      try {
        target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      } catch {}
    }
  }

  function notifyResults() {
    window.parent.postMessage({
      type: 'R2Y2_FIND_RESULTS',
      query: currentQuery,
      total: marks.length,
      currentIndex: activeIndex
    }, '*');
  }

  function applyFind(query, autoScroll) {
    ensureStyle();
    clearMarks();
    currentQuery = (query || '').trim();
    if (!currentQuery || currentQuery.length < 1) {
      notifyResults();
      return;
    }

    const lowerQuery = currentQuery.toLowerCase();
    const qLen = currentQuery.length;
    const textNodes = [];
    const walker = document.createTreeWalker(
      document.body || document.documentElement,
      NodeFilter.SHOW_TEXT,
      null
    );

    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      if (shouldSkipNode(node)) continue;
      if (node.nodeValue.toLowerCase().includes(lowerQuery)) {
        textNodes.push(node);
      }
    }

    for (let i = 0; i < textNodes.length; i++) {
      const textNode = textNodes[i];
      const text = textNode.nodeValue;
      const lowerText = text.toLowerCase();
      let startIdx = 0;
      let matchIdx = lowerText.indexOf(lowerQuery, startIdx);
      if (matchIdx === -1) continue;

      const frag = document.createDocumentFragment();
      while (matchIdx !== -1) {
        if (matchIdx > startIdx) {
          frag.appendChild(document.createTextNode(text.slice(startIdx, matchIdx)));
        }
        const mark = document.createElement('mark');
        mark.setAttribute(MARK_ATTR, 'true');
        mark.textContent = text.slice(matchIdx, matchIdx + qLen);
        frag.appendChild(mark);
        marks.push(mark);

        startIdx = matchIdx + qLen;
        matchIdx = lowerText.indexOf(lowerQuery, startIdx);
      }

      if (startIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(startIdx)));
      }

      if (textNode.parentNode) {
        textNode.parentNode.replaceChild(frag, textNode);
      }
    }

    if (marks.length > 0) {
      setActiveMark(0, Boolean(autoScroll));
    }
    notifyResults();
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'R2Y2_FIND_SET') {
      applyFind(data.query || '', data.autoScroll !== false);
    } else if (data.type === 'R2Y2_FIND_STEP') {
      if (marks.length > 0) {
        setActiveMark(activeIndex + (data.direction === -1 ? -1 : 1), true);
        notifyResults();
      }
    } else if (data.type === 'R2Y2_FIND_CLEAR') {
      currentQuery = '';
      clearMarks();
      notifyResults();
    } else if (data.type === 'R2Y2_SCAN_HINT') {
      lastAutoHintQuery = '';
      scanForHintBox();
    }
  });

  // Intercept link clicks to stay inside Smart Find proxy
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || !target.closest) return;
    const anchor = target.closest('a[href]');
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
    try {
      const resolved = new URL(anchor.href, document.baseURI).toString();
      if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
        event.preventDefault();
        window.parent.postMessage({ type: 'R2Y2_NAVIGATE', url: resolved }, '*');
      }
    } catch {}
  }, true);

  // Forward Ctrl+F / Cmd+F to parent Find-in-Page bar
  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      window.parent.postMessage({ type: 'R2Y2_OPEN_FIND' }, '*');
    }
  });

  const observer = new MutationObserver((mutations) => {
    let onlyOurMarks = true;
    for (let i = 0; i < mutations.length; i++) {
      const target = mutations[i].target;
      if (target && target.nodeType === 1 && target.getAttribute && target.getAttribute(MARK_ATTR)) {
        continue;
      }
      onlyOurMarks = false;
      break;
    }
    if (onlyOurMarks) return;

    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      scanForHintBox();
    }, 250);

    if (currentQuery) {
      clearTimeout(rehighlightTimer);
      rehighlightTimer = setTimeout(() => {
        // Only re-run if page text added new unhighlighted content
        const currentCount = document.querySelectorAll('mark[' + MARK_ATTR + '="true"]').length;
        if (currentCount === 0) {
          applyFind(currentQuery, false);
        }
      }, 450);
    }
  });

  function startObserver() {
    if (!document.body) return;
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    scanForHintBox();
    // Periodic fallback check in case widget injects into shadowRoot asynchronously
    setInterval(scanForHintBox, 1800);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserver);
  } else {
    startObserver();
  }
})();`;

function injectIntoHtml(html: string, baseUrl: string): string {
  const escapedBase = baseUrl
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const baseTag = `<base href="${escapedBase}" target="_self" />`;
  const scriptTag = `<script src="/api/smart-find.js" defer></script>`;

  // Strip restrictive meta CSP tags so Smart Find script can run cleanly
  let cleaned = html.replace(
    /<meta[^>]*http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi,
    ''
  );

  if (/<head[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<head[^>]*>/i, (match) => `${match}\n${baseTag}`);
  } else {
    cleaned = `${baseTag}\n${cleaned}`;
  }

  if (/<\/body>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<\/body>/i, `${scriptTag}\n</body>`);
  } else {
    cleaned = `${cleaned}\n${scriptTag}`;
  }

  return cleaned;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/smart-find.js', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(SMART_FIND_SCRIPT);
  });

  app.get('/api/proxy', async (req: Request, res: Response) => {
    const rawUrl = req.query.url;
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      res.status(400).send('Missing url parameter.');
      return;
    }

    const ua =
      req.query.ua === 'mobile'
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
        : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

    try {
      const { response, finalUrl } = await fetchSafelyWithRedirects(rawUrl.trim(), ua);
      const contentType = response.headers.get('content-type') || 'text/html; charset=utf-8';

      if (contentType.toLowerCase().includes('text/html')) {
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength > MAX_HTML_BYTES) {
          res.status(413).send('Page exceeds maximum proxy size limit.');
          return;
        }
        const html = new TextDecoder('utf-8').decode(buffer);
        const injected = injectIntoHtml(html, finalUrl);

        res.status(response.status);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-R2Y2-Final-Url', finalUrl);
        res.send(injected);
        return;
      }

      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength > MAX_HTML_BYTES) {
        res.status(413).send('Asset exceeds maximum proxy size limit.');
        return;
      }
      res.status(response.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(Buffer.from(arrayBuf));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load website.';
      const safeExternalHref = /^https?:\/\//i.test(rawUrl.trim())
        ? rawUrl.trim().replace(/"/g, '&quot;').replace(/</g, '&lt;')
        : '';
      res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8').send(`
        <!doctype html>
        <html>
          <body style="margin:0;background:#0c101b;color:#e2e8f0;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;padding:24px;text-align:center;">
            <div style="max-width:440px;">
              <h2 style="margin:0 0 8px;font-size:18px;color:#f8fafc;">Smart Find Mode could not load this page</h2>
              <p style="margin:0 0 16px;font-size:13px;color:#94a3b8;">${message.replace(/</g, '&lt;')}</p>
              ${
                safeExternalHref
                  ? `<a href="${safeExternalHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 16px;background:#0ea5e9;color:#082f49;font-weight:600;font-size:13px;border-radius:8px;text-decoration:none;">Open Directly</a>`
                  : ''
              }
            </div>
          </body>
        </html>
      `);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
