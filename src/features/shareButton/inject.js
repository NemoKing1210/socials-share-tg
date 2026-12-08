/**
 * Share button injection.
 *
 * A button is mounted next to the adapter's mount point inside each post and
 * marked on the post with `data-sst-mounted`. Every entry point is total: a
 * throwing adapter, a detached post or a missing DOM returns `false` instead
 * of breaking the page.
 *
 * Activation has two mutually exclusive paths, chosen when a button is
 * created:
 *
 * - `createShareButton` attaches a direct click listener while no document
 *   delegate is installed (plain unit tests, early mounts).
 * - Once `installClickDelegate()` has registered the capture-phase listener
 *   on `document`, newly created buttons get no direct listener and the
 *   delegate owns every activation. This keeps re-rendered buttons working
 *   without doubling activation.
 *
 * Buttons created before the delegate installs keep their direct listener;
 * the delegate's capture listener runs first and stops propagation, so a
 * later event still activates exactly once.
 */
import { t } from '../../i18n/index.js';
import { getButtonSettings } from '../../core/settings.js';
import { telegramIcon } from '../../ui/icons.js';
import { Codes, createLogger } from '../../core/logger/index.js';
import { shadowClosest, shadowQueryAll } from '../../sites/helpers.js';
import { el } from '../../utils/dom.js';
import { contrastForeground, normalizeHexColor } from '../../utils/color.js';
import { BUTTON_CUSTOM_COLOR_DEFAULT } from '../../core/constants.js';

const log = createLogger('shareButton');

/** Marks a post that already carries our button. */
export const MARK_ATTR = 'data-sst-mounted';
/**
 * Marks the document where this script mounted at least one button. It gates
 * the removal sweep so an unmatched host never pays for a document-wide scan.
 */
export const PAGE_MARK_ATTR = 'data-sst-page-mounted';

const BUTTON_SELECTOR = '.sst-share-btn';
const BUTTON_CLASS = 'sst-share-btn';
const MONO_CLASS = 'sst-share-btn--mono';
const CUSTOM_CLASS = 'sst-share-btn--custom';
/**
 * The sample shown in the settings panel uses the real button classes so it is
 * styled by the same rules, but it is not mounted on a post: leave it out of
 * the removal and restyle sweeps, or saving a style while the dock is open
 * would strip it (or repaint it with the saved values instead of the draft).
 */
export const PREVIEW_CLASS = 'sst-share-btn--preview';
/** Buttons the feature owns, excluding the inert settings sample. */
const MOUNTED_BUTTON_SELECTOR = `${BUTTON_SELECTOR}:not(.${PREVIEW_CLASS})`;

/**
 * Styles for a button mounted inside an open shadow root (Reddit). Document
 * stylesheets do not cross a shadow boundary, so the root gets its own copy.
 * Custom properties still inherit from the page's `:root`, hence the fallbacks.
 *
 * The brand mark bakes a blue disc into the SVG; the button paints its own
 * circle, so that disc is dropped. Otherwise the disc keeps the base colour
 * while the button behind it darkens on hover.
 */
const SHADOW_BUTTON_CSS = [
  '.sst-share-btn{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;',
  'box-sizing:border-box;width:28px;height:28px;margin:0;margin-inline-start:6px;padding:0;',
  'overflow:hidden;color:#fff;background:var(--sst-brand,#229ED9);border:0;border-radius:50%;',
  'font:inherit;line-height:1;vertical-align:middle;cursor:pointer;appearance:none;',
  'transition:background-color .15s ease,filter .15s ease}',
  '.sst-share-btn svg{display:block;width:20px;height:20px}',
  '.sst-share-btn svg circle{fill:none}',
  '.sst-share-btn:hover{background:var(--sst-brand-strong,#1a8bc4)}',
  '.sst-share-btn:active{filter:brightness(.92)}',
  '.sst-share-btn:focus-visible{outline:2px solid var(--sst-brand,#229ED9);outline-offset:2px}',
  '.sst-share-btn--mono{color:inherit;background:transparent;border:0}',
  '.sst-share-btn--mono svg circle{fill:none}',
  '.sst-share-btn--mono svg path{fill:currentColor}',
  '.sst-share-btn--mono:hover{background:color-mix(in srgb,currentColor 12%,transparent)}',
  '.sst-share-btn--custom svg circle{fill:none}',
  '.sst-share-btn--custom svg path{fill:currentColor}',
  '.sst-share-btn--custom:hover{filter:brightness(.92)}',
  '.sst-share-btn[data-sst-adapter="reddit"]{width:32px;height:32px}',
  '.sst-share-btn[data-sst-adapter="reddit"] svg{width:20px;height:20px}',
].join('');

