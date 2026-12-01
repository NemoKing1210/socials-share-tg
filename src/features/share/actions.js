/**
 * Share actions and menu items.
 *
 * `buildMenuItems` produces the popover's item list from the current sharing
 * settings and the post's content (spec §8.2). The screenshot handlers are
 * injected later by Task 16 through `registerScreenshotActions`, so until then
 * those two items are omitted. The Settings and About items reach the settings
 * panel through a late-bound opener that `main.js` wires with
 * `setPanelOpener`.
 *
 * Actions never throw: an adapter that fails during payload building (or a
 * clipboard rejection) becomes an error toast, matching the rest of the
 * feature layer.
 */
import { DEFAULT_SETTINGS } from '../../core/constants.js';
import { getShareSettings } from '../../core/settings.js';
import { t } from '../../i18n/index.js';
import { ACTION_ICONS } from '../../ui/icons.js';
import { showToast } from '../../ui/toast.js';
import { writeText } from '../../utils/clipboard.js';
import { buildSharePayload } from './payload.js';
import { openShare } from './telegram.js';

/** Opens the settings panel on a tab; replaced by `setPanelOpener`. */
let panelOpener = () => {};

/** Handlers registered by the screenshot feature (Task 16). */
let registeredActions = { screenshot: null, image: null };

/**
 * Read the sharing settings, falling back to defaults if the store misbehaves.
 *
 * @returns {object}
 */
function readShareSettings() {
  try {
    const share = getShareSettings();
    if (share && typeof share === 'object') return share;
  } catch {
    /* fall through to the defaults */
  }
  return DEFAULT_SETTINGS.share;
}

/**
 * Call an adapter getter with `post`, yielding `undefined` for a missing
 * method or a throw.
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

/** @returns {boolean} whether the post resolved at least one media item */
function hasMedia(adapter, post) {
  const media = callGetter(adapter, 'getMedia', post);
  if (Array.isArray(media)) return media.length > 0;
  return !!media
    && typeof media === 'object'
    && typeof media.length === 'number'
    && media.length > 0;
}

/** @returns {boolean} whether the post text is non-empty after trimming */
function hasText(adapter, post) {
  const text = callGetter(adapter, 'getText', post);
  return typeof text === 'string' && text.trim() !== '';
}

/**
 * Build one menu item.
 *
 * @param {string} id
 * @param {string} icon
 * @param {Function} onSelect
 * @param {string} [hint]
 * @returns {{ id: string, label: string, icon: string, hint?: string, onSelect: Function }}
 */
function menuItem(id, icon, onSelect, hint) {
  const item = { id, label: t(`menu.${id}`), icon, onSelect };
  if (hint) item.hint = hint;
  return item;
}

/**
 * The "Open Telegram" toast action used by the clipboard paths.
 *
 * @param {string} target
 * @param {string} url
 * @returns {{ label: string, tone: string, onClick: Function }}
 */
function openTelegramAction(target, url) {
  return {
    label: t('toast.openTelegram'),
    tone: 'primary',
    onClick: () => {
      openShare({ target, url });
    },
  };
}

/**
 * Show an error toast. `toast.shareBlocked` is the closest existing key for a
 * failed share action; there is no dedicated clipboard-error string yet.
 *
 * @param {string} [title]
 */
function showError(title = t('toast.shareBlocked')) {
  try {
    showToast({ type: 'error', title });
  } catch {
    /* a missing document must not throw out of an action */
  }
}

/**
 * Build the payload and the settings snapshot an action needs.
 *
 * @param {{ adapter?: unknown, post?: unknown }} ctx
 * @returns {{ share: object, payload: { url: string, text: string } }}
 */
function resolveContext(ctx) {
  const { adapter = null, post = null } = ctx || {};
  const share = readShareSettings();
  const payload = buildSharePayload({
    adapter,
    post,
    template: share.textTemplate,
    trim: share.textTrim,
  });
  return { share, payload };
}

/**
 * Send the link and the templated post text to Telegram.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {boolean} whether the navigation was issued
 */
export function shareLinkText(ctx = {}) {
  try {
    const { share, payload } = resolveContext(ctx);
    const opened = openShare({
      target: share.target,
      url: payload.url,
      text: payload.text,
    });
    if (opened && share.target === 'web') {
      showToast({ type: 'success', title: t('toast.openTelegram') });
    }
    return opened;
  } catch {
    showError();
    return false;
  }
}

/**
 * Send only the post link to Telegram.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {boolean} whether the navigation was issued
 */
