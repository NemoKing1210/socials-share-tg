/**
 * Internationalisation.
 *
 * `configureLocale` resolves a preference (a supported locale id, a language
 * tag or `'auto'`) to a supported locale. `t` looks the key up in the active
 * locale, then in English, then returns the key itself. Interpolation replaces
 * every `{name}` occurrence with `String(value)` and leaves unknown
 * placeholders untouched.
 *
 * This module depends only on `./meta.js` and `./locales/`; it never imports
 * from `core`, `sites`, `features` or `ui`.
 */
import { LOCALE_ALIASES, SUPPORTED_LOCALES } from './meta.js';
import { TRANSLATIONS } from './locales/index.js';

export { LOCALE_ALIASES, LOCALE_NATIVE_NAMES, SUPPORTED_LOCALES } from './meta.js';

/** Locale used when nothing better is known. */
const FALLBACK_LOCALE = 'en';

/** Currently active locale id. */
let activeLocale = FALLBACK_LOCALE;

/**
 * Normalise a language tag or locale id for lookup.
 *
 * @param {unknown} value
 * @returns {string}
 */
function normalizeTag(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase().replace(/_/g, '-');
}

/**
 * Map a normalised tag to a supported locale, or `null`.
 *
 * @param {string} tag
 * @returns {string|null}
 */
function resolveTag(tag) {
  if (!tag) return null;
  if (Object.prototype.hasOwnProperty.call(LOCALE_ALIASES, tag)) {
    return LOCALE_ALIASES[tag];
  }
  const base = tag.split('-')[0];
  if (Object.prototype.hasOwnProperty.call(LOCALE_ALIASES, base)) {
    return LOCALE_ALIASES[base];
  }
  return null;
}

/**
 * The `navigator` global, or `null` when it is unavailable (e.g. in tests).
 *
 * @returns {Navigator|null}
 */
function getNavigator() {
  try {
    return typeof navigator === 'undefined' || !navigator ? null : navigator;
  } catch {
    return null;
  }
}

/**
 * Resolve `'auto'` from the browser's language preferences.
 *
 * @returns {string}
 */
function detectBrowserLocale() {
  const nav = getNavigator();
  if (!nav) return FALLBACK_LOCALE;
  const tags = [];
  if (Array.isArray(nav.languages)) tags.push(...nav.languages);
  if (typeof nav.language === 'string') tags.push(nav.language);
  for (const tag of tags) {
    const locale = resolveTag(normalizeTag(tag));
    if (locale) return locale;
  }
  return FALLBACK_LOCALE;
}

/**
 * Resolve a preference to a supported locale and make it active.
 *
 * @param {string} [preference] locale id, language tag, or `'auto'`
 * @returns {string} the active locale id
 */
export function configureLocale(preference = 'auto') {
  const tag = normalizeTag(preference);
  if (!tag || tag === 'auto') {
    activeLocale = detectBrowserLocale();
  } else {
    activeLocale = resolveTag(tag) || FALLBACK_LOCALE;
  }
  return activeLocale;
}

/**
 * The active locale id.
 *
 * @returns {string}
 */
export function getLocale() {
  return activeLocale;
}

/**
 * Replace every `{name}` placeholder for the supplied variables.
 *
 * @param {string} template
 * @param {Record<string, unknown>} vars
 * @returns {string}
 */
function interpolate(template, vars) {
  if (!vars || typeof vars !== 'object') return template;
  let result = template;
  for (const name of Object.keys(vars)) {
    const token = `{${name}}`;
    if (result.includes(token)) result = result.split(token).join(String(vars[name]));
  }
  return result;
}

/**
 * Translate a key in the active locale, falling back to English and then to
 * the key itself.
 *
 * @param {string} key
 * @param {Record<string, unknown>} [vars]
 * @returns {string}
 */
export function t(key, vars = {}) {
  const table = TRANSLATIONS[activeLocale] || TRANSLATIONS[FALLBACK_LOCALE];
  let value = table[key];
  if (value === undefined) value = TRANSLATIONS[FALLBACK_LOCALE][key];
  if (value === undefined) return key;
  return interpolate(value, vars);
}