/**
 * Activation data per button. A WeakMap keeps no reference to removed buttons
 * and survives host re-renders that reuse the node.
 *
 * @type {WeakMap<Element, { adapter: object|null, post: Element|null, onActivate: Function }>}
 */
const entries = new WeakMap();

/**
 * Every button this feature currently owns, so restyling and removal are
 * O(mounted) instead of a document-wide walk. Detached entries are pruned on
 * the next sweep.
 *
 * @type {Set<Element>}
 */
const mountedButtons = new Set();

/**
 * Post -> its tracked button. The mount fast path is a map lookup and a
 * containment check instead of a `querySelectorAll('*')` scan of the post.
 *
 * @type {WeakMap<Element, Element>}
 */
const mountedByPost = new WeakMap();

/** Whether the document-level click delegate is active. */
let delegateInstalled = false;
/** The document the delegate was registered on (for a clean removal). */
let delegateDocument = null;
/** The installed capture-phase listener. */
let delegateHandler = null;

/** The current document, or null outside a DOM. */
function currentDocument() {
  try {
    return typeof document !== 'undefined' ? document : null;
  } catch {
    return null;
  }
}

/**
 * Whether this document has mounted at least one button. Never throws.
 *
 * @param {Document|null|undefined} doc
 * @returns {boolean}
 */
export function pageHasMountedButtons(doc) {
  try {
    return Boolean(
      doc && doc.documentElement
      && typeof doc.documentElement.hasAttribute === 'function'
      && doc.documentElement.hasAttribute(PAGE_MARK_ATTR),
    );
  } catch {
    return false;
  }
}

/**
 * Mark the document as one where this script mounted a button. Best-effort.
 *
 * @param {Document|null|undefined} doc
 */
function markPageMounted(doc) {
  try {
    if (doc && doc.documentElement && typeof doc.documentElement.setAttribute === 'function') {
      doc.documentElement.setAttribute(PAGE_MARK_ATTR, '1');
    }
  } catch {
    /* the marker only gates an optimisation */
  }
}

/**
 * Clear the page marker once no tracked button remains. Best-effort.
 *
 * @param {Document|null|undefined} doc
 */
function clearPageMounted(doc) {
  try {
    if (doc && doc.documentElement && typeof doc.documentElement.removeAttribute === 'function') {
      doc.documentElement.removeAttribute(PAGE_MARK_ATTR);
    }
  } catch {
    /* the marker only gates an optimisation */
  }
}

/**
 * The document a node belongs to, falling back to the global document.
 *
 * @param {Node|null|undefined} node
 * @returns {Document|null}
 */
function documentOf(node) {
  try {
    if (node && node.nodeType === 9) return node;
    return node?.ownerDocument ?? currentDocument();
  } catch {
    return currentDocument();
  }
}

/** Remove a post's mounted marker without throwing on a hostile node. */
function clearPostMarker(node) {
  try {
    if (node && typeof node.removeAttribute === 'function') node.removeAttribute(MARK_ATTR);
  } catch {
    /* a hostile element must not stop the sweep */
  }
}

/** The current button settings, or an empty object when unavailable. */
function buttonSettings() {
  try {
    const settings = getButtonSettings();
    return settings && typeof settings === 'object' ? settings : {};
  } catch {
    return {};
  }
}

/** Call a function, swallowing (and logging) adapter failures. */
function safely(code, message, fn, fallback) {
  try {
    return fn();
  } catch (error) {
    log.warn(code, message, error);
    return fallback;
  }
}

/**
 * Apply the current style to one button: the mono class, or the custom class
 * plus the user's colour and a readable foreground. The brand style is the
 * base rule, so its inline overrides are cleared.
 *
 * Inline colours are used on purpose: they also reach a button inside an open
 * shadow root, where the page stylesheet cannot, and they survive the host's
 * own `!important` rules on buttons.
 *
 * @param {HTMLButtonElement} button
 * @param {Record<string, unknown>} settings
 */
function applyButtonStyle(button, settings) {
  button.classList.remove(MONO_CLASS, CUSTOM_CLASS);
  if (settings.style === 'mono') {
    button.classList.add(MONO_CLASS);
    button.style.removeProperty('background-color');
    button.style.removeProperty('color');
    return;
  }
  if (settings.style === 'custom') {
    const color = normalizeHexColor(settings.customColor, BUTTON_CUSTOM_COLOR_DEFAULT);
    button.classList.add(CUSTOM_CLASS);
    button.style.backgroundColor = color;
    button.style.color = contrastForeground(color);
    return;
  }
  button.style.removeProperty('background-color');
  button.style.removeProperty('color');
}

