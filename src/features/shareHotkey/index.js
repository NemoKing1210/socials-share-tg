/**
 * Keyboard shortcut for the share menu.
 *
 * When the feature is enabled in settings, pressing the configured combo
 * highlights the post nearest the middle of the screen and opens the share
 * menu beside it. On a page that holds a single post the menu is centered
 * instead, where there is nothing to point at. The shortcut is off by
 * default, so a fresh install never takes a browser key away from the user.
 *
 * Every guard is deliberate:
 * - a typing target (input, textarea, select, contenteditable) keeps the key;
 * - a repeat from a held key is ignored;
 * - our own overlays (settings dock, dialogs) and an already open menu keep it;
 * - the page is intercepted only when a post was actually found, so Ctrl+S
 *   still saves the page on a profile or an empty feed.
 */
import { Codes, createLogger } from '../../core/logger/index.js';
import { getSettings, isSiteEnabled } from '../../core/settings.js';
import { resolveSite } from '../../sites/index.js';
import { isShareMenuOpen } from '../../ui/shareMenu.js';
import { matchesHotkey } from '../../utils/hotkey.js';
import { collectPosts, pickActivePost } from './activePost.js';
import { clearActivePostHighlight, highlightPost } from './highlight.js';

export { clearActivePostHighlight } from './highlight.js';

const log = createLogger('shareHotkey');

/** Selectors of our own overlays that must keep the shortcut to themselves. */
const OVERLAY_SELECTOR = '.sst-dock, .sst-preview, .sst-shareview, .sst-confirm';

/** Late-bound menu opener: `(adapter, post, options) => boolean`. */
let opener = () => false;
let initialised = false;

/**
 * Wire the function that opens the centered menu. `main.js` calls this in the
 * composition root; a non-function restores the no-op default.
 *
 * @param {(adapter: object, post: Element, options: { placement: 'post'|'center', returnFocus: Element|null, onClose: Function }) => boolean} fn
 */
export function setHotkeyMenuOpener(fn) {
  opener = typeof fn === 'function' ? fn : () => false;
}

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

/**
 * Whether a key press belongs to a text field and must not be taken over.
 *
 * @param {EventTarget|null|undefined} target
 * @returns {boolean}
 */
function isEditableTarget(target) {
  try {
    if (!target || typeof target !== 'object') return false;
    const tag = typeof target.tagName === 'string' ? target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    if (target.isContentEditable === true) return true;
    return typeof target.closest === 'function'
      && target.closest('[contenteditable=""], [contenteditable="true"], '
        + '[contenteditable="plaintext-only"]') !== null;
  } catch {
    return false;
  }
}

/**
 * Whether one of our docks or dialogs is covering the page.
 *
 * @param {Document} doc
 * @returns {boolean}
 */
function overlayIsOpen(doc) {
  try {
    return Boolean(doc.querySelector(OVERLAY_SELECTOR));
  } catch {
    return false;
  }
}

/** preventDefault + stopPropagation, tolerating synthetic events. */
function consume(event) {
  try {
    event.preventDefault();
  } catch {
    /* ignore */
  }
  try {
    event.stopPropagation();
  } catch {
    /* ignore */
  }
}

/**
 * Handle one keydown. Exported so the composition root and tests can invoke it
 * directly; `initShareHotkeyFeature` installs it on the window in the capture
 * phase, before the page can swallow the key.
 *
 * @param {KeyboardEvent|{ key?: unknown, repeat?: boolean, target?: EventTarget, preventDefault?: Function, stopPropagation?: Function }} event
 * @returns {boolean} whether the shortcut was handled
 */
export function handleHotkeyKeyDown(event) {
  try {
    if (!event || typeof event !== 'object' || event.repeat === true) return false;
    // Every shortcut needs Ctrl, Alt or Meta. Bailing out before reading the
    // settings keeps ordinary typing and unmodified keys cheap.
    if (!event.ctrlKey && !event.altKey && !event.metaKey) return false;

    const settings = getSettings();
    if (settings.enabled !== true) return false;
    const hotkey = settings.hotkey;
    if (!hotkey || hotkey.enabled !== true) return false;
    if (!matchesHotkey(event, hotkey.combo)) return false;
    if (isEditableTarget(event.target)) return false;

    const doc = currentDocument();
    if (!doc || overlayIsOpen(doc) || isShareMenuOpen()) return false;

    const adapter = resolveSite(currentLocation());
    if (!adapter || !isSiteEnabled(adapter.id)) return false;

    const posts = collectPosts(adapter, doc);
    const post = pickActivePost(posts);
    if (!post) return false;

    consume(event);
    const returnFocus = doc.activeElement ?? null;
    highlightPost(post);

    let opened = false;
    try {
      opened = opener(adapter, post, {
        placement: posts.length > 1 ? 'post' : 'center',
        returnFocus,
        onClose: clearActivePostHighlight,
      });
    } catch (error) {
      log.warn(Codes.HOTKEY, 'opening the menu from the shortcut failed', error);
      opened = false;
    }
    if (opened === false || opened === null) clearActivePostHighlight();
    return true;
  } catch (error) {
    log.warn(Codes.HOTKEY, 'handling the keyboard shortcut failed', error);
    return false;
  }
}

/**
 * Install the window-level capture listener once. Idempotent. The window (not
 * the document) is used so a page handler cannot stop the shortcut first.
 */
export function initShareHotkeyFeature() {
  if (initialised) return;
  initialised = true;
  try {
    window.addEventListener('keydown', handleHotkeyKeyDown, true);
  } catch {
    /* no window: the shortcut is simply unavailable */
  }
}
