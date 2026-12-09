/**
 * Hotkey parsing and matching.
 *
 * A combo is stored as one canonical string: modifiers in a fixed order
 * (`ctrl`, `alt`, `shift`, `meta`) followed by one key, joined with `+` —
 * for example `ctrl+s`. The representation is plain data, so it can live in
 * the settings record and round-trip through storage unchanged.
 *
 * Every function is total: malformed input yields the fallback combo or
 * `null`, never a throw. The module imports nothing so `core` can use it
 * without risking an import cycle.
 */

/** The shortcut used until the user records another one. */
export const DEFAULT_HOTKEY_COMBO = 'ctrl+s';

/** Modifier tokens, in canonical order. */
const MODIFIERS = ['ctrl', 'alt', 'shift', 'meta'];

/** `KeyboardEvent.key` values that are modifiers, never a shortcut key. */
const MODIFIER_EVENT_KEYS = new Set([
  'Control',
  'Alt',
  'Shift',
  'Meta',
  'OS',
  'AltGraph',
  'CapsLock',
  'Fn',
  'FnLock',
  'Hyper',
  'Super',
  'Symbol',
  'SymbolLock',
]);

/** Named keys accepted as the final key of a combo. */
const NAMED_KEYS = new Set([
  'enter',
  'tab',
  'escape',
  'backspace',
  'delete',
  'insert',
  'home',
  'end',
  'pageup',
  'pagedown',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'space',
  'plus',
  ...Array.from({ length: 12 }, (_, index) => `f${index + 1}`),
]);

/** Common spellings mapped to the canonical key name. */
const KEY_ALIASES = Object.freeze({
  esc: 'escape',
  spacebar: 'space',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  del: 'delete',
});

/** Readable labels for keycaps. */
const KEY_LABELS = Object.freeze({
  ctrl: 'Ctrl',
  alt: 'Alt',
  shift: 'Shift',
  meta: 'Meta',
  space: 'Space',
  plus: 'Plus',
  enter: 'Enter',
  tab: 'Tab',
  escape: 'Esc',
  backspace: 'Backspace',
  delete: 'Delete',
  insert: 'Insert',
  home: 'Home',
  end: 'End',
  pageup: 'Page Up',
  pagedown: 'Page Down',
  arrowup: 'Up',
  arrowdown: 'Down',
  arrowleft: 'Left',
  arrowright: 'Right',
});

/**
 * Canonical form of one key token, or `''` when it cannot be a combo key.
 *
 * @param {unknown} raw
 * @returns {string}
 */
function canonicalKey(raw) {
  if (typeof raw !== 'string' || raw === '') return '';
  if (raw === ' ') return 'space';
  const value = raw.trim();
  if (value === '') return '';
  const lower = value.toLowerCase();
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower];
  if (NAMED_KEYS.has(lower)) return lower;
  if (lower === '+') return 'plus';
  if (lower.length === 1) return lower;
  return '';
}

/**
 * Parse a combo string into its parts, or `null` when it is not a usable
 * shortcut. A shortcut must carry Ctrl, Alt or Meta: Shift alone is just
 * typing (Shift+A is `a`).
 *
 * @param {unknown} value
 * @returns {{ ctrl: boolean, alt: boolean, shift: boolean, meta: boolean, key: string }|null}
 */
function parseCombo(value) {
  if (typeof value !== 'string') return null;
  const parts = value.split('+');
  if (!parts.length) return null;

  const key = canonicalKey(parts[parts.length - 1]);
  if (!key || MODIFIERS.includes(key)) return null;

  const flags = { ctrl: false, alt: false, shift: false, meta: false };
  for (const part of parts.slice(0, -1)) {
    const token = part.trim().toLowerCase();
    if (!MODIFIERS.includes(token)) continue;
    flags[token] = true;
  }
  if (!flags.ctrl && !flags.alt && !flags.meta) return null;
  return { ...flags, key };
}

/**
 * Serialise parsed parts into the canonical combo string.
 *
 * @param {{ ctrl: boolean, alt: boolean, shift: boolean, meta: boolean, key: string }} parts
 * @returns {string}
 */
function serialize(parts) {
  const tokens = MODIFIERS.filter((name) => parts[name] === true);
  tokens.push(parts.key);
  return tokens.join('+');
}

/**
 * Normalise any stored or typed value into a valid combo string.
 *
 * @param {unknown} value
 * @param {string} [fallback] combo used for unusable input
 * @returns {string}
 */
export function normalizeHotkeyCombo(value, fallback = DEFAULT_HOTKEY_COMBO) {
  const parsed = parseCombo(value);
  if (parsed) return serialize(parsed);
  const fallbackParsed = parseCombo(fallback) ?? parseCombo(DEFAULT_HOTKEY_COMBO);
  return serialize(fallbackParsed);
}

/**
 * Build a combo from a keyboard event, or `null` when the press is not a
 * usable shortcut (a modifier alone, or Shift with no Ctrl/Alt/Meta).
 *
 * @param {KeyboardEvent|{ key?: unknown, ctrlKey?: boolean, altKey?: boolean, shiftKey?: boolean, metaKey?: boolean }} event
 * @returns {string|null}
 */
export function comboFromEvent(event) {
  if (!event || typeof event !== 'object') return null;
  if (typeof event.key !== 'string' || MODIFIER_EVENT_KEYS.has(event.key)) return null;
  const key = canonicalKey(event.key);
  if (!key || MODIFIERS.includes(key)) return null;
  const parts = {
    ctrl: event.ctrlKey === true,
    alt: event.altKey === true,
    shift: event.shiftKey === true,
    meta: event.metaKey === true,
    key,
  };
  if (!parts.ctrl && !parts.alt && !parts.meta) return null;
  return serialize(parts);
}

/**
 * Whether an event presses exactly the stored combo.
 *
 * @param {KeyboardEvent|{ key?: unknown, ctrlKey?: boolean, altKey?: boolean, shiftKey?: boolean, metaKey?: boolean }} event
 * @param {unknown} combo
 * @returns {boolean}
 */
export function matchesHotkey(event, combo) {
  const parsed = parseCombo(combo);
  if (!parsed || !event || typeof event !== 'object') return false;
  const key = canonicalKey(event.key);
  if (!key || key !== parsed.key) return false;
  return parsed.ctrl === (event.ctrlKey === true)
    && parsed.alt === (event.altKey === true)
    && parsed.shift === (event.shiftKey === true)
    && parsed.meta === (event.metaKey === true);
}

/**
 * Render a combo for display, such as `Ctrl + Shift + K`.
 *
 * @param {unknown} combo
 * @returns {string}
 */
export function formatHotkeyCombo(combo) {
  const parsed = parseCombo(combo) ?? parseCombo(DEFAULT_HOTKEY_COMBO);
  const tokens = MODIFIERS.filter((name) => parsed[name] === true);
  tokens.push(parsed.key);
  return tokens
    .map((token) => KEY_LABELS[token] ?? token.toUpperCase())
    .join(' + ');
}