/**
 * Paint an arbitrary element as a preview of the current button style. Only
 * the style classes and inline colours are touched, never the markup, so the
 * caller can build its own glyph.
 *
 * @param {HTMLElement} node
 * @param {Record<string, unknown>} settings
 */
export function paintButtonPreview(node, settings) {
  try {
    if (!node || !node.classList) return;
    applyButtonStyle(node, settings && typeof settings === 'object' ? settings : {});
  } catch {
    /* a preview is decorative; never let it break the settings page */
  }
}

/**
 * Create the button element for a post. Does not attach it to the DOM.
 *
 * @param {object|null} adapter
 * @param {Element|null} post
 * @param {(adapter: object|null, post: Element|null, button: Element) => void} onActivate
 * @returns {HTMLButtonElement}
 */
export function createShareButton(adapter, post, onActivate) {
  const settings = buttonSettings();
  const button = el('button', BUTTON_CLASS);
  button.setAttribute('type', 'button');
  button.setAttribute('aria-label', t('button.label'));
  if (settings.showTooltip !== false) button.setAttribute('title', t('button.tooltip'));
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  applyButtonStyle(button, settings);
  const adapterId = adapter && typeof adapter.id === 'string' ? adapter.id : '';
  if (adapterId) button.setAttribute('data-sst-adapter', adapterId);
  button.appendChild(telegramIcon());

  if (!delegateInstalled) {
    button.addEventListener('click', (event) => {
      const activate = typeof onActivate === 'function' ? onActivate : () => {};
      safely(Codes.BUTTON_MOUNT, 'button activation failed', () => activate(adapter, post, button));
      consume(event);
    });
  }

  return button;
}

/**
 * Drop detached buttons from the tracked set. Called once per sync so a host
 * that removes a post (a virtualized feed) does not accumulate dead nodes for
 * the lifetime of the tab.
 *
 * @returns {number} the number of pruned buttons
 */
export function pruneShareButtons() {
  let pruned = 0;
  for (const button of mountedButtons) {
    if (!isConnected(button)) {
      mountedButtons.delete(button);
      pruned += 1;
    }
  }
  return pruned;
}

/**
 * Re-apply the current button style to every mounted button, so a style or
 * colour change lands without a page reload and without remounting (which
 * would lose the host's position in the action bar). Walks the tracked set, so
 * no DOM scan is needed.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {number} the number of restyled buttons
 */
export function restyleShareButtons(root) {
  try {
    const settings = buttonSettings();
    let count = 0;
    for (const button of mountedButtons) {
      if (!isConnected(button)) {
        mountedButtons.delete(button);
        continue;
      }
      if (root && !containsNode(root, button)) continue;
      try {
        applyButtonStyle(button, settings);
        count += 1;
      } catch {
        /* one hostile node must not stop the rest */
      }
    }
    return count;
  } catch {
    return 0;
  }
}

/**
 * A button left in a post without a tracked entry: either the host cloned the
 * post (and our button) or an earlier script instance mounted it. The light
 * query is enough for every adapter but Reddit, whose action bar lives in an
 * open shadow root.
 *
 * @param {Element} post
 * @param {object|null|undefined} adapter
 * @returns {Element|null}
 */
function findStaleButton(post, adapter) {
  try {
    const light = post.querySelector(BUTTON_SELECTOR);
    if (light) return light;
  } catch {
    /* a hostile post: fall through to the adapter-aware lookup */
  }
  if (adapter && adapter.shadow === true) {
    return shadowQueryAll(post, BUTTON_SELECTOR)[0] ?? null;
  }
  return null;
}

/**
 * Mount a share button inside `post`.
 *
 * Order: append after `adapter.getMountPoint(post)`, else append into the
 * post's `footer` / `[data-sst-footer]`, else give up. Idempotent; a stale
 * marker (marked post whose button was removed by the host) is cleared and a
 * fresh button mounted. The tracked `mountedByPost` map makes the idempotence
 * check a lookup instead of a post scan.
 *
 * @param {object|null} adapter
 * @param {Element|null} post
 * @param {(adapter: object|null, post: Element|null, button: Element) => void} onActivate
 * @returns {boolean} whether the post now contains a mounted `.sst-share-btn`
 */
