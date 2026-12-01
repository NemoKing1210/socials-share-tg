/**
 * Rasterise a post into a PNG blob.
 *
 * `modern-screenshot` clones the node, inlines remote images through the image
 * proxy and renders it to a data URL. This module owns the policy around that
 * call: scale clamping against `SCREENSHOT_MAX_WIDTH`, the capture filter
 * (skip our own UI, adapter chrome selectors, video/iframe/canvas), shadow
 * stylesheet injection and the `screenshot.maxHeight` downscale.
 *
 * The third argument is the test seam: `toPng` defaults to the real library
 * export, and `fetchImage` to the proxy.
 */
import { domToPng } from 'modern-screenshot';
import { CAPTURE_TIMEOUT_MS, SCREENSHOT_MAX_WIDTH } from '../../core/constants.js';
import { Codes, createLogger } from '../../core/logger/index.js';
import {
  canvasToBlob,
  dataUrlToBlob,
  fitCanvas,
  loadImage,
} from '../../utils/image.js';
import { fetchImageDataUrl } from './proxy.js';
import { collectShadowStyles } from './shadowStyles.js';

const log = createLogger('screenshot/capture');

const DEFAULT_SCALE = 2;
const DEFAULT_MAX_HEIGHT = 4000;
const DEFAULT_BACKGROUND = '#fff';
const MIN_SCALE = 0.5;
const MAX_SCALE = 3;
const SHADOW_STYLE_ATTRIBUTE = 'data-sst-shadow';

/** @param {number} value @param {number} min @param {number} max */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** @param {unknown} value @param {number} fallback */
function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Flip a promise's outcome into a `capture-timeout` rejection after `ms`,
 * always clearing the timer afterwards.
 *
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @returns {Promise<T>}
 */
function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('capture-timeout')), Math.max(0, ms));
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== null) clearTimeout(timer);
  });
}

/**
 * Whether the node belongs to our own UI (`.sst-*` class on itself or an
 * ancestor). Every DOM access is guarded: a hostile page must not make the
 * capture filter throw.
 *
 * @param {Element} node
 * @returns {boolean}
 */
