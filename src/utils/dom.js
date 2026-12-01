/**
 * Small DOM helpers shared by all features.
 */
export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape text for safe interpolation into an HTML string. */
export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]);
}

/** Append a node and return it, for terse DOM building. */
export function append(parent, node) {
  parent.appendChild(node);
  return node;
}

/** Debounce helper. */
export function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Iterate a DOM collection (NodeList, HTMLCollection, `addedNodes`) or any
 * array-like by index. DOM collections are not iterable in every engine a
 * userscript runs in, so `for...of` over them can throw "… is not
 * iterable" — iterate DOM collections with `eachNode`, never `for...of`.
 */
export function eachNode(collection, callback) {
  if (!collection) return;
  for (let index = 0; index < collection.length; index += 1) callback(collection[index], index);
}

/**
 * Copy a DOM collection (NodeList, HTMLCollection, `childNodes`) or any
 * array-like into a plain array. Also needed where collections are not
 * iterable, so `[...collection]` would throw.
 */
export function toArray(collection) {
  const items = [];
  if (!collection) return items;
  for (let index = 0; index < collection.length; index += 1) items.push(collection[index]);
  return items;
}

/**
 * Every element we inject carries an `sst-` class (or an `sst-` id on a
 * wrapping root), so a prefix match is enough to tell our UI from page
 * content without maintaining a list of individual component classes.
 */
const OWN_UI_SELECTOR = '[class*="sst-"], [id^="sst-"]';

function isElement(value) {
  try {
    return !!value && value.nodeType === 1 && typeof value.closest === 'function';
  } catch {
    return false;
  }
}

function matchesOwnUi(element) {
  try {
    return !!element && typeof element.closest === 'function'
      && !!element.closest(OWN_UI_SELECTOR);
  } catch {
    return false;
  }
}

/**
 * Walk up through nested shadow roots, because `closest` stops at the
 * shadow boundary: an injected node lives in a shadow tree whose host is
 * our overlay element.
 */
function matchesOwnShadowHost(element) {
  try {
    let root = typeof element.getRootNode === 'function' ? element.getRootNode() : null;
    let hops = 0;
    while (root && root.host && hops < 20) {
      if (matchesOwnUi(root.host)) return true;
      root = typeof root.host.getRootNode === 'function' ? root.host.getRootNode() : null;
      hops += 1;
    }
  } catch {
    /* a detached tree has no reachable root */
  }
  return false;
}

/** Whether a DOM node belongs to our own injected UI. */
function isOwnNode(node) {
  if (!isElement(node)) return false;
  try {
    if (!node.isConnected) return false;
  } catch {
    return false;
  }
  if (matchesOwnUi(node)) return true;
  return matchesOwnShadowHost(node);
}

function isEvent(value) {
  try {
    return !!value && typeof value === 'object' && typeof value.composedPath === 'function';
  } catch {
    return false;
  }
}

/**
 * The event's dispatch path, or its target when the path is empty.
 *
 * An undispatched event has an empty path; a dispatched event's path is
 * also cleared once dispatch finishes, and its `target` is retargeted to
 * the outermost host — hence the shadow fallback below.
 */
function eventPath(event) {
  try {
    const path = event.composedPath();
    if (Array.isArray(path) && path.length) return path;
  } catch {
    /* fall through to the target */
  }
  try {
    return event.target ? [event.target] : [];
  } catch {
    return [];
  }
}

/**
 * After dispatch a composed event's `target` is retargeted to the shadow
 * host, so a node inside our shadow-rooted UI reports its plain container.
 * If that container wraps our UI, the event belongs to us.
 */
function targetWrapsOwnUi(event) {
  try {
    const target = event.target;
    if (!target || target.nodeType !== 1 || !target.isConnected || !target.shadowRoot) return false;
    return !!target.shadowRoot.querySelector(OWN_UI_SELECTOR);
  } catch {
    return false;
  }
}

/**
 * Whether a node or event originates from our own injected UI.
 *
 * Accepts a `Node` (walks `closest` and shadow hosts) or an `Event` (walks
 * `composedPath`, falling back to `target`). Never throws: a text node,
 * `null`, a detached element and any cross-realm oddity all return false.
 */
export function isOwnUi(input) {
  try {
    if (!input || typeof input !== 'object') return false;
    if (isEvent(input)) {
      for (const entry of eventPath(input)) {
        if (isOwnNode(entry)) return true;
      }
      return targetWrapsOwnUi(input);
    }
    return isOwnNode(input);
  } catch {
    return false;
  }
}
