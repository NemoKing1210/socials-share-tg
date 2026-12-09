/**
 * Settings store.
 *
 * Every value that crosses the storage boundary or arrives from an imported
 * backup is normalised: unknown values fall back to defaults and nothing here
 * throws. Reads are lazy (`globalThis` is inspected at call time) so tests can
 * install their own storage without re-importing this module.
 *
 * `saveSettings` normalises and persists but never emits events; the event bus
 * is wired by later tasks.
 */
import {
  BUTTON_STYLES,
  DEFAULT_HOTKEY_COMBO,
  DEFAULT_SETTINGS,
  getDefaults,
  PANEL_WIDTH_MAX,
  PANEL_WIDTH_MIN,
  SETTINGS_KEY,
  SHARE_ACTION_IDS,
  SHARE_ACTION_ORDER_MAX,
  SHARE_ITEM_HINT_MAX,
  SHARE_ITEM_TITLE_MAX,
  SHARE_TEXT_TRIM_MAX,
  SUPPORTED_LANGUAGES,
  THEME_MODES,
  TOAST_MAX_DURATION_MS,
  TOAST_POSITIONS,
  isSeparatorId,
} from './constants.js';
import { Codes, createLogger } from './logger/index.js';
import { normalizeHexColor } from '../utils/color.js';
import { normalizeHotkeyCombo } from '../utils/hotkey.js';

const log = createLogger('settings');

/** Longest accepted share text template. */
const TEMPLATE_MAX_LENGTH = 500;
/** Bounds for `screenshot.maxHeight`. */
const SCREENSHOT_MIN_HEIGHT = 500;
const SCREENSHOT_MAX_HEIGHT = 8000;
/** Upper bound for `screenshot.waitForImagesMs`. */
const WAIT_FOR_IMAGES_MAX_MS = 10000;

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Coerce a finite number (native or numeric string) or `null`.
 *
 * @param {unknown} value
 * @returns {number|null}
 */
