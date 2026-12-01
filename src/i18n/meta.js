/**
 * Locale metadata.
 *
 * Kept literal (no imports) so the i18n layer stays free of any core
 * dependency. `SUPPORTED_LOCALES` must stay in sync with the language
 * whitelist in `core/constants.js`; a test asserts the two agree.
 */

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

/**
 * Lowercased browser language tags mapped to a supported locale.
 *
 * Covers the bare language, common region variants and the handful of tags
 * userscript users actually report; anything else falls back to English.
 */
export const LOCALE_ALIASES = Object.freeze({
  en: 'en',
  'en-us': 'en',
  'en-gb': 'en',
  'en-au': 'en',
  'en-ca': 'en',
  ru: 'ru',
  'ru-ru': 'ru',
  de: 'de',
  'de-de': 'de',
  'de-at': 'de',
  'de-ch': 'de',
  es: 'es',
  'es-es': 'es',
  'es-mx': 'es',
  'es-419': 'es',
  fr: 'fr',
  'fr-fr': 'fr',
  'fr-ca': 'fr',
  'fr-be': 'fr',
  pt: 'pt-BR',
  'pt-br': 'pt-BR',
  'pt-pt': 'pt-BR',
  zh: 'zh-CN',
  'zh-cn': 'zh-CN',
  'zh-sg': 'zh-CN',
  'zh-hans': 'zh-CN',
  'zh-tw': 'zh-CN',
  'zh-hk': 'zh-CN',
  ja: 'ja',
  'ja-jp': 'ja',
  ko: 'ko',
  'ko-kr': 'ko',
  pl: 'pl',
  'pl-pl': 'pl',
});

/** Native display name for each supported locale. */
export const LOCALE_NATIVE_NAMES = Object.freeze({
  en: 'English',
  ru: 'Русский',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  'pt-BR': 'Português (Brasil)',
  'zh-CN': '中文（简体）',
  ja: '日本語',
  ko: '한국어',
  pl: 'Polski',
});