export function mountShareButton(adapter, post, onActivate) {
  if (!post || post.nodeType !== 1 || typeof post.querySelector !== 'function') return false;

  try {
    const existing = mountedByPost.get(post);
    if (existing) {
      if (isConnected(existing) && containsNode(post, existing)) {
        // Re-adopt a button that was pruned while the host had it detached
        // for a re-render and then put it back.
        mountedButtons.add(existing);
        if (!post.hasAttribute(MARK_ATTR)) post.setAttribute(MARK_ATTR, '1');
        markPageMounted(post.ownerDocument || currentDocument());
        return true;
      }
      // The host dropped our button or moved it elsewhere: start over.
      mountedByPost.delete(post);
      mountedButtons.delete(existing);
      entries.delete(existing);
      detach(existing);
    }

    if (post.hasAttribute(MARK_ATTR)) {
      const stale = findStaleButton(post, adapter);
      if (stale) {
        const staleEntry = entries.get(stale);
        if (staleEntry && staleEntry.post) mountedByPost.delete(staleEntry.post);
        mountedButtons.delete(stale);
        entries.delete(stale);
        detach(stale);
      }
      clearPostMarker(post);
    }

    const button = createShareButton(adapter, post, onActivate);
    if (!attachButton(adapter, post, button)) return false;
    ensureShadowStyles(button);

    post.setAttribute(MARK_ATTR, '1');
    mountedButtons.add(button);
    mountedByPost.set(post, button);
    markPageMounted(post.ownerDocument || currentDocument());
    entries.set(button, {
      adapter: adapter ?? null,
      post,
      onActivate: typeof onActivate === 'function' ? onActivate : () => {},
    });

    return true;
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'mounting the share button failed', error);
    return false;
  }
}

/**
 * Insert `button` at the adapter's preferred mount point, falling back to the
 * post footer.
 *
 * @param {object|null} adapter
 * @param {Element} post
 * @param {Element} button
 * @returns {boolean}
 */
function attachButton(adapter, post, button) {
  const mountPoint = safely(
    Codes.BUTTON_MOUNT,
    'resolving the mount point failed',
    () => (adapter && typeof adapter.getMountPoint === 'function'
      ? adapter.getMountPoint(post)
      : null),
    null,
  );

  if (mountPoint && mountPoint.nodeType === 1) {
    const parent = mountPoint.parentNode;
    if (parent && typeof parent.insertBefore === 'function') {
      parent.insertBefore(button, mountPoint.nextSibling);
      if (containsNode(post, button)) return true;
      detach(button);
    }
    if (typeof mountPoint.appendChild === 'function') {
      mountPoint.appendChild(button);
      if (containsNode(post, button)) return true;
      detach(button);
    }
  }

  const fallback = safely(
    Codes.BUTTON_MOUNT,
    'querying the post footer failed',
    () => post.querySelector('footer, [data-sst-footer]'),
    null,
  );
  if (fallback && typeof fallback.appendChild === 'function') {
    fallback.appendChild(button);
    if (containsNode(post, button)) return true;
    detach(button);
  }
  return false;
}

/**
 * Ensure a button mounted inside an open shadow root has its own stylesheet.
 * Idempotent; a light-DOM button is left alone.
 *
 * @param {Element} button
 */
function ensureShadowStyles(button) {
  try {
    const root = typeof button.getRootNode === 'function' ? button.getRootNode() : null;
    if (!root || !root.host) return;
    if (typeof root.querySelector === 'function' && root.querySelector('style[data-sst-button]')) {
      return;
    }
    const doc = button.ownerDocument || currentDocument();
    if (!doc || typeof doc.createElement !== 'function') return;
    const style = doc.createElement('style');
    style.setAttribute('data-sst-button', '');
    style.textContent = SHADOW_BUTTON_CSS;
    (root.head || root).appendChild(style);
  } catch {
    /* styling is best-effort */
  }
}

/** Whether `root` contains `node`, across open shadow boundaries (never throws). */
function containsNode(root, node) {
  try {
    if (typeof root.contains === 'function' && root.contains(node)) return true;

    // A node in an open shadow root is not a `contains` descendant of its
    // host; walk up through the host chain instead.
    let current = node;
    while (current) {
      if (current === root) return true;
      if (current.parentElement) {
        current = current.parentElement;
        continue;
      }
      const rootNode = typeof current.getRootNode === 'function' ? current.getRootNode() : null;
      current = rootNode && rootNode.host ? rootNode.host : null;
    }
    return false;
  } catch {
    return false;
  }
}

/** Remove a node without throwing on an already-detached one. */
function detach(node) {
  try {
    if (node && typeof node.remove === 'function') node.remove();
    else node?.parentNode?.removeChild(node);
  } catch {
    /* ignore */
  }
}

