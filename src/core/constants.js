/**
 * Core constants shared by every layer.
 *
 * The only import is the hotkey default, itself a dependency-free util, so
 * `core`, `sites`, `features` and `ui` can all read this module without
 * risking a cycle. The locale list is kept literal here until `i18n/meta.js`
 * exists (Task 4); the two lists are deliberately identical.
 */
import { DEFAULT_HOTKEY_COMBO } from '../utils/hotkey.js';

export const SCRIPT_NAME = 'Share to Telegram';
export const AUTHOR_NAME = 'NemoKing1210';
export const AUTHOR_URL = 'https://github.com/NemoKing1210';
export const REPO_URL = 'https://github.com/NemoKing1210/socials-share-tg';

/** Storage key for the persisted settings record. */
export const SETTINGS_KEY = 'sst_settings_v1';

/** Locale ids in display order; English is the reference and fallback. */
export const SUPPORTED_LOCALES = Object.freeze([
  'en',
  'ru',
  'de',
  'es',
  'fr',
  'pt-BR',
  'zh-CN',
  'ja',
  'ko',
  'pl',
]);

/** Values accepted by the `language` setting: automatic plus every locale. */
export const SUPPORTED_LANGUAGES = Object.freeze(['auto', ...SUPPORTED_LOCALES]);

/**
 * Values accepted by the `theme` setting. `auto` follows the operating
 * system's colour scheme, never the host page's own theme.
 */
export const THEME_MODES = Object.freeze(['auto', 'light', 'dark']);

/** Site adapter ids in registration order. */
export const SITE_IDS = Object.freeze([
  'twitter',
  'reddit',
  'vk',
  'linkedin',
  'facebook',
  'instagram',
  'youtube',
  'tiktok',
  'threads',
  'bluesky',
  'mastodon',
  'pinterest',
  'habr',
  'medium',
]);

/** Screenshot width cap in CSS pixels. */
export const SCREENSHOT_MAX_WIDTH = 2160;

/** Settings dock width bounds and default, in CSS pixels. */
export const PANEL_WIDTH_MIN = 380;
export const PANEL_WIDTH_MAX = 1200;
export const PANEL_WIDTH_DEFAULT = 720;

/** Longest post text kept by the share payload. */
export const SHARE_TEXT_TRIM_MAX = 2000;

/** Default post-text length kept by the share payload. */
export const SHARE_TEXT_TRIM_DEFAULT = 1000;

/** Number of proxied image data URLs kept in memory. */
export const PROXY_CACHE_ENTRIES = 60;

/** Timeout for a proxied image request. */
export const PROXY_TIMEOUT_MS = 10000;

/** Timeout for rasterising a post. */
export const CAPTURE_TIMEOUT_MS = 8000;

/** Toast anchor positions, best first. */
export const TOAST_POSITIONS = Object.freeze([
  'bottom-right',
  'bottom-left',
  'top-right',
  'top-left',
]);

/** Upper bound for a toast's on-screen lifetime. */
export const TOAST_MAX_DURATION_MS = 120000;

/**
 * Share-button styles: Telegram brand blue, monochrome, or a colour the user
 * picks.
 */
export const BUTTON_STYLES = Object.freeze(['brand', 'mono', 'custom']);

/** Colour used by the custom button style until the user picks another. */
export const BUTTON_CUSTOM_COLOR_DEFAULT = '#229ED9';

/** Number of diagnostic log entries retained. */
export const LOG_MAX_ENTRIES = 300;

export const TELEGRAM_WEB_SHARE = 'https://t.me/share/url';
export const TELEGRAM_DESKTOP_SHARE = 'tg://msg_url';

/** Deep-freeze plain data so no layer can mutate a shared default. */
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const key of Object.keys(value)) deepFreeze(value[key]);
    Object.freeze(value);
  }
  return value;
}

/** Share-menu item ids in default order. */
export const SHARE_ACTION_IDS = Object.freeze([
  'linkText',
  'linkOnly',
  'screenshot',
  'image',
  'copyLink',
  'copyText',
  'settings',
  'about',
]);

/**
 * The token a user-placed divider occupies in `share.actionOrder`. A record
 * may carry several dividers; each keeps its own id so it can have its own
 * title. The bare token is the original separator id and is kept for legacy
 * records and the default order; `-1`, `-2` and so on are generated ids.
 */
export const SHARE_SEPARATOR_ID = 'separator';

/** Prefix of a generated, uniquely titled divider id (`separator-1`). */
export const SHARE_SEPARATOR_PREFIX = `${SHARE_SEPARATOR_ID}-`;

/** Longest custom menu title kept in `share.itemOptions`. */
export const SHARE_ITEM_TITLE_MAX = 60;

/** Longest custom menu description kept in `share.itemOptions`. */
export const SHARE_ITEM_HINT_MAX = 160;

/**
 * Whether a `share.actionOrder` entry is a divider (the legacy token or one of
 * the generated ids).
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isSeparatorId(value) {
  return value === SHARE_SEPARATOR_ID
    || (typeof value === 'string' && /^separator-\d+$/.test(value));
}

/** Upper bound for `share.actionOrder`, separators included. */
export const SHARE_ACTION_ORDER_MAX = 64;

/** The keyboard shortcut that opens the menu, until the user records another. */
export { DEFAULT_HOTKEY_COMBO };

/** Default settings, exactly as spec §11 (sites built from `SITE_IDS`). */
export const DEFAULT_SETTINGS = deepFreeze({
  language: 'auto',
  theme: 'auto',
  enabled: true,
  logging: { enabled: false },
  toasts: { enabled: true, position: 'bottom-right', duration: 4000 },
  button: { style: 'brand', showTooltip: true, customColor: BUTTON_CUSTOM_COLOR_DEFAULT },
  panel: { width: PANEL_WIDTH_DEFAULT },
  hotkey: { enabled: false, combo: DEFAULT_HOTKEY_COMBO },
  share: {
    target: 'web',
    textTemplate: '{text}',
    textTrim: SHARE_TEXT_TRIM_DEFAULT,
    showHints: true,
    actions: {
      linkText: true,
      linkOnly: true,
      screenshot: true,
      image: true,
      copyLink: true,
      copyText: true,
      settings: true,
      about: true,
    },
    actionOrder: [
      'linkText',
      'linkOnly',
      'screenshot',
      'image',
      'copyLink',
      'copyText',
      SHARE_SEPARATOR_ID,
      'settings',
      'about',
    ],
    /**
     * Per-entry overrides, keyed by an action id or a divider id:
     * `{ title?, hint?, showHint? }`. Absent keys mean "use the built-in
     * label and description".
     */
    itemOptions: {},
  },
  screenshot: {
    scale: 2,
    maxHeight: 4000,
    waitForImagesMs: 3000,
    sourceCaption: false,
    hideSiteChrome: true,
  },
  sites: {
    ...Object.fromEntries(SITE_IDS.map((id) => [id, true])),
    generic: false,
  },
});

/**
 * Return a fresh, mutable copy of the defaults.
 *
 * The record is plain JSON data, so a JSON round-trip is a safe deep clone and
 * keeps callers from mutating the shared constant.
 *
 * @returns {typeof DEFAULT_SETTINGS}
 */
export function getDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}
