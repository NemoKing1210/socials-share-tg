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
 */
import { on } from '../../core/bus.js';
import { getSettings, isSiteEnabled } from '../../core/settings.js';
import { Codes, createLogger } from '../../core/logger/index.js';
import { resolveSite } from '../../sites/index.js';
import { shadowQueryAll } from '../../sites/helpers.js';
import { toArray } from '../../utils/dom.js';
import { watchNavigation } from '../../utils/navigation.js';
import {
  installClickDelegate,
  mountShareButton,
  pageHasMountedButtons,
  removeShareButtons,
  restyleShareButtons,
} from './inject.js';

const log = createLogger('shareButton');

/** Bus events this feature reacts to (the plan's canonical names). */
const SETTINGS_EVENTS = ['settings:general', 'settings:sites', 'settings:button'];

/** Debounce for DOM mutations, matching the observer strategy in the plan. */
const OBSERVE_DEBOUNCE_MS = 120;
/** How long a sync takes between settle attempts. */
const SETTLE_INTERVAL_MS = 250;
/** Upper bound on the "content is not rendered yet" retry loop. */
const SETTLE_MAX_ATTEMPTS = 20;

/** @type {Map<Element, { observer: MutationObserver, timer: any, disposed: boolean }>} */
const observers = new Map();

let bodyObserver = null;
let observedBody = null;
let htmlObserver = null;
let shellTimer = null;

let settleTimer = null;
let settleAttempts = 0;

let currentAdapter = null;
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

/** A fresh zeroed stats record. */
function zeroStats() {
  return { containers: 0, posts: 0, mounted: 0 };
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
  for (const entry of observers.values()) {
    entry.disposed = true;
    try {
      entry.observer.disconnect();
    } catch {
      /* already disconnected */
    }
    if (entry.timer !== null) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
  }
  observers.clear();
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

  if (shellTimer !== null) {
    clearTimeout(shellTimer);
    shellTimer = null;
  }
}

function clearSettleTimer() {
  if (settleTimer !== null) {
    clearTimeout(settleTimer);
    settleTimer = null;
  }
}

/** Stop retrying and reset the attempt counter (a container appeared). */
function resetSettle() {
  clearSettleTimer();
  settleAttempts = 0;
}

/** Tear down every observer and timer, leaving mounted buttons alone. */
function teardownAll() {
  disconnectContainerObservers();
  disconnectShellWatchers();
  clearSettleTimer();
}

// --- Container observers -------------------------------------------------

function scheduleContainerSync(entry) {
  if (entry.disposed) return;
  if (entry.timer !== null) clearTimeout(entry.timer);
  entry.timer = setTimeout(() => {
    entry.timer = null;
    if (!entry.disposed) syncPosts();
  }, OBSERVE_DEBOUNCE_MS);
}

/**
 * One debounced observer per container. Recreated on every sync, so observers
 * on containers that left the document simply disappear.
 *
 * @param {Element[]} containers
 */
function rebuildContainerObservers(containers) {
  disconnectContainerObservers();
  const Observer = typeof globalThis.MutationObserver === 'function'
    ? globalThis.MutationObserver
    : null;
  if (!Observer) return;

  for (const container of containers) {
    if (!container || container.isConnected === false) continue;
    const entry = { observer: null, timer: null, disposed: false };
    try {
      entry.observer = new Observer(() => scheduleContainerSync(entry));
      entry.observer.observe(container, { childList: true, subtree: true });
      observers.set(container, entry);
    } catch (error) {
      log.warn(Codes.BUTTON_MOUNT, 'observing a container failed', error);
    }
  }
}

// --- Shell watchers ------------------------------------------------------

function scheduleShellApply() {
  if (shellTimer !== null) clearTimeout(shellTimer);
  shellTimer = setTimeout(() => {
    shellTimer = null;
    applyShareButtonSettings();
  }, OBSERVE_DEBOUNCE_MS);
}

