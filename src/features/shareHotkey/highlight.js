/**
 * Active-post highlight.
 *
 * The keyboard shortcut dims the page around the post it is about to act on:
 * a fixed scrim with a padded cut-out keeps that post the only bright thing on
 * screen, so there is no doubt which post the menu belongs to. The scrim is
 * removed when the menu closes or another post becomes active, and the post's
 * own markup is never touched.
 */

/** Class of the full-page scrim that dims everything around the post. */
export const DIM_CLASS = 'sst-post-dim';

/** Space kept between the post's box and the scrim's cut-out, in CSS pixels. */
const DIM_PAD = 8;

/** @type {Element|null} */
let highlighted = null;
/** @type {Element|null} */
let dimLayer = null;

/**
 * The post currently isolated by the scrim, or `null`.
 *
 * @returns {Element|null}
 */
export function getHighlightedPost() {
  return highlighted;
}

/**
 * Make `post` the highlighted post and move the scrim's cut-out onto it.
 * Returns the post, or `null` for a node that is not an element.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
export function highlightPost(post) {
  if (!post || post.nodeType !== 1) {
    clearActivePostHighlight();
    return null;
  }
  highlighted = post;
  showDim(post);
  return post;
}

/** Remove the highlight and the scrim, if any. Safe to call when idle. */
export function clearActivePostHighlight() {
  highlighted = null;
  removeDim();
}

/**
 * Show (or move) the scrim: a fixed full-page layer whose clip-path leaves a
 * padded hole over the post. A post without a measurable box gets no scrim —
 * there is nothing to cut out.
 *
 * @param {Element} post
 */
function showDim(post) {
  try {
    const box = readBox(post);
    if (!box) {
      removeDim();
      return;
    }
    const doc = post.ownerDocument
      ?? (typeof document !== 'undefined' ? document : null);
    if (!doc || !doc.body) return;

    let layer = dimLayer;
    if (!layer) {
      layer = doc.createElement('div');
      layer.className = DIM_CLASS;
      layer.setAttribute('aria-hidden', 'true');
      dimLayer = layer;
    }
    layer.style.clipPath = clipPathAround(box);
    if (layer.parentNode !== doc.body) doc.body.appendChild(layer);
  } catch {
    /* the scrim is decoration: the menu still opens */
  }
}

/** Remove the scrim, if any. Safe to call when nothing is highlighted. */
function removeDim() {
  const layer = dimLayer;
  dimLayer = null;
  if (!layer) return;
  try {
    layer.remove();
  } catch {
    try {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
    } catch {
      /* already detached */
    }
  }
}

/**
 * A full-viewport polygon with a rectangular hole: the outer four corners,
 * then the hole, with `evenodd` so the hole is cut out.
 *
 * @param {{ left: number, top: number, right: number, bottom: number }} box
 * @returns {string}
 */
function clipPathAround(box) {
  const left = Math.round(box.left - DIM_PAD);
  const top = Math.round(box.top - DIM_PAD);
  const right = Math.round(box.right + DIM_PAD);
  const bottom = Math.round(box.bottom + DIM_PAD);
  return 'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, '
    + `${left}px ${top}px, ${left}px ${bottom}px, `
    + `${right}px ${bottom}px, ${right}px ${top}px, ${left}px ${top}px)`;
}

/**
 * Read a post's viewport box, or `null` when it has no measurable area.
 * Tolerates a detached or hostile node.
 *
 * @param {unknown} post
 * @returns {{ left: number, top: number, right: number, bottom: number }|null}
 */
function readBox(post) {
  try {
    if (!post || typeof post.getBoundingClientRect !== 'function') return null;
    const rect = post.getBoundingClientRect();
    if (!rect || typeof rect !== 'object') return null;

    const left = Number.isFinite(rect.left) ? rect.left : null;
    const top = Number.isFinite(rect.top) ? rect.top : null;
    const width = Number.isFinite(rect.width) ? rect.width : null;
    const height = Number.isFinite(rect.height) ? rect.height : null;
    const right = Number.isFinite(rect.right)
      ? rect.right
      : (left !== null && width !== null ? left + width : null);
    const bottom = Number.isFinite(rect.bottom)
      ? rect.bottom
      : (top !== null && height !== null ? top + height : null);
    if (left === null || top === null || right === null || bottom === null) return null;
    if (right - left <= 0 || bottom - top <= 0) return null;

    return { left, top, right, bottom };
  } catch {
    return null;
  }
}
