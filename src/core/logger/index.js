/**
 * Structured diagnostics for Social Share for Telegram.
 *
 * Every failure carries a stable `SST-####` code and the module that raised
 * it. The logger is silent until `configureLogger(true)`; while it is off no
 * console call is made and no entry is stored.
 */
import { LOG_MAX_ENTRIES } from '../constants.js';
import { sanitize } from './sanitize.js';

export const Codes = Object.freeze({
  /** A bus listener threw while handling an event. */
  BUS_LISTENER: 'SST-1001',
  /** Reading settings from storage failed or returned invalid JSON. */
  SETTINGS_LOAD: 'SST-1002',
  /** Persisting settings to storage failed. */
  SETTINGS_PERSIST: 'SST-1003',
  /** No site adapter matched, or resolution failed. */
  SITE_RESOLVE: 'SST-1004',
  /** A site adapter's selector query failed. */
  SITE_SELECTOR: 'SST-1005',
  /** The share button could not be mounted. */
  BUTTON_MOUNT: 'SST-1006',
  /** The share menu could not be opened. */
  MENU_OPEN: 'SST-1007',
  /** Building the share payload failed. */
  SHARE_BUILD: 'SST-1008',
  /** Opening Telegram failed. */
  SHARE_OPEN: 'SST-1009',
  /** Writing to the clipboard failed. */
  CLIPBOARD_WRITE: 'SST-1010',
  /** Preparing a post for capture failed. */
  CAPTURE_PREPARE: 'SST-1011',
  /** Rasterising a post failed. */
  CAPTURE_RENDER: 'SST-1012',
  /** Proxying an image failed. */
  CAPTURE_PROXY: 'SST-1013',
  /** Saving from the settings panel failed. */
  PANEL_SAVE: 'SST-1014',
  /** Importing a settings backup failed. */
  PANEL_IMPORT: 'SST-1015',
  /** Handling the keyboard shortcut failed. */
  HOTKEY: 'SST-1016',
});

const LEVELS = ['debug', 'info', 'warn', 'error'];

let enabled = false;
let entries = [];

/**
 * Enable or disable diagnostics. Toggling resets the ring buffer so a stale
 * run never bleeds into the next one.
 *
 * @param {boolean} nextEnabled
 */
export function configureLogger(nextEnabled) {
  const next = Boolean(nextEnabled);
  if (next === enabled) return;
  enabled = next;
  entries = [];
}

/**
 * @param {string} level
 * @param {unknown} scope
 * @param {unknown} code
 * @param {unknown} message
 * @param {unknown} detail
 */
function print(level, scope, code, message, detail) {
  try {
    if (typeof console === 'undefined') return;
    const method = console[level];
    if (typeof method !== 'function') return;
    const line = `[SST] ${String(level).toUpperCase()} ${scope} ${code} ${message}`;
    if (detail === undefined) method.call(console, line);
    else method.call(console, line, detail);
  } catch {
    // A console the page has replaced must never break the failing operation.
  }
}

/**
 * @param {string} level
 * @param {unknown} scope
 * @param {unknown} code
 * @param {unknown} message
 * @param {unknown} detail
 */
function write(level, scope, code, message, detail) {
  if (!enabled) return;
  try {
    const text = typeof message === 'string' ? message : String(message);
    const entry = {
      time: new Date().toISOString(),
      level,
      scope,
      code: code === undefined ? null : code,
      message: sanitize(text),
      detail: detail === undefined ? undefined : sanitize(detail),
    };
    entries.push(entry);
    if (entries.length > LOG_MAX_ENTRIES) entries.shift();
    print(level, scope, entry.code, entry.message, entry.detail);
  } catch {
    // Diagnostics must never throw out of the code that is reporting a failure.
  }
}

/**
 * Bind a module name to the log helpers used across the codebase.
 *
 * @param {string} scope
 * @returns {{ debug: Function, info: Function, warn: Function, error: Function }}
 */
export function createLogger(scope) {
  const logger = {};
  for (const level of LEVELS) {
    logger[level] = (code, message, detail) => write(level, scope, code, message, detail);
  }
  return Object.freeze(logger);
}

/** @returns {Array<object>} a copy of the current ring buffer */
export function getLogEntries() {
  return entries.slice();
}

/** @returns {string} one line per buffered entry, ready to paste into a report */
export function getLogText() {
  try {
    return entries
      .map((entry) => {
        const detail = entry.detail === undefined ? '' : ` ${JSON.stringify(entry.detail)}`;
        return `${entry.time} ${String(entry.level).toUpperCase()} ${entry.scope} ${entry.code} ${entry.message}${detail}`;
      })
      .join('\n');
  } catch {
    return '';
  }
}
