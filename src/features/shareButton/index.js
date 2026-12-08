/**
 * Share button lifecycle.
 *
 * Resolves the site adapter for the current page, mounts a button on every
 * post the adapter reports, and keeps the mount in sync as the host re-renders
 * the timeline. All adapter calls are isolated: a broken adapter logs through
 * `SST-1006` and never breaks the page.
 *
 * Settings gating (spec §9.4) lives here: the script-wide `enabled` flag and
 * the resolved site's own toggle decide whether anything is mounted at all.
 * Reacting to the bus events and to in-page navigation keeps the buttons
 * correct without a reload.
 *
 * Navigation is the hard part on single-page apps: the URL can change while
 * the old content is still on screen, and the new page may replace any node on
 * the way down — including the container we were observing. Four independent
 * signals keep the mount correct:
 *
 * - `watchNavigation` reports History API changes, framework navigation events
 *   (including YouTube's `yt-navigate-finish`) and, while an adapter is active,
 *   an address poll for hosts that expose none of them.
 * - One MutationObserver per container catches new posts.
 * - One child-list observer on every ancestor of a container catches the
 *   container itself being replaced, which would otherwise silently kill its
 *   observer.
 * - A bounded settle window retries while a page still has no containers, no
 *   posts or unmounted posts (the YouTube action bar renders after the shell).
 */
import { on } from '../../core/bus.js';
import { getSettings, isSiteEnabled } from '../../core/settings.js';
import { Codes, createLogger } from '../../core/logger/index.js';
import { resolveSite } from '../../sites/index.js';
import { containerQueryAll } from '../../sites/helpers.js';
import { toArray } from '../../utils/dom.js';
import { setNavigationPolling, watchNavigation } from '../../utils/navigation.js';
import {
  installClickDelegate,
  mountShareButton,
  pageHasMountedButtons,
  pruneShareButtons,
  removeShareButtons,
  restyleShareButtons,
} from './inject.js';

const log = createLogger('shareButton');

/** Bus events this feature reacts to (the plan's canonical names). */
const SETTINGS_EVENTS = ['settings:general', 'settings:sites', 'settings:button'];

/** Debounce for DOM mutations, matching the observer strategy in the plan. */
const OBSERVE_DEBOUNCE_MS = 100;
/** First delay of the settle window, and the factor it grows by. */
const SETTLE_INITIAL_DELAY_MS = 200;
const SETTLE_GROWTH = 1.5;
const SETTLE_MAX_DELAY_MS = 1500;
/** Upper bound on the "content is not rendered yet" retry loop. */
const SETTLE_MAX_ATTEMPTS = 24;

/** @type {Map<Element, { observer: MutationObserver, disposed: boolean }>} */
const containerObservers = new Map();
/** @type {Map<Element, MutationObserver>} */
const ancestorObservers = new Map();

let syncTimer = null;
let settleTimer = null;
let settleAttempts = 0;
let settleDelay = SETTLE_INITIAL_DELAY_MS;
let lastSettleMounted = -1;

let bodyObserver = null;
let observedBody = null;
let htmlObserver = null;

let currentAdapter = null;
let lastHref = '';
let stats = { containers: 0, posts: 0, mounted: 0 };
let menuOpener = () => {};
let initialised = false;

/** The current document, or null outside a DOM. */
function currentDocument() {
  try {
    return typeof document !== 'undefined' ? document : null;
  } catch {
    return null;
  }
}

/** The current location, or null outside a DOM. */
function currentLocation() {
  try {
    return typeof location !== 'undefined' ? location : null;
  } catch {
    return null;
  }
}

/** The MutationObserver constructor, or null when the host has none. */
function observerClass() {
  return typeof globalThis.MutationObserver === 'function'
    ? globalThis.MutationObserver
    : null;
}

/** A fresh zeroed stats record. */
function zeroStats() {
  return { containers: 0, posts: 0, mounted: 0 };
}

/** A timer that never keeps a Node test process alive. */
function safeTimeout(fn, delay) {
  const timer = setTimeout(fn, delay);
  timer?.unref?.();
  return timer;
}

/**
 * Sweep away every mounted button, but only on a document where this script
 * actually mounted one. The document-wide shadow walk is expensive and must
 * never run on an unmatched host (AGENTS.md: no document-wide scans).
 *
 * @returns {number} the number of removed buttons
 */
