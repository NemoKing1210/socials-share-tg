/**
 * Prepare a post for rasterising: force lazy images to load, hide site chrome
 * that must not appear in the screenshot, optionally append a source caption,
 * and flag the document as busy so our own UI is hidden while capturing.
 *
 * `beginCapture` returns an idempotent `restore()` that undoes every change.
 * The caller owns the `finally` that invokes it.
 */
import { el, eachNode } from '../../utils/dom.js';
import { shadowQueryAll } from '../../sites/helpers.js';
import { t } from '../../i18n/index.js';

const BUSY_CLASS = 'sst-busy';
const HIDE_CLASS = 'sst-capture-hide';
const CAPTION_CLASS = 'sst-capture-caption';

/** Budget for waiting on `document.fonts.ready`. */
const FONT_WAIT_MS = 500;

/** Encode a callback for `setTimeout` as a promise with a cancel handle. */
function delay(ms) {
  let timer = null;
  const promise = new Promise((resolve) => {
    timer = setTimeout(resolve, Math.max(0, ms));
  });
  return {
    promise,
    cancel() {
      if (timer !== null) clearTimeout(timer);
    },
  };
}

/**
 * Toggle the document-level capture flag. Never throws: the flag is cosmetic,
 * so a page without `documentElement` must not break the capture.
 *
 * @param {boolean} on
 */
export function setCaptureBusy(on) {
  try {
    if (typeof document === 'undefined' || !document || !document.documentElement) return;
    document.documentElement.classList.toggle(BUSY_CLASS, Boolean(on));
  } catch {
    /* the flag is best-effort */
  }
}

/**
 * Wait until an image has finished loading, or until `stop()` is called.
 *
 * @param {HTMLImageElement} image
 * @returns {{ promise: Promise<void>, stop: () => void }}
 */
function waitForImage(image) {
  if (image.complete) return { promise: Promise.resolve(), stop() {} };

  let cleanup = () => {};
  const promise = new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    cleanup = () => {
      try {
        image.removeEventListener('load', finish);
        image.removeEventListener('error', finish);
      } catch {
        /* a detached image is already as settled as it will get */
      }
    };
    try {
      image.addEventListener('load', finish);
      image.addEventListener('error', finish);
    } catch {
      cleanup();
      resolve();
    }
  });

  return { promise, stop: () => cleanup() };
}

/**
 * `document.fonts.ready`, or `null` when the API is unavailable.
 *
 * @returns {Promise<unknown>|null}
 */
function fontsReady() {
  try {
    const fonts = typeof document !== 'undefined' && document ? document.fonts : null;
    if (!fonts || !fonts.ready || typeof fonts.ready.then !== 'function') return null;
    return Promise.resolve(fonts.ready);
  } catch {
    return null;
  }
}

/**
 * Force lazy images and hide selected nodes inside `post`, then wait for the
 * images (bounded by `waitForImagesMs`) and fonts (bounded by the same budget
 * plus 100 ms). Resolves to an idempotent restore function.
 *
 * @param {Element} post
 * @param {object} [options]
 * @param {number} [options.waitForImagesMs=3000]
 * @param {string[]} [options.hideSelectors=[]]
 * @param {{ site: string, url: string }|null} [options.caption=null]
 * @returns {Promise<() => void>}
 */
export async function beginCapture(post, {
  waitForImagesMs = 3000,
  hideSelectors = [],
  caption = null,
} = {}) {
  const images = [];
  const hidden = [];
  let captionNode = null;
  let restored = false;

  function restore() {
    if (restored) return;
    restored = true;

    for (const record of images) {
      try {
        if (record.loading === null) record.node.removeAttribute('loading');
        else record.node.setAttribute('loading', record.loading);

        if (record.src === null) record.node.removeAttribute('src');
        else record.node.setAttribute('src', record.src);
      } catch {
        /* restore what we can; one bad node must not block the rest */
      }
    }

    for (const node of hidden) {
      try {
        node.classList.remove(HIDE_CLASS);
      } catch {
        /* ignore */
      }
    }

    if (captionNode) {
      try {
        captionNode.remove();
      } catch {
        /* ignore */
      }
    }

    setCaptureBusy(false);
  }

  try {
    for (const image of shadowQueryAll(post, 'img')) {
      const record = {
        node: image,
        src: image.getAttribute('src'),
        loading: image.getAttribute('loading'),
      };
      images.push(record);
      image.setAttribute('loading', 'eager');

      const dataSource = image.getAttribute('data-src');
      const lazySource = image.getAttribute('data-lazy-src');
      if (dataSource !== null) image.setAttribute('src', dataSource);
      else if (lazySource !== null) image.setAttribute('src', lazySource);
    }

    const seenHidden = new Set();
    for (const selector of hideSelectors) {
      if (typeof selector !== 'string' || selector === '') continue;
      for (const node of shadowQueryAll(post, selector)) {
        if (seenHidden.has(node)) continue;
        seenHidden.add(node);
        hidden.push(node);
        node.classList.add(HIDE_CLASS);
      }
    }

    if (caption && typeof caption === 'object' && 'site' in caption && 'url' in caption) {
      captionNode = el('div', CAPTION_CLASS);
      captionNode.textContent = t('screenshot.captionText', {
        site: caption.site,
        url: caption.url,
      });
      post.appendChild(captionNode);
    }

    setCaptureBusy(true);

    const deadline = Date.now() + waitForImagesMs + 100;
    const waiters = images.map((record) => waitForImage(record.node));
    const timeout = delay(waitForImagesMs);
    try {
      await Promise.race([
        Promise.all(waiters.map((waiter) => waiter.promise)),
        timeout.promise,
      ]);
    } finally {
      timeout.cancel();
      for (const waiter of waiters) waiter.stop();
    }

    const ready = fontsReady();
    const remaining = deadline - Date.now();
    if (ready && remaining > 0) {
      const fontDelay = delay(Math.min(FONT_WAIT_MS, remaining));
      try {
        await Promise.race([ready, fontDelay.promise]);
      } catch {
        /* fonts are best-effort */
      } finally {
        fontDelay.cancel();
      }
    }
  } catch (error) {
    restore();
    throw error;
  }

  return restore;
}