function isOurUi(node) {
  try {
    if (typeof node.closest === 'function' && node.closest('.sst-')) return true;
  } catch {
    /* fall through to the class walk */
  }

  let current = node;
  while (current && current.nodeType === 1) {
    try {
      const classes = current.classList;
      if (classes) {
        for (let index = 0; index < classes.length; index += 1) {
          if (String(classes[index]).startsWith('sst-')) return true;
        }
      }
    } catch {
      /* skip an unreadable class list */
    }
    try {
      current = current.parentElement;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Whether the node matches one of the adapter's hide selectors.
 *
 * @param {Element} node
 * @param {string[]} selectors
 * @returns {boolean}
 */
function matchesHideSelector(node, selectors) {
  for (const selector of selectors) {
    if (typeof selector !== 'string' || selector === '') continue;
    try {
      if (typeof node.matches === 'function' && node.matches(selector)) return true;
    } catch {
      /* an invalid selector never hides anything */
    }
  }
  return false;
}

/**
 * Build the `filter` callback passed to `domToPng`. Returning `false` skips
 * the node (and its subtree).
 *
 * @param {string[]} hideSelectors
 * @param {Function|undefined} extraFilter
 * @returns {(node: Node) => boolean}
 */
function createFilter(hideSelectors, extraFilter) {
  return function filter(node) {
    try {
      if (!node || node.nodeType !== 1) return true;
      if (isOurUi(node)) return false;
      if (matchesHideSelector(node, hideSelectors)) return false;

      const tag = typeof node.tagName === 'string' ? node.tagName.toUpperCase() : '';
      if (tag === 'VIDEO' || tag === 'IFRAME' || tag === 'CANVAS') return false;

      if (typeof extraFilter === 'function' && extraFilter(node) === false) return false;
      return true;
    } catch {
      return true;
    }
  };
}

/**
 * Collect shadow CSS, never letting a broken tree fail the capture.
 *
 * @param {Element} post
 * @returns {string}
 */
function safeShadowStyles(post) {
  try {
    return collectShadowStyles(post) || '';
  } catch {
    return '';
  }
}

/**
 * Capture a post as a PNG.
 *
 * @param {Element} post
 * @param {object} [options]
 * @param {number} [options.scale=2] requested pixel ratio, clamped to [0.5, 3]
 * @param {number} [options.maxWidth=SCREENSHOT_MAX_WIDTH]
 * @param {number} [options.maxHeight=4000]
 * @param {string} [options.background='#fff']
 * @param {string[]} [options.hideSelectors]
 * @param {string} [options.shadowCss] overrides the collected shadow CSS
 * @param {Function} [options.filter] extra predicate, ANDed with the rules
 * @param {{ toPng?: Function, fetchImage?: Function }} [deps]
 * @returns {Promise<{ blob: Blob, width: number, height: number, scale: number }>}
 */
export async function capturePost(post, options = {}, deps = {}) {
  const toPng = deps && typeof deps.toPng === 'function' ? deps.toPng : domToPng;
  const fetchImage = deps && typeof deps.fetchImage === 'function'
    ? deps.fetchImage
    : fetchImageDataUrl;
  const opts = options && typeof options === 'object' ? options : {};

  try {
    if (!post || typeof post !== 'object') throw new Error('no-post');

    const requested = clamp(finiteOr(opts.scale, DEFAULT_SCALE), MIN_SCALE, MAX_SCALE);
    const maxWidth = Number.isFinite(opts.maxWidth) && opts.maxWidth > 0
      ? opts.maxWidth
      : SCREENSHOT_MAX_WIDTH;
    const maxHeight = Number.isFinite(opts.maxHeight) && opts.maxHeight > 0
      ? opts.maxHeight
      : DEFAULT_MAX_HEIGHT;
    const background = typeof opts.background === 'string'
      ? opts.background
      : DEFAULT_BACKGROUND;

    const width = Number(post.offsetWidth) > 0 ? Number(post.offsetWidth) : 0;
    const widthScale = width > 0 ? Math.floor((maxWidth / width) * 100) / 100 : 1;
    const scale = Math.max(MIN_SCALE, width > 0 ? Math.min(requested, widthScale) : 1);

    const hideSelectors = Array.isArray(opts.hideSelectors) ? opts.hideSelectors : [];
    const filter = createFilter(hideSelectors, opts.filter);
    const shadowCss = typeof opts.shadowCss === 'string'
      ? opts.shadowCss
      : safeShadowStyles(post);

    let styleNode = null;
    if (shadowCss) {
      try {
        const documentRef = post.ownerDocument
          || (typeof document !== 'undefined' ? document : null);
        if (documentRef && typeof post.appendChild === 'function') {
          styleNode = documentRef.createElement('style');
          styleNode.setAttribute(SHADOW_STYLE_ATTRIBUTE, '');
          styleNode.textContent = shadowCss;
          post.appendChild(styleNode);
        }
      } catch {
        styleNode = null;
      }
    }

    let dataUrl;
    try {
      dataUrl = await withTimeout(
        Promise.resolve(toPng(post, {
          scale,
          backgroundColor: background,
          filter,
          fetchFn: (url) => Promise.resolve()
            .then(() => fetchImage(url))
            .then((value) => (typeof value === 'string' ? value : false))
            .catch(() => ''),
        })),
        CAPTURE_TIMEOUT_MS,
      );
    } finally {
      if (styleNode) {
        try {
          styleNode.remove();
        } catch {
          /* a detached style node is already gone */
        }
      }
    }

    if (typeof dataUrl !== 'string' || dataUrl === '') throw new Error('empty-render');

    const image = await loadImage(dataUrl);
    const naturalWidth = Number(image.naturalWidth) > 0
      ? Number(image.naturalWidth)
      : Number(image.width) > 0 ? Number(image.width) : width;
    const naturalHeight = Number(image.naturalHeight) > 0
      ? Number(image.naturalHeight)
      : Number(image.height) > 0 ? Number(image.height) : 0;

    let blob;
    let outputWidth = naturalWidth;
    let outputHeight = naturalHeight;

    if (maxHeight > 0 && naturalHeight > maxHeight) {
      const canvas = fitCanvas(image, { maxWidth: SCREENSHOT_MAX_WIDTH, maxHeight });
      blob = await canvasToBlob(canvas, 'image/png');
      outputWidth = Number(canvas.width) > 0 ? Number(canvas.width) : outputWidth;
      outputHeight = Number(canvas.height) > 0 ? Number(canvas.height) : outputHeight;
    } else {
      blob = dataUrlToBlob(dataUrl);
    }

    return { blob, width: outputWidth, height: outputHeight, scale };
  } catch (error) {
    log.error(Codes.CAPTURE_RENDER, 'Rasterising the post failed', {
      message: error && typeof error.message === 'string' ? error.message : String(error),
    });
    throw Object.assign(new Error('capture-failed'), {
      code: 'capture-failed',
      cause: error,
    });
  }
}
