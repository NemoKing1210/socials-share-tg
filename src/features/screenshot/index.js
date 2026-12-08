/**
 * Screenshot and image copy orchestration.
 *
 * The clipboard is written with the *pending* capture promise, so
 * `ClipboardItem` is created synchronously inside the click gesture while the
 * capture finishes in the background. Every branch restores the page and
 * clears `html.sst-busy`; the Telegram action is only ever a toast button, so
 * nothing navigates on its own.
 *
 * `screenshotDeps` is a mutable seam: production code reads every collaborator
 * through it, so tests can substitute them without module mocking.
 */
import { DEFAULT_SETTINGS, SCREENSHOT_MAX_WIDTH } from '../../core/constants.js';
import {
  getScreenshotSettings,
  getShareSettings,
} from '../../core/settings.js';
import { t } from '../../i18n/index.js';
import { openPreviewModal } from '../../ui/previewModal.js';
import { closeShareMenu } from '../../ui/shareMenu.js';
import { showToast } from '../../ui/toast.js';
import { writePng, writeText } from '../../utils/clipboard.js';
import {
  canvasToBlob,
  fitCanvas,
  loadImage,
} from '../../utils/image.js';
import {
  copyLink,
  copyText,
  registerScreenshotActions,
} from '../share/actions.js';
import { buildSharePayload } from '../share/payload.js';
import { openShare } from '../share/telegram.js';
import { capturePost } from './capture.js';
import { beginCapture, setCaptureBusy } from './prepare.js';
import { fetchImageDataUrl } from './proxy.js';

/**
 * Collaborators used by the orchestration. Pre-filled with the real modules;
 * tests overwrite properties and restore them afterwards.
 */
export const screenshotDeps = {
  capture: capturePost,
  writePng,
  writeText,
  openPreviewModal,
  showToast,
  openShare,
  closeMenu: closeShareMenu,
  fetchImage: fetchImageDataUrl,
  loadImage,
  fitCanvas,
  canvasToBlob,
  proxy: fetchImageDataUrl,
  beginCapture,
  setCaptureBusy,
  t,
};

/** Whether `initScreenshotFeature` has registered the handlers. */
let initialized = false;

/**
 * Read screenshot settings, falling back to the defaults when the store fails.
 *
 * @returns {object}
 */
function readScreenshotSettings() {
  try {
    const value = getScreenshotSettings();
    if (value && typeof value === 'object') return value;
  } catch {
    /* fall through to the defaults */
  }
  return DEFAULT_SETTINGS.screenshot;
}

/**
 * Read share settings, falling back to the defaults when the store fails.
 *
 * @returns {object}
 */
function readShareSettings() {
  try {
    const value = getShareSettings();
    if (value && typeof value === 'object') return value;
  } catch {
    /* fall through to the defaults */
  }
  return DEFAULT_SETTINGS.share;
}

/**
 * Call an adapter getter defensively.
 *
 * @param {unknown} adapter
 * @param {string} method
 * @param {unknown} post
 * @returns {unknown}
 */
