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
import {
  DEFAULT_SETTINGS,
  SHARE_ACTION_IDS,
  isSeparatorId,
} from '../../core/constants.js';
import { getShareSettings } from '../../core/settings.js';
import { t } from '../../i18n/index.js';
import { ACTION_ICONS } from '../../ui/icons.js';
import { openSharePreview } from '../../ui/sharePreview.js';
import { showToast } from '../../ui/toast.js';
import { writeText } from '../../utils/clipboard.js';
import { buildSharePayload } from './payload.js';
import { openShare } from './telegram.js';

/** Opens the settings panel on a tab; replaced by `setPanelOpener`. */
let panelOpener = () => {};

/** Handlers registered by the screenshot feature (Task 16). */
let registeredActions = {
  screenshot: null,
  image: null,
  screenshotPreview: null,
  imagePreview: null,
};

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
  const item = { id, label: t(`menu.${id}`), icon, onSelect, hasHint: Boolean(hint), showHint: true };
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
    label: t('toast.openTelegramAction'),
    tone: 'primary',
    icon: 'send',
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
 * Read the host site's theme for a preview dialog, never throwing.
 *
 * @param {unknown} adapter
 * @param {unknown} post
 * @returns {'light'|'dark'|null}
 */
function readTheme(adapter, post) {
  try {
    const fn = adapter && typeof adapter === 'object' ? adapter.getTheme : null;
    const value = typeof fn === 'function' ? fn.call(adapter, post) : null;
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Open the preview dialog, swallowing any failure: a broken preview must not
 * break the menu.
 *
 * @param {{ adapter: unknown, post: unknown }} ctx
 * @param {{ title: string, text?: string, link?: object|null, image?: Promise<Blob>, alt?: string }} options
 */
function previewDialog(ctx, options) {
  try {
    openSharePreview({ ...options, theme: readTheme(ctx.adapter, ctx.post) });
  } catch {
    /* a preview is never worth an exception */
  }
}

/**
 * Build the preview for a sending action: the message bubble and, when the
 * action sends one, the Telegram link card. The dialog's Send button runs the
 * same action as the menu row.
 *
 * @param {{ adapter: unknown, post: unknown }} ctx
 * @param {{ title: string, withText: boolean, withLink: boolean, onSend: Function }} options
 * @returns {(label?: string) => void}
 */
function payloadPreview(ctx, { title, withText, withLink, onSend }) {
  return (label) => {
    let text = '';
    let link = null;
    try {
      const { payload } = resolveContext(ctx);
      if (withText) text = payload.text;
      if (withLink && payload.url) {
        link = { url: payload.url, site: payload.site, title: payload.title };
      }
    } catch {
      /* an unreadable post previews as an empty message */
    }
    previewDialog(ctx, {
      title: typeof label === 'string' && label !== '' ? label : title,
      text,
      link,
      onSend,
    });
  };
}

/**
 * Build the preview for a media action: the picture that will be sent, or an
 * explanation when it cannot be produced. The dialog's Send button runs the
 * registered capture handler.
 *
 * @param {{ adapter: unknown, post: unknown }} ctx
 * @param {Function|null} factory registered by the screenshot feature
 * @param {string} title fallback dialog heading
 * @param {string} alt translated image description
 * @param {Function} onSend the action that produces and copies the picture
 * @returns {(label?: string) => void}
 */
function mediaPreview(ctx, factory, title, alt, onSend) {
  return (label) => {
    let image;
    if (typeof factory === 'function') {
      try {
        image = Promise.resolve(factory(ctx));
      } catch {
        image = Promise.reject(new Error('preview-failed'));
      }
    } else {
      // No factory registered yet: the dialog explains instead of spinning.
      image = Promise.reject(new Error('preview-unavailable'));
    }
    // The dialog consumes the rejection; this catch only ties the promise.
    image.catch(() => {});
    previewDialog(ctx, {
      title: typeof label === 'string' && label !== '' ? label : title,
      image,
      alt,
      onSend,
    });
  };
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
      title: t('toast.linkCopied'),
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
      title: t('toast.textCopied'),
      actions,
    });
    return true;
  } catch {
    showError();
    return false;
  }
}

