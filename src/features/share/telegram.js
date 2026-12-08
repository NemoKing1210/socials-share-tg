/**
 * Telegram deep links.
 *
 * `buildShareUrl` turns a post URL and optional text into a `t.me/share/url`
 * or `tg://msg_url` link. `openShare` performs the navigation: a new tab for
 * Telegram Web, `location.href` for the desktop app. Both entry points are
 * total — the URL scheme check runs again inside `openShare`, so a caller
 * cannot route a `javascript:` or `data:` value into the browser, and nothing
 * here throws.
 */
import {
  SHARE_TEXT_TRIM_MAX,
  TELEGRAM_DESKTOP_SHARE,
  TELEGRAM_WEB_SHARE,
} from '../../core/constants.js';
import { t } from '../../i18n/index.js';
import { showToast } from '../../ui/toast.js';
import { isHttpUrl } from '../../utils/url.js';

/** @returns {Window|object|null} the browser window, never throws */
function getWindow() {
  try {
    if (typeof window !== 'undefined' && window) return window;
  } catch {
    /* a sandboxed context may reject the global read */
  }
  return null;
}

/** @param {unknown} target @returns {'web'|'desktop'} */
function normalizeTarget(target) {
  return target === 'desktop' ? 'desktop' : 'web';
}

/**
 * Build a Telegram share link.
 *
 * @param {object} [options]
 * @param {'web'|'desktop'} [options.target] defaults to Telegram Web
 * @param {unknown} [options.url] absolute http(s) post URL
 * @param {unknown} [options.text] optional text, capped at
 *   `SHARE_TEXT_TRIM_MAX` characters
 * @returns {string|null} the deep link, or `null` for an unusable URL
 */
export function buildShareUrl(options = {}) {
  try {
    const { target, url, text } = options || {};
    if (!isHttpUrl(url)) return null;

    const base = normalizeTarget(target) === 'desktop'
      ? TELEGRAM_DESKTOP_SHARE
      : TELEGRAM_WEB_SHARE;

    const params = new URLSearchParams();
    params.set('url', url);
    if (typeof text === 'string' && text !== '') {
      params.set('text', text.slice(0, SHARE_TEXT_TRIM_MAX));
    }
    return `${base}?${params.toString()}`;
  } catch {
    return null;
  }
}

/**
 * Show a sticky toast explaining that sharing was blocked, optionally with an
 * action that retries the same navigation.
 *
 * @param {string|null} link
 * @param {'web'|'desktop'} target
 */
function showBlocked(link, target) {
  const options = {
    type: 'warning',
    title: t('toast.shareBlocked'),
    duration: 0,
  };
  if (link) {
    options.actions = [{
      label: t('toast.openTelegramAction'),
      tone: 'primary',
      icon: 'send',
      onClick: () => retryOpen(link, target),
    }];
  }
  try {
    showToast(options);
  } catch {
    /* a missing document must not turn a blocked share into a thrown error */
  }
}

/**
 * Open `link` in a new tab, detecting popup blocking with the two-step that
 * `noopener` allows: synchronously open a blank tab inside the click gesture,
 * then navigate it. `window.open(link, '_blank', 'noopener')` cannot be used
 * for detection because the spec requires it to return `null` even when the
 * tab opens, so a truthy return says nothing.
 *
 * The returned window is a real navigation target here (not a nulled
 * `noopener` handle), so clearing `opener` is required to keep the target
 * isolated. A proxy that refuses that assignment must not turn a successful
 * open into a failure, hence the inner try/catch. Assigning the location is
 * the actual navigation: if it throws, the caller treats the open as failed.
 *
 * @param {Window|object} win
 * @param {string} link
 * @returns {boolean} whether a blank tab was opened
 */
function openInNewTab(win, link) {
  const opened = win.open('', '_blank');
  if (!opened) return false;
  try {
    opened.opener = null;
  } catch {
    /* some proxies refuse the opener assignment */
  }
  opened.location.href = link;
  return true;
}

/**
 * Repeat the navigation without re-validating (the link was already built by
 * `buildShareUrl`). Failures are swallowed: the toast stays on screen.
 *
 * @param {string} link
 * @param {'web'|'desktop'} target
 */
function retryOpen(link, target) {
  try {
    const win = getWindow();
    if (!win) return;
    if (target === 'desktop') {
      if (win.location) win.location.href = link;
      return;
    }
    if (typeof win.open === 'function') openInNewTab(win, link);
  } catch {
    /* the retry is best-effort */
  }
}

/**
 * Open a Telegram share link.
 *
 * `web` opens a blank tab and navigates it (see `openInNewTab`); a blocked
 * popup or a thrown error shows a sticky toast with an "Open Telegram" retry
 * action and returns `false`. `desktop` assigns `location.href` so the custom
 * scheme does not need a popup. Never throws.
 *
 * @param {object} [options]
 * @param {'web'|'desktop'} [options.target]
 * @param {unknown} [options.url]
 * @param {unknown} [options.text]
 * @returns {boolean} whether the navigation was issued
 */
export function openShare(options = {}) {
  const { target, url, text } = options || {};
  const mode = normalizeTarget(target);
  const link = buildShareUrl({ target: mode, url, text });
  if (!link) {
    showBlocked(null, mode);
    return false;
  }

  const win = getWindow();
  if (!win) {
    showBlocked(link, mode);
    return false;
  }

  if (mode === 'desktop') {
    try {
      if (!win.location) throw new Error('no-location');
      win.location.href = link;
      return true;
    } catch {
      showBlocked(link, mode);
      return false;
    }
  }

  try {
    if (typeof win.open !== 'function') throw new Error('no-window-open');
    if (openInNewTab(win, link)) return true;
    showBlocked(link, mode);
    return false;
  } catch {
    showBlocked(link, mode);
    return false;
  }
}