function installBodyObserver() {
  const doc = currentDocument();
  const Observer = typeof globalThis.MutationObserver === 'function'
    ? globalThis.MutationObserver
    : null;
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
    bodyObserver = new Observer(() => scheduleShellApply());
    bodyObserver.observe(doc.body, { childList: true });
  } catch (error) {
    bodyObserver = null;
    observedBody = null;
    log.warn(Codes.BUTTON_MOUNT, 'observing the body failed', error);
  }
}

/**
 * Watch `<html>` for a body swap and `<body>` for shell changes, re-running
 * the whole apply pass when the host replaces its shell.
 */
function installShellWatchers() {
  const doc = currentDocument();
  const Observer = typeof globalThis.MutationObserver === 'function'
    ? globalThis.MutationObserver
    : null;
  if (!doc || !Observer) return;

  if (!htmlObserver && doc.documentElement) {
    try {
      htmlObserver = new Observer(() => {
        if (observedBody !== doc.body) installBodyObserver();
        scheduleShellApply();
      });
      htmlObserver.observe(doc.documentElement, { childList: true });
    } catch (error) {
      htmlObserver = null;
      log.warn(Codes.BUTTON_MOUNT, 'observing the document shell failed', error);
    }
  }

  installBodyObserver();
}

// --- Settle loop ---------------------------------------------------------

/**
 * Retry the apply pass when the initial sync found no container: single-page
 * apps often render the timeline after the userscript runs.
 */
function scheduleSettle() {
  if (settleTimer !== null) return;
  if (settleAttempts >= SETTLE_MAX_ATTEMPTS) return;

  settleTimer = setTimeout(() => {
    settleTimer = null;
    settleAttempts += 1;
    applyShareButtonSettings();
  }, SETTLE_INTERVAL_MS);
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

    if (!enabled) {
      teardownAll();
      resetSettle();
      removeMountedButtons();
      stats = zeroStats();
      return getMountStats();
    }

    if (!adapter) {
      // No supported site here (e.g. the SPA navigated away): clear anything
      // mounted while another adapter was active and stop observing.
      currentAdapter = null;
      teardownAll();
      resetSettle();
      removeMountedButtons();
      stats = zeroStats();
      return getMountStats();
    }

    if (!isSiteEnabled(adapter.id)) {
      teardownAll();
      resetSettle();
      removeMountedButtons();
      stats = zeroStats();
      return getMountStats();
    }

    currentAdapter = adapter;
    disconnectContainerObservers();

    let containers = [];
    try {
      containers = shadowQueryAll(currentDocument(), adapter.containerSelector);
    } catch (error) {
      log.warn(Codes.BUTTON_MOUNT, 'querying containers failed', error);
      containers = [];
    }

    if (containers.length > 0) resetSettle();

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
        if (post && post.nodeType === 1) posts.add(post);
      }
    }

    let mounted = 0;
    for (const post of posts) {
      try {
        const ok = mountShareButton(adapter, post, activate);
        if (ok && shadowQueryAll(post, '.sst-share-btn').length > 0) mounted += 1;
      } catch (error) {
        log.warn(Codes.BUTTON_MOUNT, 'mounting a post failed', error);
      }
    }

    rebuildContainerObservers(containers);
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
 * Re-read settings, tear down stale observers, then sync (or remove every
 * button when the feature or the site is disabled). This is the handler for
 * settings changes and in-page navigation.
 */
export function applyShareButtonSettings() {
  try {
    teardownAll();

    const settings = getSettings();
    const enabled = settings.enabled === true;
    const adapter = enabled ? resolveSite(currentLocation()) : null;

    if (!enabled || !adapter || !isSiteEnabled(adapter.id)) {
      currentAdapter = null;
      resetSettle();
      removeMountedButtons();
      stats = zeroStats();
      return;
    }

    syncPosts();
    installShellWatchers();

    // A style or colour change only needs the existing buttons repainted; the
    // sync above keeps whatever was new on the page in step with it.
    restyleMountedButtons();

    if (stats.containers > 0) resetSettle();
    else scheduleSettle();
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'applying share button settings failed', error);
    try {
      teardownAll();
    } catch {
      /* a teardown failure must not escape a settings change */
    }
  }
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
    watchNavigation(() => applyShareButtonSettings());
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'watching navigation failed', error);
  }

  applyShareButtonSettings();
}