function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Clamp a value to an integer inside `[min, max]`, or fall back.
 *
 * @param {unknown} value
 * @param {number} fallback
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function normalizeInteger(value, fallback, min, max) {
  const number = toNumber(value);
  if (number === null) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

/**
 * @param {unknown} value
 * @param {boolean} fallback
 * @returns {boolean}
 */
function normalizeBoolean(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function normalizeLanguage(value, fallback) {
  return typeof value === 'string' && SUPPORTED_LANGUAGES.includes(value) ? value : fallback;
}

/**
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function normalizeTheme(value, fallback) {
  return typeof value === 'string' && THEME_MODES.includes(value) ? value : fallback;
}

/**
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function normalizeToastPosition(value, fallback) {
  return typeof value === 'string' && TOAST_POSITIONS.includes(value) ? value : fallback;
}

/**
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function normalizeButtonStyle(value, fallback) {
  return BUTTON_STYLES.includes(value) ? value : fallback;
}

/**
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function normalizeShareTarget(value, fallback) {
  return value === 'web' || value === 'desktop' ? value : fallback;
}

/**
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function normalizeTemplate(value, fallback) {
  return typeof value === 'string' ? value.slice(0, TEMPLATE_MAX_LENGTH) : fallback;
}

/**
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
function normalizeScale(value, fallback) {
  const number = toNumber(value);
  return number === 1 || number === 2 ? number : fallback;
}

/**
 * @param {unknown} raw
 * @param {{ enabled: boolean }} fallback
 * @returns {{ enabled: boolean }}
 */
function normalizeLogging(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  return { enabled: normalizeBoolean(source.enabled, fallback.enabled) };
}

/**
 * @param {unknown} raw
 * @param {{ enabled: boolean, position: string, duration: number }} fallback
 * @returns {{ enabled: boolean, position: string, duration: number }}
 */
function normalizeToasts(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  return {
    enabled: normalizeBoolean(source.enabled, fallback.enabled),
    position: normalizeToastPosition(source.position, fallback.position),
    duration: normalizeInteger(source.duration, fallback.duration, 0, TOAST_MAX_DURATION_MS),
  };
}

/**
 * @param {unknown} raw
 * @param {{ style: string, showTooltip: boolean, customColor: string }} fallback
 * @returns {{ style: string, showTooltip: boolean, customColor: string }}
 */
function normalizeButton(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  return {
    style: normalizeButtonStyle(source.style, fallback.style),
    showTooltip: normalizeBoolean(source.showTooltip, fallback.showTooltip),
    customColor: normalizeHexColor(source.customColor, fallback.customColor),
  };
}

/**
 * Keep exactly the fallback's action keys, as booleans.
 *
 * @param {unknown} raw
 * @param {Record<string, boolean>} fallback
 * @returns {Record<string, boolean>}
 */
function normalizeActions(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  const result = {};
  for (const key of Object.keys(fallback)) {
    result[key] = normalizeBoolean(source[key], fallback[key]);
  }
  return result;
}

/**
 * Keep the fallback's items in a valid order: drop unknown ids and duplicate
 * action ids, then append any missing id in its default position. Divider ids
 * (`separator`, `separator-1`, …) are kept where the user put them and may
 * repeat; the menu renderer later collapses adjacent, leading and trailing
 * dividers.
 *
 * The fallback order is what a record without an order gets, so the default
 * divider before Settings/About survives a legacy record. A record that
 * carries an order is taken at face value: a user who deleted every divider
 * must not have one silently re-added.
 *
 * @param {unknown} raw
 * @param {readonly string[]} fallbackOrder
 * @returns {string[]}
 */
function normalizeActionOrder(raw, fallbackOrder) {
  if (!Array.isArray(raw)) return [...fallbackOrder];
  const source = raw;
  const result = [];
  for (const entry of source) {
    if (result.length >= SHARE_ACTION_ORDER_MAX) break;
    if (isSeparatorId(entry)) {
      result.push(entry);
      continue;
    }
    if (typeof entry === 'string'
      && SHARE_ACTION_IDS.includes(entry)
      && !result.includes(entry)) result.push(entry);
  }
  for (const id of SHARE_ACTION_IDS) {
    if (result.length >= SHARE_ACTION_ORDER_MAX) break;
    if (!result.includes(id)) result.push(id);
  }
  return result;
}

/** Trim an override string, returning `''` for a non-string. */
function normalizeItemText(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

/**
 * Keep per-entry overrides for the entries the order actually contains.
 *
 * Each entry may carry a custom title (actions and dividers), a custom
 * description (actions only) and a per-item "show description" switch. Empty
 * strings and `true` are dropped, so the record stores only real overrides and
 * `saveSettings` can round-trip a freshly normalised record unchanged.
 *
 * @param {unknown} raw
 * @param {readonly string[]} order the normalised `actionOrder`
 * @returns {Record<string, { title?: string, hint?: string, showHint?: boolean }>}
 */
function normalizeItemOptions(raw, order) {
  const source = isPlainObject(raw) ? raw : {};
  const result = {};
  const known = new Set(order);
  for (const key of Object.keys(source)) {
    if (!known.has(key)) continue;
    const value = source[key];
    if (!isPlainObject(value)) continue;
    const entry = {};
    const title = normalizeItemText(value.title, SHARE_ITEM_TITLE_MAX);
    if (title) entry.title = title;
    if (isSeparatorId(key)) {
      // A divider has no description: it is only ever a titled rule.
      if (Object.keys(entry).length) result[key] = entry;
      continue;
    }
    const hint = normalizeItemText(value.hint, SHARE_ITEM_HINT_MAX);
    if (hint) entry.hint = hint;
    if (value.showHint === false) entry.showHint = false;
    if (Object.keys(entry).length) result[key] = entry;
  }
  return result;
}

/**
 * @param {unknown} raw
 * @param {object} fallback
 * @returns {object}
 */
function normalizeShare(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  const actionOrder = normalizeActionOrder(source.actionOrder, fallback.actionOrder);
  return {
    target: normalizeShareTarget(source.target, fallback.target),
    textTemplate: normalizeTemplate(source.textTemplate, fallback.textTemplate),
    textTrim: normalizeInteger(source.textTrim, fallback.textTrim, 0, SHARE_TEXT_TRIM_MAX),
    showHints: normalizeBoolean(source.showHints, fallback.showHints),
    actions: normalizeActions(source.actions, fallback.actions),
    actionOrder,
    itemOptions: normalizeItemOptions(source.itemOptions, actionOrder),
  };
}

/**
 * @param {unknown} raw
 * @param {object} fallback
 * @returns {object}
 */
function normalizeScreenshot(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  return {
    scale: normalizeScale(source.scale, fallback.scale),
    maxHeight: normalizeInteger(
      source.maxHeight,
      fallback.maxHeight,
      SCREENSHOT_MIN_HEIGHT,
      SCREENSHOT_MAX_HEIGHT,
    ),
    waitForImagesMs: normalizeInteger(
      source.waitForImagesMs,
      fallback.waitForImagesMs,
      0,
      WAIT_FOR_IMAGES_MAX_MS,
    ),
    sourceCaption: normalizeBoolean(source.sourceCaption, fallback.sourceCaption),
    hideSiteChrome: normalizeBoolean(source.hideSiteChrome, fallback.hideSiteChrome),
  };
}

/**
 * @param {unknown} raw
 * @param {{ width: number }} fallback
 * @returns {{ width: number }}
 */
function normalizePanel(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  return {
    width: normalizeInteger(source.width, fallback.width, PANEL_WIDTH_MIN, PANEL_WIDTH_MAX),
  };
}

/**
 * @param {unknown} raw
 * @param {{ enabled: boolean, combo: string }} fallback
 * @returns {{ enabled: boolean, combo: string }}
 */
function normalizeHotkey(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  return {
    enabled: normalizeBoolean(source.enabled, fallback.enabled),
    combo: normalizeHotkeyCombo(
      source.combo,
      fallback.combo || DEFAULT_HOTKEY_COMBO,
    ),
  };
}

/**
 * Keep exactly the fallback's site keys, as booleans.
 *
 * @param {unknown} raw
 * @param {Record<string, boolean>} fallback
 * @returns {Record<string, boolean>}
 */
function normalizeSites(raw, fallback) {
  const source = isPlainObject(raw) ? raw : {};
  const result = {};
  for (const id of Object.keys(fallback)) {
    result[id] = normalizeBoolean(source[id], fallback[id]);
  }
  return result;
}

/**
 * Turn any value into a complete, valid settings record.
 *
 * @param {unknown} raw
 * @returns {object}
 */
function normalizeSettings(raw) {
  const fallback = getDefaults();
  const source = isPlainObject(raw) ? raw : {};
  return {
    language: normalizeLanguage(source.language, fallback.language),
    theme: normalizeTheme(source.theme, fallback.theme),
    enabled: normalizeBoolean(source.enabled, fallback.enabled),
    logging: normalizeLogging(source.logging, fallback.logging),
    toasts: normalizeToasts(source.toasts, fallback.toasts),
    button: normalizeButton(source.button, fallback.button),
    panel: normalizePanel(source.panel, fallback.panel),
    hotkey: normalizeHotkey(source.hotkey, fallback.hotkey),
    share: normalizeShare(source.share, fallback.share),
    screenshot: normalizeScreenshot(source.screenshot, fallback.screenshot),
    sites: normalizeSites(source.sites, fallback.sites),
  };
}

/**
 * Read the raw stored value, JSON string or native, from the first available
 * backend. Failures yield `null` (callers then use defaults).
 *
 * @returns {unknown}
 */
function readRawSettings() {
  try {
    if (typeof globalThis.GM_getValue === 'function') {
      return globalThis.GM_getValue(SETTINGS_KEY, null);
    }
    const storage = globalThis.localStorage;
    if (storage && typeof storage.getItem === 'function') {
      return storage.getItem(SETTINGS_KEY);
    }
  } catch (error) {
    // Blocked or unavailable storage: fall back to defaults.
    log.warn(Codes.SETTINGS_LOAD, 'reading settings failed', error);
  }
  return null;
}

/**
 * Parse a stored value. JSON strings are parsed; native plain objects pass
 * through; anything else (including corrupt JSON) yields `null`.
 *
 * @param {unknown} value
 * @returns {Record<string, unknown>|null}
 */
function parseStoredSettings(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return isPlainObject(value) ? value : null;
  try {
    const parsed = JSON.parse(value);
    return isPlainObject(parsed) ? parsed : null;
  } catch (error) {
    log.warn(Codes.SETTINGS_LOAD, 'stored settings are not valid JSON', error);
    return null;
  }
}

/**
 * Persist the value to the first available backend. Failures are swallowed:
 * the caller still gets the normalised record back.
 *
 * @param {object} settings
 */
function writeRawSettings(settings) {
  try {
    const serialized = JSON.stringify(settings);
    if (typeof globalThis.GM_setValue === 'function') {
      globalThis.GM_setValue(SETTINGS_KEY, serialized);
      return;
    }
    const storage = globalThis.localStorage;
    if (storage && typeof storage.setItem === 'function') {
      storage.setItem(SETTINGS_KEY, serialized);
    }
  } catch {
    // Storage unavailable or full: keep running with in-memory settings.
  }
}

/**
 * Read, normalise and return the current settings.
 *
 * @returns {object}
 */
export function getSettings() {
  return normalizeSettings(parseStoredSettings(readRawSettings()));
}

/**
 * Normalise, persist and return settings. Never emits an event.
 *
 * @param {unknown} settings
 * @returns {object} the normalised record that was saved
 */
export function saveSettings(settings) {
  const normalized = normalizeSettings(settings);
  writeRawSettings(normalized);
  return normalized;
}

/**
 * Normalise an imported backup or partial record into a complete one.
 *
 * @param {unknown} raw
 * @returns {object}
 */
export function normalizeImportedSettings(raw) {
  return normalizeSettings(raw);
}

/** @returns {object} */
export function getToastsSettings() {
  return getSettings().toasts;
}

/** @returns {object} */
export function getButtonSettings() {
  return getSettings().button;
}

/** @returns {object} */
export function getShareSettings() {
  return getSettings().share;
}

/** @returns {object} */
export function getScreenshotSettings() {
  return getSettings().screenshot;
}

/**
 * Whether a known site id is enabled. Unknown ids are always disabled.
 *
 * @param {string} id
 * @returns {boolean}
 */
export function isSiteEnabled(id) {
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS.sites, id)) return false;
  return getSettings().sites[id] === true;
}

/**
 * The active language preference (`'auto'` or a supported locale).
 *
 * @returns {string}
 */
export function getLanguage() {
  return getSettings().language;
}

/**
 * The active theme preference (`'auto'`, `'light'` or `'dark'`).
 *
 * @returns {string}
 */
export function getThemePreference() {
  return getSettings().theme;
}
