/**
 * Active-post detection for the keyboard-shortcut path.
 *
 * A feed can hold dozens of posts, so the hotkey acts on the one the user is
 * actually looking at: the post whose visible box covers the middle of the
 * viewport, or the nearest one when no single post covers it. The scan runs
 * only when the user presses the shortcut, never on an idle timer.
 */
import { containerQueryAll } from '../../sites/helpers.js';
import { toArray } from '../../utils/dom.js';

/** The current document, or null outside a DOM. */
function currentDocument() {
  try {
    return typeof document !== 'undefined' ? document : null;
  } catch {
    return null;
  }
}

/** The current viewport, or `{ width: 0, height: 0 }` when unavailable. */
function currentViewport() {
  try {
    return {
      width: typeof window !== 'undefined' ? window.innerWidth : 0,
      height: typeof window !== 'undefined' ? window.innerHeight : 0,
    };
  } catch {
    return { width: 0, height: 0 };
  }
}

/** A finite number, else `null`. */
function finiteOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

/**
 * Read a post's box, tolerating a hostile or detached node.
 *
 * @param {unknown} post
 * @returns {{ top: number, right: number, bottom: number, left: number, width: number, height: number }|null}
 */
function readBox(post) {
  try {
    if (!post || typeof post.getBoundingClientRect !== 'function') return null;
    const rect = post.getBoundingClientRect();
    if (!rect || typeof rect !== 'object') return null;

    const width = finiteOrNull(rect.width);
    const height = finiteOrNull(rect.height);
    const left = finiteOrNull(rect.left);
    const top = finiteOrNull(rect.top);
    const right = finiteOrNull(rect.right);
    const bottom = finiteOrNull(rect.bottom);

    // jsdom and a few hosts omit some of the derived edges; derive them.
    const resolvedLeft = left ?? (right !== null && width !== null ? right - width : null);
    const resolvedTop = top ?? (bottom !== null && height !== null ? bottom - height : null);
    const resolvedRight = right ?? (resolvedLeft !== null && width !== null
      ? resolvedLeft + width
      : null);
    const resolvedBottom = bottom ?? (resolvedTop !== null && height !== null
      ? resolvedTop + height
      : null);
    if (resolvedLeft === null || resolvedTop === null
      || resolvedRight === null || resolvedBottom === null) return null;

    const resolvedWidth = resolvedRight - resolvedLeft;
    const resolvedHeight = resolvedBottom - resolvedTop;
    if (resolvedWidth <= 0 || resolvedHeight <= 0) return null;

    return {
      top: resolvedTop,
      right: resolvedRight,
      bottom: resolvedBottom,
      left: resolvedLeft,
      width: resolvedWidth,
      height: resolvedHeight,
    };
  } catch {
    return null;
  }
}

/**
 * Pick the post nearest the center of the viewport from a list.
 *
 * A post whose box contains the viewport center always wins over a post that
 * merely has a closer center: a very tall post can have its own center far
 * off-screen while still being the one the user is reading. Among posts that
 * contain the center, the closest center wins.
 *
 * @param {Iterable<Element>|ArrayLike<Element>|null|undefined} posts
 * @param {{ width: number, height: number }} [viewport]
 * @returns {Element|null}
 */
export function pickActivePost(posts, viewport = currentViewport()) {
  const width = finiteOrNull(viewport && viewport.width);
  const height = finiteOrNull(viewport && viewport.height);
  if (!width || !height || width <= 0 || height <= 0) return null;

  const centerX = width / 2;
  const centerY = height / 2;
  const penalty = width + height;
  let best = null;
  let bestScore = Infinity;

  for (const post of toArray(posts)) {
    if (!post || post.nodeType !== 1 || post.isConnected === false) continue;
    const box = readBox(post);
    if (!box) continue;
    // Fully outside the viewport: a virtualized feed may keep a few.
    if (box.bottom <= 0 || box.top >= height || box.right <= 0 || box.left >= width) continue;

    const postCenterX = (box.left + box.right) / 2;
    const postCenterY = (box.top + box.bottom) / 2;
    const distance = Math.hypot(postCenterX - centerX, postCenterY - centerY);
    const coversCenter = box.top <= centerY
      && box.bottom >= centerY
      && box.left <= centerX
      && box.right >= centerX;
    const score = coversCenter ? distance : distance + penalty;
    if (score < bestScore) {
      bestScore = score;
      best = post;
    }
  }
  return best;
}

/**
 * Gather every post the adapter sees in the document, once each.
 *
 * The list is unfiltered: a virtualized feed keeps off-screen posts in the
 * DOM, and their presence still means the page is a feed rather than a single
 * post page. Detached nodes are dropped. Total: a broken adapter yields [].
 *
 * @param {object|null|undefined} adapter
 * @param {Document|Element|ShadowRoot|null|undefined} [doc]
 * @returns {Element[]}
 */
export function collectPosts(adapter, doc = currentDocument()) {
  try {
    const root = doc ?? currentDocument();
    if (!root || !adapter || typeof adapter.findPosts !== 'function') return [];

    const posts = [];
    const seen = new Set();
    for (const container of containerQueryAll(adapter, root)) {
      let found;
      try {
        found = adapter.findPosts(container);
      } catch {
        found = [];
      }
      for (const post of toArray(found)) {
        if (!post || post.nodeType !== 1 || post.isConnected === false) continue;
        if (seen.has(post)) continue;
        seen.add(post);
        posts.push(post);
      }
    }
    return posts;
  } catch {
    return [];
  }
}

/**
 * Find the active post on the page through the adapter's own containers.
 *
 * @param {object|null|undefined} adapter
 * @param {Document|Element|ShadowRoot|null|undefined} [doc]
 * @param {{ width: number, height: number }} [viewport]
 * @returns {Element|null}
 */
export function findActivePost(adapter, doc = currentDocument(), viewport = currentViewport()) {
  return pickActivePost(collectPosts(adapter, doc), viewport);
}