/**
 * Whether a built-in item has a description of its own, so the settings card
 * can offer the per-item switch only where it means something.
 *
 * @param {string} id
 * @returns {boolean}
 */
function builtInHint(id) {
  return id === 'screenshot' || id === 'image';
}

/**
 * Apply the per-entry and global description settings to one item.
 *
 * The global `showHints` switch turns every description off; a per-entry
 * `showHint: false` turns its own off; a custom `hint` replaces the built-in
 * text. A custom title replaces the label. The returned item always carries
 * `hasHint` and `showHint`, so the menu renderer can decide on its own.
 *
 * @param {object} item
 * @param {object|null|undefined} options
 * @param {boolean} hintsOn
 * @returns {object}
 */
function applyItemOptions(item, options, hintsOn) {
  const override = options && typeof options === 'object' ? options : null;
  const next = { ...item };
  if (override) {
    if (typeof override.title === 'string' && override.title !== '') {
      next.label = override.title;
    }
    if (typeof override.hint === 'string' && override.hint !== '') {
      next.hint = override.hint;
    }
  }
  const showHint = hintsOn && !(override && override.showHint === false);
  const hasHint = Boolean(override && override.hint) || builtInHint(item.id);
  next.hasHint = hasHint;
  next.showHint = showHint;
  if (!showHint || !next.hint) delete next.hint;
  return next;
}

/**
 * Build one menu item by id, or `null` when it cannot apply to this post (no
 * text, no media) or its handler is not registered yet.
 *
 * @param {string} id
 * @param {{ adapter: unknown, post: unknown }} ctx
 * @param {unknown} adapter
 * @param {unknown} post
 * @returns {object|null}
 */
function menuItemFor(id, ctx, adapter, post) {
  switch (id) {
    case 'linkText': {
      const onSend = () => shareLinkText(ctx);
      const item = menuItem('linkText', ACTION_ICONS.link, onSend);
      item.preview = payloadPreview(ctx, {
        title: t('menu.linkText'),
        withText: true,
        withLink: true,
        onSend,
      });
      return item;
    }
    case 'linkOnly': {
      const onSend = () => shareLinkOnly(ctx);
      const item = menuItem('linkOnly', ACTION_ICONS.link, onSend);
      item.preview = payloadPreview(ctx, {
        title: t('menu.linkOnly'),
        withText: false,
        withLink: true,
        onSend,
      });
      return item;
    }
    case 'screenshot': {
      const handler = registeredActions.screenshot;
      if (typeof handler !== 'function') return null;
      const onSend = () => handler(ctx);
      const item = menuItem(
        'screenshot',
        ACTION_ICONS.screenshot,
        onSend,
        t('menu.screenshotHint'),
      );
      item.preview = mediaPreview(
        ctx,
        registeredActions.screenshotPreview,
        t('menu.screenshot'),
        t('preview.screenshotAlt'),
        onSend,
      );
      return item;
    }
    case 'image': {
      const handler = registeredActions.image;
      if (typeof handler !== 'function' || !hasMedia(adapter, post)) return null;
      const onSend = () => handler(ctx);
      const item = menuItem(
        'image',
        ACTION_ICONS.image,
        onSend,
        t('menu.imageHint'),
      );
      item.preview = mediaPreview(
        ctx,
        registeredActions.imagePreview,
        t('menu.image'),
        t('preview.imageAlt'),
        onSend,
      );
      return item;
    }
    case 'copyLink':
      return menuItem('copyLink', ACTION_ICONS.copy, () => copyLink(ctx));
    case 'copyText':
      if (!hasText(adapter, post)) return null;
      return menuItem('copyText', ACTION_ICONS.text, () => copyText(ctx));
    case 'settings':
      return menuItem('settings', ACTION_ICONS.settings, () => panelOpener('share'));
    case 'about':
      return menuItem('about', ACTION_ICONS.info, () => panelOpener('about'));
    default:
      return null;
  }
}