export function shareLinkOnly(ctx = {}) {
  try {
    const { share, payload } = resolveContext(ctx);
    const opened = openShare({ target: share.target, url: payload.url });
    if (opened && share.target === 'web') {
      showToast({ type: 'success', title: t('toast.openTelegram') });
    }
    return opened;
  } catch {
    showError();
    return false;
  }
}

/**
 * Copy the post link and offer to open Telegram.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {Promise<boolean>} whether the clipboard write succeeded
 */
export async function copyLink(ctx = {}) {
  try {
    const { share, payload } = resolveContext(ctx);
    if (!payload.url) {
      showError();
      return false;
    }
    await writeText(payload.url);
    showToast({
      type: 'success',
      title: t('toast.copied', { what: t('menu.copyLink') }),
      actions: [openTelegramAction(share.target, payload.url)],
    });
    return true;
  } catch {
    showError();
    return false;
  }
}

/**
 * Copy the templated post text and, when the URL is usable, offer to open
 * Telegram.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {Promise<boolean>} whether the clipboard write succeeded
 */
export async function copyText(ctx = {}) {
  try {
    const { share, payload } = resolveContext(ctx);
    const actions = payload.url
      ? [openTelegramAction(share.target, payload.url)]
      : [];
    await writeText(payload.text);
    showToast({
      type: 'success',
      title: t('toast.copied', { what: t('menu.copyText') }),
      actions,
    });
    return true;
  } catch {
    showError();
    return false;
  }
}

/**
 * Build the share-menu items for one post.
 *
 * Order per spec §8.2: link + text, link only, screenshot, image, copy link,
 * copy text, separator, settings, about. Screenshot and image appear only once
 * Task 16 registers their handlers.
 *
 * @param {{ adapter?: unknown, post?: unknown }} [ctx]
 * @returns {Array<object|null>}
 */
export function buildMenuItems(ctx = {}) {
  const { adapter = null, post = null } = ctx || {};
  const share = readShareSettings();
  const actions = share.actions && typeof share.actions === 'object'
    ? share.actions
    : {};
  const itemCtx = { adapter, post };
  const items = [];

  if (actions.linkText !== false) {
    items.push(menuItem('linkText', ACTION_ICONS.link, () => shareLinkText(itemCtx)));
  }
  if (actions.linkOnly !== false) {
    items.push(menuItem('linkOnly', ACTION_ICONS.link, () => shareLinkOnly(itemCtx)));
  }
  if (actions.screenshot !== false && typeof registeredActions.screenshot === 'function') {
    const handler = registeredActions.screenshot;
    items.push(menuItem(
      'screenshot',
      ACTION_ICONS.screenshot,
      () => handler(itemCtx),
      t('menu.screenshotHint'),
    ));
  }
  if (
    actions.image !== false
    && typeof registeredActions.image === 'function'
    && hasMedia(adapter, post)
  ) {
    const handler = registeredActions.image;
    items.push(menuItem(
      'image',
      ACTION_ICONS.image,
      () => handler(itemCtx),
      t('menu.imageHint'),
    ));
  }
  if (actions.copyLink !== false) {
    items.push(menuItem('copyLink', ACTION_ICONS.copy, () => copyLink(itemCtx)));
  }
  if (actions.copyText !== false && hasText(adapter, post)) {
    items.push(menuItem('copyText', ACTION_ICONS.text, () => copyText(itemCtx)));
  }

  if (items.length > 0) items.push(null);
  items.push(menuItem('settings', ACTION_ICONS.settings, () => panelOpener('share')));
  items.push(menuItem('about', ACTION_ICONS.info, () => panelOpener('about')));
  return items;
}

/**
 * Late-bind the function that opens the settings panel. Non-functions reset it
 * to a no-op.
 *
 * @param {Function} fn called with `'share'` or `'about'`
 */
export function setPanelOpener(fn) {
  panelOpener = typeof fn === 'function' ? fn : () => {};
}

/**
 * Register the screenshot and image handlers from the screenshot feature.
 * Both handlers may be absent; calling without arguments clears them again.
 *
 * @param {{ screenshot?: Function, image?: Function }} [handlers]
 */
export function registerScreenshotActions(handlers = {}) {
  const source = handlers && typeof handlers === 'object' ? handlers : {};
  registeredActions = {
    screenshot: typeof source.screenshot === 'function' ? source.screenshot : null,
    image: typeof source.image === 'function' ? source.image : null,
  };
}