function removeMountedButtons() {
  const doc = currentDocument();
  if (!pageHasMountedButtons(doc)) return 0;
  return removeShareButtons(doc);
}

/**
 * Re-apply the button style to every mounted button, but only on a document
 * that already carries one. Changing the style or the custom colour must show
 * up immediately on the page the user is looking at, and re-mounting would
 * make every button jump to a new position in the host's action bar.
 *
 * @returns {number} the number of restyled buttons
 */
function restyleMountedButtons() {
  const doc = currentDocument();
  if (!pageHasMountedButtons(doc)) return 0;
  return restyleShareButtons(doc);
}

/**
 * Wire the function used when a button activates (normally the share menu).
 * `main.js` calls this in the composition root. A non-function restores the
 * no-op default.
 *
 * @param {(adapter: object, post: Element, anchor: Element) => void} fn
 */
export function setMenuOpener(fn) {
  menuOpener = typeof fn === 'function' ? fn : () => {};
}

/** Invoke the menu opener without letting it break activation. */
function activate(adapter, post, anchor) {
  try {
    menuOpener(adapter, post, anchor);
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'menu opener failed', error);
  }
}

// --- Observer / timer teardown -----------------------------------------

function disconnectContainerObservers() {
  for (const entry of containerObservers.values()) {
    entry.disposed = true;
    try {
      entry.observer.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  containerObservers.clear();
}

function disconnectAncestorObservers() {
  for (const observer of ancestorObservers.values()) {
    try {
      observer.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  ancestorObservers.clear();
}

function disconnectShellWatchers() {
  if (bodyObserver) {
    try {
      bodyObserver.disconnect();
    } catch {
      /* already disconnected */
    }
    bodyObserver = null;
  }
  observedBody = null;

  if (htmlObserver) {
    try {
      htmlObserver.disconnect();
    } catch {
      /* already disconnected */
    }
    htmlObserver = null;
  }
}

function clearSyncTimer() {
  if (syncTimer !== null) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
}

function clearSettleTimer() {
  if (settleTimer !== null) {
    clearTimeout(settleTimer);
    settleTimer = null;
  }
}

/** Stop retrying and give the next page a fresh attempt budget. */
function resetSettle() {
  clearSettleTimer();
  settleAttempts = 0;
  settleDelay = SETTLE_INITIAL_DELAY_MS;
  lastSettleMounted = -1;
}

/** Tear down every observer and timer, leaving mounted buttons alone. */
function teardownAll() {
  disconnectContainerObservers();
  disconnectAncestorObservers();
  disconnectShellWatchers();
  clearSyncTimer();
  clearSettleTimer();
}

// --- Debounced sync ------------------------------------------------------

/**
 * Coalesce every mutation batch, ancestor replacement and shell swap into one
 * sync. A single shared timer replaces the old per-container timers, so a busy
 * feed costs one pass instead of one per container.
 */
function scheduleSync() {
  if (syncTimer !== null) return;
  syncTimer = safeTimeout(() => {
    syncTimer = null;
    syncPosts();
  }, OBSERVE_DEBOUNCE_MS);
}

// --- Container observers -------------------------------------------------

function ensureContainerObservers(containers) {
  const wanted = new Set();
  for (const container of containers) {
    if (container && container.nodeType === 1 && container.isConnected !== false) {
      wanted.add(container);
    }
  }

  for (const [container, entry] of containerObservers) {
    if (!wanted.has(container) || container.isConnected === false) {
      entry.disposed = true;
      try {
        entry.observer.disconnect();
      } catch {
        /* already disconnected */
      }
      containerObservers.delete(container);
    }
  }

  const Observer = observerClass();
  if (!Observer) return;

  for (const container of wanted) {
    if (containerObservers.has(container)) continue;
    const entry = { observer: null, disposed: false };
    try {
      entry.observer = new Observer(() => scheduleSync());
      entry.observer.observe(container, { childList: true, subtree: true });
      containerObservers.set(container, entry);
    } catch (error) {
      log.warn(Codes.BUTTON_MOUNT, 'observing a container failed', error);
    }
  }
}

/**
 * Observe the child list of every ancestor of every container. Child-list
 * only (never `subtree`), so this is a handful of cheap observers: their job
 * is to notice the container being replaced or removed, not to watch posts.
 * Without them a host that swaps its feed root leaves us observing a detached
 * tree, and no further mutation ever arrives.
 *
 * @param {Element[]} containers
 */
function ensureAncestorObservers(containers) {
  const Observer = observerClass();
  const doc = currentDocument();
  if (!Observer || !doc) return;

  const skip = new Set(containers);
  const wanted = new Set();
  for (const container of containers) {
    let node = container && container.parentElement ? container.parentElement : null;
    while (node && node !== doc.body && node !== doc.documentElement) {
      if (!skip.has(node)) wanted.add(node);
      node = node.parentElement;
    }
  }

  for (const node of ancestorObservers.keys()) {
    if (wanted.has(node)) continue;
    try {
      ancestorObservers.get(node).disconnect();
    } catch {
      /* already disconnected */
    }
    ancestorObservers.delete(node);
  }

  for (const node of wanted) {
    if (ancestorObservers.has(node)) continue;
    try {
      const observer = new Observer(() => scheduleSync());
      observer.observe(node, { childList: true });
      ancestorObservers.set(node, observer);
    } catch (error) {
      log.warn(Codes.BUTTON_MOUNT, 'observing a container shell failed', error);
    }
  }
}

// --- Shell watchers ------------------------------------------------------

function installBodyObserver() {
  const doc = currentDocument();
  const Observer = observerClass();
  if (!doc || !Observer || !doc.body) return;
  if (bodyObserver && observedBody === doc.body) return;

  if (bodyObserver) {
    try {
      bodyObserver.disconnect();
    } catch {
      /* ignore */
    }
    bodyObserver = null;
  }

  observedBody = doc.body;
  try {
    bodyObserver = new Observer(() => scheduleSync());
    bodyObserver.observe(doc.body, { childList: true });
  } catch (error) {
    bodyObserver = null;
    observedBody = null;
    log.warn(Codes.BUTTON_MOUNT, 'observing the body failed', error);
  }
}

/**
 * Watch the document for a `<html>`/`<body>` swap and `<body>` for shell
 * changes, re-running the sync when the host replaces its shell. Observing the
 * document (rather than `documentElement`) keeps the watcher alive when the
 * host replaces `<html>` itself.
 */
function installShellWatchers() {
  const doc = currentDocument();
  const Observer = observerClass();
  if (!doc || !Observer) return;

  if (!htmlObserver) {
    try {
      htmlObserver = new Observer(() => {
        if (observedBody !== doc.body) installBodyObserver();
        scheduleSync();
      });
      htmlObserver.observe(doc, { childList: true });
    } catch (error) {
      htmlObserver = null;
      log.warn(Codes.BUTTON_MOUNT, 'observing the document shell failed', error);
    }
  }

  installBodyObserver();
}

// --- Settle loop ---------------------------------------------------------

/**
 * Whether this pass still has work a later render could satisfy: no
 * containers yet, containers without posts (the SPA shell), or posts whose
 * mount point has not rendered (a YouTube action bar, for example).
 */
function needsSettle() {
  return stats.containers === 0 || stats.posts === 0 || stats.mounted < stats.posts;
}

/** Reset the retry budget whenever a pass mounts more buttons than before. */
function recordProgress(mounted) {
  if (mounted > lastSettleMounted) {
    settleAttempts = 0;
    settleDelay = SETTLE_INITIAL_DELAY_MS;
  }
  lastSettleMounted = mounted;
}

/**
 * Retry the apply pass after a delay: single-page apps render containers,
 * action bars and posts after the userscript runs and after the URL changes.
 * The delay grows so a slow page is still retried without spinning, and the
 * attempt cap bounds a page that will never match.
 */
function scheduleSettle() {
  if (settleTimer !== null) return;
  if (settleAttempts >= SETTLE_MAX_ATTEMPTS) return;

  const delay = settleDelay;
  settleTimer = safeTimeout(() => {
    settleTimer = null;
    settleAttempts += 1;
    settleDelay = Math.min(
      SETTLE_MAX_DELAY_MS,
      Math.round(settleDelay * SETTLE_GROWTH),
    );
    applyShareButtonSettings();
  }, delay);
}

// --- Public lifecycle ----------------------------------------------------

/**
 * Resolve the adapter, find its containers and posts, and mount one button
 * per unique post. Returns the stats recorded for this pass.
 *
 * @returns {{ containers: number, posts: number, mounted: number }}
 */
export function syncPosts() {
  try {
    const settings = getSettings();
    const enabled = settings.enabled === true;
    const adapter = enabled ? resolveSite(currentLocation()) : null;

    if (!enabled || !adapter || !isSiteEnabled(adapter.id)) {
      // Disabled, or the SPA navigated away from a supported site: clear
      // anything mounted while an adapter was active and stop observing.
      currentAdapter = null;
      teardownAll();
      resetSettle();
      removeMountedButtons();
      stats = zeroStats();
      return getMountStats();
    }

    currentAdapter = adapter;

    let containers = [];
    try {
      containers = toArray(containerQueryAll(adapter, currentDocument()))
        .filter((container) => container && container.nodeType === 1);
    } catch (error) {
      log.warn(Codes.BUTTON_MOUNT, 'querying containers failed', error);
      containers = [];
    }

    const posts = new Set();
    for (const container of containers) {
      let found;
      try {
        found = adapter.findPosts(container);
      } catch (error) {
        log.warn(Codes.BUTTON_MOUNT, 'findPosts failed', error);
        found = [];
      }
      for (const post of toArray(found)) {
        if (post && post.nodeType === 1 && post.isConnected !== false) posts.add(post);
      }
    }

    // Virtualized feeds drop posts (and our buttons with them); keep the
    // tracked set proportional to what is actually on the page.
    pruneShareButtons();

    let mounted = 0;
    for (const post of posts) {
      try {
        if (mountShareButton(adapter, post, activate)) mounted += 1;
      } catch (error) {
        log.warn(Codes.BUTTON_MOUNT, 'mounting a post failed', error);
      }
    }

    ensureContainerObservers(containers);
    ensureAncestorObservers(containers);
    recordProgress(mounted);
    stats = { containers: containers.length, posts: posts.size, mounted };
    return getMountStats();
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'syncing posts failed', error);
    return getMountStats();
  }
}

/**
 * The last sync's counts. `mounted` reflects the buttons actually present in
 * their posts after that sync, so a host-removed button drops the count on the
 * next pass.
 *
 * @returns {{ containers: number, posts: number, mounted: number }}
 */
export function getMountStats() {
  return { ...stats };
}

/**
 * Re-read settings, ensure the watchers, then sync (or remove every button
 * when the feature or the site is disabled). This is the handler for settings
 * changes and in-page navigation, and the body of every settle retry.
 *
 * Observers are kept across passes: tearing them down and rebuilding them on
 * every settings save or navigation was itself a source of dead observers on
 * single-page apps.
 */
export function applyShareButtonSettings() {
  try {
    const settings = getSettings();
    const enabled = settings.enabled === true;
    const adapter = enabled ? resolveSite(currentLocation()) : null;

    if (!enabled || !adapter || !isSiteEnabled(adapter.id)) {
      currentAdapter = null;
      teardownAll();
      setNavigationPolling(false);
      resetSettle();
      removeMountedButtons();
      stats = zeroStats();
      return;
    }

    currentAdapter = adapter;
    // The URL poll only exists while a supported site is active, so an
    // unmatched or disabled host never carries an idle timer.
    setNavigationPolling(true);

    syncPosts();
    installShellWatchers();

    // A style or colour change only needs the existing buttons repainted; the
    // sync above keeps whatever was new on the page in step with it.
    restyleMountedButtons();

    if (needsSettle()) scheduleSettle();
    else resetSettle();
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'applying share button settings failed', error);
    try {
      teardownAll();
    } catch {
      /* a teardown failure must not escape a settings change */
    }
  }
}

/** Re-sync after a page navigation; a changed URL gets a fresh settle budget. */
function handleNavigation(href) {
  const next = typeof href === 'string' ? href : '';
  if (next !== lastHref) {
    lastHref = next;
    resetSettle();
  }
  applyShareButtonSettings();
}

/**
 * Boot the feature once: install the click delegate, subscribe to the three
 * settings events this feature cares about, watch navigation, and apply.
 * Idempotent.
 */
export function initShareButtonFeature() {
  if (initialised) return;
  initialised = true;

  resetSettle();
  installClickDelegate();

  for (const event of SETTINGS_EVENTS) {
    try {
      on(event, applyShareButtonSettings);
    } catch (error) {
      log.warn(Codes.BUTTON_MOUNT, `subscribing to ${event} failed`, error);
    }
  }

  try {
    watchNavigation(handleNavigation);
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'watching navigation failed', error);
  }

  applyShareButtonSettings();
}