/**
 * Remove every share button under `root` (shadow-aware) and clear the marker
 * on the posts that carried them. The tracked set is the normal path; the DOM
 * walk only runs once for buttons left behind by another script instance.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {number} the number of removed buttons
 */
export function removeShareButtons(root) {
  const doc = documentOf(root);
  let removed = 0;
  const targets = [];

  for (const button of mountedButtons) {
    if (!isConnected(button)) {
      mountedButtons.delete(button);
      continue;
    }
    if (!root || containsNode(root, button)) targets.push(button);
  }

  for (const button of targets) {
    const entry = entries.get(button);
    entries.delete(button);
    mountedButtons.delete(button);
    if (entry && entry.post) {
      mountedByPost.delete(entry.post);
      clearPostMarker(entry.post);
    } else {
      clearPostMarker(shadowClosest(button, `[${MARK_ATTR}]`));
    }
    detach(button);
    removed += 1;
  }

  // A page marker with no tracked button means an earlier instance (or a hot
  // reload) mounted something this module does not know about. Sweep it once.
  if (removed === 0 && mountedButtons.size === 0 && pageHasMountedButtons(doc)) {
    const scope = root || doc;
    for (const button of shadowQueryAll(scope, MOUNTED_BUTTON_SELECTOR)) {
      clearPostMarker(shadowClosest(button, `[${MARK_ATTR}]`));
      detach(button);
      removed += 1;
    }
  }

  if (mountedButtons.size === 0) clearPageMounted(doc);
  return removed;
}

/**
 * Register the single capture-phase click delegate on `document`.
 * Idempotent.
 */
export function installClickDelegate() {
  if (delegateInstalled) return;
  const doc = currentDocument();
  if (!doc || typeof doc.addEventListener !== 'function') return;

  delegateInstalled = true;
  delegateDocument = doc;
  delegateHandler = (event) => handleDelegateClick(event);
  try {
    doc.addEventListener('click', delegateHandler, true);
  } catch (error) {
    log.warn(Codes.BUTTON_MOUNT, 'installing the click delegate failed', error);
    delegateInstalled = false;
    delegateDocument = null;
    delegateHandler = null;
  }
}

/** Remove the click delegate, if installed. */
export function uninstallClickDelegate() {
  const doc = delegateDocument;
  if (doc && delegateHandler) {
    try {
      doc.removeEventListener('click', delegateHandler, true);
    } catch {
      /* the document may already be gone */
    }
  }
  delegateInstalled = false;
  delegateDocument = null;
  delegateHandler = null;
}

/**
 * Handle one delegated click. Clicks that do not land on a button we mounted
 * are left completely untouched.
 *
 * @param {Event} event
 */
function handleDelegateClick(event) {
  const button = pressedButton(event);
  if (!button) return;

  const entry = entries.get(button);
  if (!entry) return;

  let { adapter, post, onActivate } = entry;

  // A re-render may have replaced the post while the host kept our button.
  if (!post || !isConnected(post)) {
    const resolved = safely(
      Codes.BUTTON_MOUNT,
      're-resolving the post failed',
      () => (adapter && typeof adapter.resolvePost === 'function'
        ? adapter.resolvePost(button)
        : null),
      null,
    );
    if (resolved) {
      post = resolved;
      entry.post = post;
    }
  }

  safely(Codes.BUTTON_MOUNT, 'button activation failed', () => onActivate(adapter, post, button));
  consume(event);
}

/**
 * The mounted `.sst-share-btn` on the event's dispatch path, if any.
 *
 * @param {Event} event
 * @returns {Element|null}
 */
function pressedButton(event) {
  for (const node of eventPath(event)) {
    if (!node || node.nodeType !== 1) continue;

    let button = null;
    try {
      button = typeof node.closest === 'function' ? node.closest(BUTTON_SELECTOR) : null;
    } catch {
      button = null;
    }
    // `closest` stops at a shadow boundary; walk across it as a fallback.
    if (!button) button = shadowClosest(node, BUTTON_SELECTOR);

    if (button && entries.has(button)) return button;
  }
  return null;
}

/**
 * The event's dispatch path, or its target when the path is empty (an event
 * dispatched on a detached node).
 *
 * @param {Event} event
 * @returns {Array<EventTarget>}
 */
function eventPath(event) {
  try {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : null;
    if (Array.isArray(path) && path.length) return path;
  } catch {
    /* fall through */
  }
  try {
    return event.target ? [event.target] : [];
  } catch {
    return [];
  }
}

/**
 * @param {Element|null|undefined} node
 * @returns {boolean}
 */
function isConnected(node) {
  try {
    return Boolean(node && node.isConnected);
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