/**
 * Build a divider entry. A titled divider keeps its title on the separator
 * item so the menu can print it above the rule; an untitled one is `null`,
 * the marker the menu renderer collapses and draws as a plain rule.
 *
 * @param {string} id the divider's order id
 * @param {object|null|undefined} options
 * @returns {{ separator: true, id: string, label?: string } | null}
 */
function separatorFor(id, options) {
  const title = options && typeof options.title === 'string' ? options.title : '';
  if (!title) return null;
  return { separator: true, id, label: title };
}

/**
 * Build the menu's entry list.
 *
 * The order comes from `share.actionOrder`; a divider entry becomes a rule,
 * items disabled in `share.actions` and items unavailable for this post are
 * skipped. Dividers the user placed are kept as-is — the menu renderer
 * collapses adjacent ones and drops leading/trailing ones, so the list may
 * contain two in a row when an item between them was skipped. Per-entry
 * titles and descriptions from `share.itemOptions` are applied last.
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
  const order = Array.isArray(share.actionOrder) ? share.actionOrder : SHARE_ACTION_IDS;
  const options = share.itemOptions && typeof share.itemOptions === 'object'
    ? share.itemOptions
    : {};
  const itemCtx = { adapter, post };
  const items = [];

  // Normalisation appends actions missing from an explicit order, so a
  // divider the user placed under the last real action can end up before the
  // appended ones. A divider that trails every *visible* entry is dropped.
  for (const entry of order) {
    if (isSeparatorId(entry)) {
      items.push(separatorFor(entry, options[entry]));
      continue;
    }
    if (actions[entry] === false) continue;
    const item = menuItemFor(entry, itemCtx, adapter, post);
    if (item) items.push(item);
  }

  return applyItemOptionsAll(collapseSeparators(items), options, share.showHints !== false);
}

/**
 * Apply the per-entry overrides to the whole list, after the dividers have
 * been collapsed, so an entry that was dropped does not affect its neighbours.
 *
 * @param {Array<object|null>} items
 * @param {Record<string, object>} options
 * @param {boolean} hintsOn
 * @returns {Array<object|null>}
 */
function applyItemOptionsAll(items, options, hintsOn) {
  return items.map((item) => {
    if (!item || typeof item !== 'object' || item.separator === true) return item;
    return applyItemOptions(item, options[item.id], hintsOn);
  });
}

/**
 * Whether a built menu entry is a divider (titled or plain).
 *
 * @param {Array<object|null>} items
 * @returns {boolean}
 */
function isDividerEntry(item) {
  return item === null || (item && typeof item === 'object' && item.separator === true);
}

/**
 * Remove dividers that would read as broken: none may lead or trail the menu,
 * and two may never touch. This can happen when every item between two
 * dividers is hidden or does not apply to the post.
 *
 * @param {Array<object|null>} items
 * @returns {Array<object|null>}
 */
function collapseSeparators(items) {
  const result = [];
  for (const item of items) {
    if (isDividerEntry(item)) {
      if (!result.length) continue;
      if (isDividerEntry(result[result.length - 1])) continue;
      result.push(item);
      continue;
    }
    result.push(item);
  }
  while (result.length && isDividerEntry(result[result.length - 1])) result.pop();
  return result;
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
 * The optional `*Preview` functions resolve to the blob each element will
 * send, so the menu's eye button can show the picture before it is copied.
 *
 * @param {{
 *   screenshot?: Function,
 *   image?: Function,
 *   screenshotPreview?: Function,
 *   imagePreview?: Function,
 * }} [handlers]
 */
export function registerScreenshotActions(handlers = {}) {
  const source = handlers && typeof handlers === 'object' ? handlers : {};
  registeredActions = {
    screenshot: typeof source.screenshot === 'function' ? source.screenshot : null,
    image: typeof source.image === 'function' ? source.image : null,
    screenshotPreview: typeof source.screenshotPreview === 'function'
      ? source.screenshotPreview
      : null,
    imagePreview: typeof source.imagePreview === 'function' ? source.imagePreview : null,
  };
}
