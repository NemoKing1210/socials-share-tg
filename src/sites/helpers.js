/**
 * Shadow-aware DOM helpers shared by site adapters.
 *
 * Every export is total: a null root, a detached node or an invalid selector
 * yields an empty result instead of throwing. Adapters run inside pages they
 * do not control, so a broken selector must never take the whole feature down.
 */
import { toAbsoluteUrl } from '../utils/url.js';

// `pageTheme` is re-exported so adapters keep importing it from the site
// helper module; the implementation lives in `utils/` because injected UI
// needs it too and `ui/` may not import `sites/`.
export { pageTheme } from '../utils/theme.js';

/** Guard against pathological or cyclic shadow trees. */
const MAX_SHADOW_DEPTH = 8;

/**
 * Push `element` once, preserving discovery order.
 *
 * @param {Element[]} list
 * @param {Set<Element>} seen
 * @param {Element} element
 */
function addUnique(list, seen, element) {
  if (!seen.has(element)) {
    seen.add(element);
    list.push(element);
  }
}

/**
 * @param {Element} element
 * @param {string} selector
 * @returns {boolean}
 */
function matches(element, selector) {
  try {
    return typeof element.matches === 'function' && element.matches(selector);
  } catch {
    return false;
  }
}

/**
 * Collect every element matching `selector` in `root`.
 *
 * With `options.deep` left on (the default) the walk also enters open shadow
 * roots, recursively up to {@link MAX_SHADOW_DEPTH} levels deep. That traversal
 * needs a `querySelectorAll('*')` per scope, so callers that know the site
 * renders in the light DOM should pass `{ deep: false }` (or use
 * {@link lightQueryAll}) and skip the cost. Reddit is the only adapter whose
 * posts live behind shadow boundaries.
 *
 * The root itself is included when it is an element matching the selector.
 * Matches are deduplicated and kept in discovery order (light DOM first, then
 * shadow trees).
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @param {string} selector
 * @param {{ deep?: boolean }} [options]
 * @returns {Element[]}
 */
export function shadowQueryAll(root, selector, options) {
  const results = [];
  if (!root || typeof selector !== 'string' || selector === '') return results;
  const deep = options?.deep !== false;

  const seen = new Set();
  const visitedRoots = new WeakSet();

  /**
   * @param {Document|Element|ShadowRoot} scope
   * @param {number} depth
   */
  function visit(scope, depth) {
    if (!scope || depth > MAX_SHADOW_DEPTH) return;
    if (typeof scope.querySelectorAll !== 'function') return;

    try {
      if (scope.nodeType === 1 && matches(scope, selector)) {
        addUnique(results, seen, scope);
      }

      for (const element of scope.querySelectorAll(selector)) {
        addUnique(results, seen, element);
      }

      if (!deep) return;

      const ownShadow = scope.nodeType === 1 ? scope.shadowRoot : null;
      if (ownShadow && !visitedRoots.has(ownShadow)) {
        visitedRoots.add(ownShadow);
        visit(ownShadow, depth + 1);
      }

      for (const element of scope.querySelectorAll('*')) {
        const shadow = element.shadowRoot;
        if (shadow && !visitedRoots.has(shadow)) {
          visitedRoots.add(shadow);
          visit(shadow, depth + 1);
        }
      }
    } catch {
      // Invalid selector or a hostile DOM: keep whatever was collected.
    }
  }

  visit(root, 0);
  return results;
}

/**
 * `shadowQueryAll` for a page whose content lives in the light DOM: the same
 * selectors without the per-query shadow-root walk.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @param {string} selector
 * @returns {Element[]}
 */
export function lightQueryAll(root, selector) {
  return shadowQueryAll(root, selector, { deep: false });
}

/**
 * Find an adapter's containers. The shadow walk only runs for adapters that
 * declare `shadow: true`; every other site renders in the light DOM, where the
 * document-wide `*` sweep would be wasted work on every sync.
 *
 * @param {object|null|undefined} adapter
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]}
 */
export function containerQueryAll(adapter, root) {
  const selector = adapter && adapter.containerSelector;
  if (typeof selector !== 'string' || selector === '') return [];
  return adapter.shadow === true
    ? shadowQueryAll(root, selector)
    : lightQueryAll(root, selector);
}

/**
 * Walk up from `node` looking for the first ancestor matching `selector`,
 * crossing open shadow-root boundaries through the host element.
 *
 * @param {Node|null|undefined} node
 * @param {string} selector
 * @returns {Element|null}
 */
export function shadowClosest(node, selector) {
  if (!node || typeof selector !== 'string' || selector === '') return null;

  let current = node;
  while (current) {
    try {
      if (current.nodeType === 1 && matches(current, selector)) return current;
      if (current.parentElement) {
        current = current.parentElement;
      } else if (current.host) {
        // A ShadowRoot: continue from the element that hosts it.
        current = current.host;
      } else {
        current = current.parentNode;
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * `node`'s text with whitespace collapsed and the ends trimmed.
 *
 * @param {Node|null|undefined} node
 * @returns {string}
 */
export function textOf(node) {
  if (!node || typeof node.textContent !== 'string') return '';
  return node.textContent.replace(/\s+/g, ' ').trim();
}

/**
 * @returns {string|undefined} the page's href when a DOM is installed
 */
function pageHref() {
  try {
    if (typeof location !== 'undefined' && location && typeof location.href === 'string') {
      return location.href;
    }
  } catch {
    /* location can be unavailable in a sandboxed context */
  }
  return undefined;
}

/**
 * Absolute http(s) sources of every `<img src>` under `root`, in order and
 * deduplicated.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {string[]}
 */
export function imageSources(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return [];

  let images;
  try {
    images = Array.from(root.querySelectorAll('img[src]'));
  } catch {
    return [];
  }

  const base = pageHref();
  const seen = new Set();
  const sources = [];
  for (const image of images) {
    const src = toAbsoluteUrl(image.getAttribute('src'), base);
    if (src && !seen.has(src)) {
      seen.add(src);
      sources.push(src);
    }
  }
  return sources;
}

/**
 * Collapse whitespace, trim, and cut `text` to at most `max` characters,
 * marking truncation with a single ellipsis character.
 *
 * @param {unknown} text
 * @param {number} max
 * @returns {string}
 */
export function trimText(text, max) {
  const collapsed = (text == null ? '' : String(text)).replace(/\s+/g, ' ').trim();
  if (Number.isFinite(max) && max > 0 && collapsed.length > max) {
    return `${collapsed.slice(0, max - 1).trimEnd()}…`;
  }
  return collapsed;
}