function callGetter(adapter, method, post) {
  try {
    const fn = adapter && typeof adapter === 'object' ? adapter[method] : null;
    return typeof fn === 'function' ? fn.call(adapter, post) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The adapter's media list as an array; `[]` for a missing or throwing getter.
 *
 * @param {unknown} adapter
 * @param {unknown} post
 * @returns {Array<unknown>}
 */
function readMedia(adapter, post) {
  const value = callGetter(adapter, 'getMedia', post);
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object' && typeof value.length === 'number') {
    try {
      return Array.from(value);
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * The first media entry's URL, or `''`.
 *
 * @param {unknown} entry
 * @returns {string}
 */
function mediaUrl(entry) {
  if (typeof entry === 'string') return entry;
  try {
    if (entry && typeof entry.src === 'string') return entry.src;
  } catch {
    /* a hostile entry is treated as missing */
  }
  return '';
}

/**
 * Build the share payload for the context, never throwing.
 *
 * @param {unknown} adapter
 * @param {unknown} post
 * @returns {{ url: string, text: string }}
 */
function shareUrl(adapter, post) {
  const share = readShareSettings();
  try {
    return buildSharePayload({
      adapter,
      post,
      template: share.textTemplate,
      trim: share.textTrim,
    });
  } catch {
    return { url: '', text: '' };
  }
}

/**
 * The sticky "Open Telegram" toast action. Nothing navigates until it is
 * clicked — the click is a fresh user gesture, so a popup blocker cannot
 * consume the original capture click.
 *
 * @param {string} url
 * @returns {{ label: string, tone: string, onClick: Function }}
 */
function openTelegramAction(url) {
  return {
    label: screenshotDeps.t('toast.openTelegramAction'),
    tone: 'primary',
    icon: 'send',
    onClick: () => {
      let target = 'web';
      try {
        target = getShareSettings().target || 'web';
      } catch {
        /* fall back to Telegram Web */
      }
      screenshotDeps.openShare({ target, url });
    },
  };
}

/**
 * The element to rasterise: the adapter's `getCaptureNode`, which is the
 * tightest node that represents the post (for YouTube that is `#primary`, not
 * the whole watch page with its recommendations sidebar). Every adapter entry
 * point is defensive; a missing, throwing or detached result falls back to the
 * post itself.
 *
 * Capturing the post root instead of this node is how a YouTube screenshot
 * used to include the entire "Up next" sidebar, fetch dozens of thumbnails
 * through the proxy and time out.
 *
 * @param {unknown} adapter
 * @param {Element|null} post
 * @returns {Element|null}
 */
function captureTarget(adapter, post) {
  try {
    const fn = adapter && typeof adapter === 'object' ? adapter.getCaptureNode : null;
    const node = typeof fn === 'function' ? fn.call(adapter, post) : null;
    const connected = node && typeof node === 'object' && node.nodeType === 1
      && node.isConnected;
    if (connected) return node;
  } catch {
    /* fall through to the post */
  }
  return post;
}

/**
 * Rasterise the post without touching the clipboard, restoring the page in
 * every path. Used by the menu's preview eye; the copy path below wraps the
 * same steps around a pending clipboard write.
 *
 * @param {unknown} adapter
 * @param {unknown} post
 * @returns {Promise<Blob>} rejects when the post cannot be captured
 */
async function renderPostScreenshot(adapter, post) {
  const deps = screenshotDeps;
  deps.setCaptureBusy(true);
  try {
    if (!post || !post.isConnected) {
      throw Object.assign(new Error('capture-failed'), { code: 'capture-failed' });
    }

    const node = captureTarget(adapter, post);
    const screenshot = readScreenshotSettings();
    const { url } = shareUrl(adapter, post);
    const hideSelectors = screenshot.hideSiteChrome && adapter
      && Array.isArray(adapter.hideDuringCapture)
      ? adapter.hideDuringCapture
      : [];
    const caption = screenshot.sourceCaption
      ? { site: adapter && typeof adapter.name === 'string' ? adapter.name : '', url }
      : null;

    const restore = await deps.beginCapture(node, {
      waitForImagesMs: screenshot.waitForImagesMs,
      hideSelectors,
      caption,
    });
    try {
      if (!post.isConnected || !node.isConnected) {
        throw Object.assign(new Error('post-gone'), { code: 'capture-failed' });
      }
      const shot = await deps.capture(node, {
        scale: screenshot.scale,
        maxWidth: SCREENSHOT_MAX_WIDTH,
        maxHeight: screenshot.maxHeight,
        background: '#fff',
        hideSelectors,
      });
      if (!post.isConnected || !node.isConnected) {
        throw Object.assign(new Error('post-gone'), { code: 'capture-failed' });
      }
      return shot && shot.blob ? shot.blob : shot;
    } finally {
      try {
        restore();
      } catch {
        /* restoring is best-effort */
      }
    }
  } finally {
    deps.setCaptureBusy(false);
  }
}

/**
 * Capture the post for the share-menu preview.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {Promise<Blob>}
 */
export function previewPostScreenshot(ctx = {}) {
  const { adapter = null, post = null } = ctx || {};
  return renderPostScreenshot(adapter, post);
}

/**
 * Fetch, fit and encode the post's first image for the share-menu preview,
 * without writing it anywhere.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {Promise<Blob>}
 */
export async function previewPostImage(ctx = {}) {
  const { adapter = null, post = null } = ctx || {};
  const deps = screenshotDeps;

  const media = readMedia(adapter, post);
  const source = media.length > 0 ? mediaUrl(media[0]) : '';
  if (!source) {
    throw Object.assign(new Error('no-media'), { code: 'no-media' });
  }

  const screenshot = readScreenshotSettings();
  const dataUrl = await deps.fetchImage(source);
  const image = await deps.loadImage(dataUrl);
  const canvas = deps.fitCanvas(image, {
    maxWidth: SCREENSHOT_MAX_WIDTH,
    maxHeight: screenshot.maxHeight,
  });
  return deps.canvasToBlob(canvas, 'image/png');
}

/**
 * Capture the post screenshot and copy it, falling back to the preview modal
 * when the clipboard rejects. Never throws.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {Promise<void>}
 */
export async function copyPostScreenshot(ctx = {}) {
  const { adapter = null, post = null } = ctx || {};
  const deps = screenshotDeps;
  let blobPromise = null;

  try {
    deps.setCaptureBusy(true);
    try {
      deps.closeMenu();
    } catch {
      /* closing the menu is cosmetic */
    }

    if (!post || !post.isConnected) {
      throw Object.assign(new Error('capture-failed'), { code: 'capture-failed' });
    }

    // The adapter decides how much page a screenshot means: YouTube's watch
    // page would otherwise carry its whole recommendations sidebar.
    const node = captureTarget(adapter, post);
    const screenshot = readScreenshotSettings();
    const { url } = shareUrl(adapter, post);

    const hideSelectors = screenshot.hideSiteChrome && adapter
      && Array.isArray(adapter.hideDuringCapture)
      ? adapter.hideDuringCapture
      : [];
    const caption = screenshot.sourceCaption
      ? { site: adapter && typeof adapter.name === 'string' ? adapter.name : '', url }
      : null;

    blobPromise = (async () => {
      const restore = await deps.beginCapture(node, {
        waitForImagesMs: screenshot.waitForImagesMs,
        hideSelectors,
        caption,
      });
      try {
        // `beginCapture` can await for seconds; the post may have been
        // unmounted while preparing. Rendering it now would copy a stale
        // snapshot and announce it as copied.
        if (!post.isConnected || !node.isConnected) {
          throw Object.assign(new Error('post-gone'), { code: 'capture-failed' });
        }
        const shot = await deps.capture(node, {
          scale: screenshot.scale,
          maxWidth: SCREENSHOT_MAX_WIDTH,
          maxHeight: screenshot.maxHeight,
          background: '#fff',
          hideSelectors,
        });
        // It can also be removed while rasterising; never return that blob.
        if (!post.isConnected || !node.isConnected) {
          throw Object.assign(new Error('post-gone'), { code: 'capture-failed' });
        }
        return shot && shot.blob ? shot.blob : shot;
      } finally {
        try {
          restore();
        } catch {
          /* restoring is best-effort */
        }
        deps.setCaptureBusy(false);
      }
    })();

    // Issued inside the click gesture; the item resolves when capture ends.
    await deps.writePng(blobPromise);

    try {
      deps.showToast({
        type: 'success',
        title: deps.t('toast.screenshotCopied'),
        duration: 0,
        key: 'sst-shot',
        actions: [openTelegramAction(url)],
      });
    } catch {
      /* a toast failure does not undo a successful copy */
    }
  } catch {
    const blob = blobPromise ? await blobPromise.catch(() => null) : null;
    try {
      if (blob) {
        deps.openPreviewModal({
          blob,
          filename: 'post.png',
          onCopy: () => deps.writePng(blob),
        });
      } else {
        deps.showToast({
          type: 'error',
          title: deps.t('toast.captureFailed'),
          actions: [
            {
              label: deps.t('menu.copyLink'),
              icon: 'link',
              onClick: () => copyLink(ctx),
            },
            {
              label: deps.t('menu.copyText'),
              icon: 'text',
              onClick: () => copyText(ctx),
            },
          ],
        });
      }
    } catch {
      /* never throw to the caller */
    }
  } finally {
    deps.setCaptureBusy(false);
  }
}

/**
 * Copy the post's first image. The fetch → decode → fit → encode chain starts
 * synchronously and the clipboard gets its pending promise, so `ClipboardItem`
 * is built inside the click gesture exactly like a screenshot (DESIGN §8.4
 * step 2). A chain rejection offers the screenshot retry; a clipboard rejection
 * with a resolved blob opens the preview modal. Never throws.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {Promise<void>}
 */
export async function copyPostImage(ctx = {}) {
  const { adapter = null, post = null } = ctx || {};
  const deps = screenshotDeps;

  try {
    const media = readMedia(adapter, post);
    const source = media.length > 0 ? mediaUrl(media[0]) : '';
    if (!source) {
      deps.showToast({ type: 'warning', title: deps.t('toast.noMedia') });
      return;
    }

    const screenshot = readScreenshotSettings();
    const { url } = shareUrl(adapter, post);

    // Started before any await, so the pending PNG reaches `writePng` inside
    // the gesture; the proxy fetch and encoding finish in the background.
    const blobPromise = (async () => {
      const dataUrl = await deps.fetchImage(source);
      const image = await deps.loadImage(dataUrl);
      const canvas = deps.fitCanvas(image, {
        maxWidth: SCREENSHOT_MAX_WIDTH,
        maxHeight: screenshot.maxHeight,
      });
      return deps.canvasToBlob(canvas, 'image/png');
    })();

    try {
      await deps.writePng(blobPromise);

      try {
        deps.showToast({
          type: 'success',
          title: media.length > 1
            ? deps.t('toast.imageCopied', { index: 1, total: media.length })
            : deps.t('toast.imageCopiedSingle'),
          actions: [openTelegramAction(url)],
        });
      } catch {
        /* the copy already succeeded */
      }
    } catch {
      // A rejected chain means no blob exists (image failure); a blob that
      // resolved before the clipboard rejected means the write itself failed.
      const blob = await blobPromise.catch(() => null);
      if (!blob) {
        deps.showToast({
          type: 'error',
          title: deps.t('toast.imageFailed'),
          actions: [{
            label: deps.t('menu.screenshot'),
            icon: 'screenshot',
            onClick: () => copyPostScreenshot(ctx),
          }],
        });
      } else {
        deps.openPreviewModal({
          blob,
          filename: 'image.png',
          onCopy: () => deps.writePng(blob),
        });
      }
    }
  } catch {
    /* never throw to the caller */
  }
}

/**
 * Register the screenshot handlers with the share menu. Idempotent: calling it
 * again re-registers the same functions.
 *
 * @returns {boolean} whether the handlers are registered
 */
export function initScreenshotFeature() {
  registerScreenshotActions({
    screenshot: copyPostScreenshot,
    image: copyPostImage,
    screenshotPreview: previewPostScreenshot,
    imagePreview: previewPostImage,
  });
  initialized = true;
  return initialized;
}
