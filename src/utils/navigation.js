/**
 * Page navigation watcher.
 *
 * Hosts swap page content without a full reload. There is no single event
 * that covers every single-page app, so this module combines three sources:
 *
 * 1. The History API (`pushState`/`replaceState`), `popstate`, `hashchange`
 *    and `pageshow` — the generic path.
 * 2. The navigation events popular frameworks already dispatch
 *    (`yt-navigate-finish`, Turbo, pjax, Inertia, Livewire, Astro) and the
 *    Navigation API where the browser exposes it. These fire at the right
 *    moment and, for YouTube, are the only reliable signal inside a userscript
 *    sandbox.
 * 3. An optional URL poll, enabled by {@link setNavigationPolling} only while
 *    a site adapter is active. It is the safety net for a host that changes
 *    the address without any of the signals above, and costs one string
 *    comparison per tick (never a DOM scan).
 *
 * Listeners run when the navigation happens, which can be before (or after)
 * the new content mounts — never assume the page is rendered. Features that
 * look for a container should retry on a bounded settle window.
 *
 * `install()` patches the shared `history` object once per window; the
 * `__sstWrapped` marker keeps a second module instance from double-wrapping.
 */
const listeners = new Set();
let installed = false;

/** Events SPA frameworks dispatch when a route is ready. */
const SITE_EVENTS = [
  'yt-navigate-finish',
  'spfdone',
  'turbo:load',
  'turbo:render',
  'pjax:end',
  'inertia:navigate',
  'livewire:navigated',
  'astro:page-load',
];

/** How often the fallback URL check runs while polling is enabled. */
const POLL_INTERVAL_MS = 700;

let polling = false;
let pollTimer = null;
let lastPolledHref = '';
let lastEventKey = '';
let lastEventAt = 0;

/** The current href, or '' outside a DOM. Never throws. */
function currentHref() {
  try {
    return typeof location !== 'undefined' && location && typeof location.href === 'string'
      ? location.href
      : '';
  } catch {
    return '';
  }
}

function notify() {
  const href = currentHref();
  for (const fn of [...listeners]) {
    try {
      fn(href);
    } catch {
      /* one bad listener never breaks navigation */
    }
  }
}

/**
 * A site navigation event may be dispatched on `document` and reach the
 * `window` listener too; collapse the duplicates without swallowing a real
 * second navigation (the event type or the URL must differ).
 *
 * @param {Event} event
 */
function onSiteEvent(event) {
  const key = `${event && event.type ? event.type : ''}|${currentHref()}`;
  const now = Date.now();
  if (key === lastEventKey && now - lastEventAt < 250) return;
  lastEventKey = key;
  lastEventAt = now;
  notify();
}

/** Compare the address and notify only when it changed. */
function pollHref() {
  try {
    if (typeof document !== 'undefined' && document && document.hidden) return;
  } catch {
    /* an unreadable visibility flag must not stop the check */
  }
  const href = currentHref();
  if (href === '' || href === lastPolledHref) return;
  lastPolledHref = href;
  notify();
}

function startPolling() {
  if (pollTimer !== null) return;
  lastPolledHref = currentHref();
  pollTimer = setInterval(pollHref, POLL_INTERVAL_MS);
  // Node (tests) must not be kept alive by the fallback check.
  pollTimer?.unref?.();
}

function stopPolling() {
  if (pollTimer === null) return;
  clearInterval(pollTimer);
  pollTimer = null;
}

/**
 * Turn the URL fallback on or off. The share-button lifecycle enables it only
 * while a site adapter is active, so an unmatched or disabled host never pays
 * for a timer (the project's no-idle-work invariant).
 *
 * @param {boolean} enabled
 */
export function setNavigationPolling(enabled) {
  polling = Boolean(enabled);
  if (polling) startPolling();
  else stopPolling();
}

function install() {
  if (installed) return;
  installed = true;

  for (const method of ['pushState', 'replaceState']) {
    try {
      const original = history[method];
      if (typeof original !== 'function' || original.__sstWrapped) continue;
      const wrapped = function (...args) {
        const result = original.apply(this, args);
        notify();
        return result;
      };
      wrapped.__sstWrapped = true;
      history[method] = wrapped;
    } catch {
      /* history is not patchable here */
    }
  }

  try {
    window.addEventListener('popstate', notify);
    window.addEventListener('hashchange', notify);
    window.addEventListener('pageshow', notify);
  } catch {
    /* no window: history and the site events still cover what they can */
  }

  for (const type of SITE_EVENTS) {
    // Framework events are usually dispatched on `document`; listening on the
    // window too catches the ones dispatched there. `onSiteEvent` collapses
    // the duplicate when the event bubbles from document to window.
    try {
      document.addEventListener(type, onSiteEvent);
    } catch {
      /* this document rejects the listener */
    }
    try {
      window.addEventListener(type, onSiteEvent);
    } catch {
      /* no window */
    }
  }

  try {
    const navigation = window.navigation;
    if (navigation && typeof navigation.addEventListener === 'function') {
      // The Navigation API resolves after the new page's content is ready and
      // does not depend on the History patch succeeding.
      navigation.addEventListener('navigatesuccess', notify);
      navigation.addEventListener('currententrychange', notify);
    }
  } catch {
    /* not exposed here */
  }
}

/**
 * Subscribe to page URL changes. Returns an unsubscribe function.
 *
 * @param {(href: string) => void} fn
 * @returns {() => void}
 */
export function watchNavigation(fn) {
  install();
  listeners.add(fn);
  return () => listeners.delete(fn);
}
