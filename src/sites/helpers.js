/**
 * Shadow-aware DOM helpers shared by site adapters.
 *
 * Every export is total: a null root, a detached node or an invalid selector
 * yields an empty result instead of throwing. Adapters run inside pages they
 * do not control, so a broken selector must never take the whole feature down.
 */
import { toAbsoluteUrl } from '../utils/url.js';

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
 * Collect every element matching `selector` in `root`, including elements
 * inside open shadow roots (recursively, at most {@link MAX_SHADOW_DEPTH}
 * levels deep).
 *
 * The root itself is included when it is an element matching the selector.
 * Matches are deduplicated and kept in discovery order (light DOM first, then
 * shadow trees).
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @param {string} selector
 * @returns {Element[]}
 */
export function shadowQueryAll(root, selector) {
  const results = [];
  if (!root || typeof selector !== 'string' || selector === '') return results;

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
 * Parse an `rgb()`/`rgba()` computed colour into its channels.
 *
 * @param {unknown} value
 * @returns {{ r: number, g: number, b: number, alpha: number }|null}
 */
function parseRgb(value) {
  if (typeof value !== 'string' || !/^rgba?\(/i.test(value.trim())) return null;
  const numbers = value.match(/-?\d*\.?\d+/g);
  if (!numbers || numbers.length < 3) return null;
  return {
    r: Number(numbers[0]),
    g: Number(numbers[1]),
    b: Number(numbers[2]),
    alpha: numbers.length > 3 ? Number(numbers[3]) : 1,
  };
}

/**
 * Resolve the page theme.
 *
 * A `meta[name="color-scheme"]` declaration wins; otherwise the body's
 * computed background luminance decides (below 128 is dark). Transparent
 * backgrounds and a missing DOM or `getComputedStyle` count as light.
 *
 * @returns {'light'|'dark'}
 */
export function pageTheme() {
  try {
    const doc = globalThis.document;
    if (!doc) return 'light';

    const meta = doc.querySelector?.('meta[name="color-scheme"]');
    const declared = meta?.getAttribute?.('content') ?? meta?.content;
    if (typeof declared === 'string') {
      const schemes = declared.toLowerCase();
      if (schemes.includes('dark')) return 'dark';
      if (schemes.includes('light')) return 'light';
    }

    const body = doc.body;
    if (!body) return 'light';

    const compute =
      typeof globalThis.getComputedStyle === 'function'
        ? globalThis.getComputedStyle
        : null;
    if (!compute) return 'light';

    const color = parseRgb(compute(body)?.backgroundColor);
    if (!color || color.alpha === 0) return 'light';

    const luminance = color.r * 0.299 + color.g * 0.587 + color.b * 0.114;
    return luminance < 128 ? 'dark' : 'light';
  } catch {
    return 'light';
  }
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
