import test from 'node:test';
import assert from 'node:assert/strict';
import { t, configureLocale } from '../src/i18n/index.js';
import { TRANSLATIONS } from '../src/i18n/locales/index.js';
import { SUPPORTED_LOCALES } from '../src/i18n/meta.js';
import { SUPPORTED_LANGUAGES } from '../src/core/constants.js';

test('every locale has exactly the English key set', () => {
  const en = Object.keys(TRANSLATIONS.en).sort();
  for (const locale of SUPPORTED_LOCALES) {
    assert.deepEqual(Object.keys(TRANSLATIONS[locale]).sort(), en, locale);
  }
});

test('interpolates {name} placeholders and falls back for unknown keys', () => {
  configureLocale('en');
  assert.equal(t('menu.share'), 'Send to Telegram');
  assert.equal(t('toast.imageCopied', { index: 2, total: 3 }).includes('2'), true);
  assert.equal(t('toast.imageCopied', { index: 2, total: 3 }).includes('3'), true);
  assert.equal(t('no.such.key'), 'no.such.key');
});

test('locale aliases resolve to supported locales', () => {
  assert.equal(configureLocale('pt'), 'pt-BR');
  assert.equal(configureLocale('zh'), 'zh-CN');
  assert.equal(configureLocale('en-US'), 'en');
});

test('locale list matches the language whitelist in core constants', () => {
  assert.deepEqual(SUPPORTED_LANGUAGES, ['auto', ...SUPPORTED_LOCALES]);
});

test('the settings dock keys exist in every locale', () => {
  const keys = [
    'group.main',
    'group.publishing',
    'group.system',
    'settings.width',
    'settings.widthHint',
    'settings.resize',
    'share.previewChat',
    'share.previewSample',
    'share.moveUp',
    'share.moveDown',
    'share.dragHandle',
    'share.showHints',
    'share.showHintsDesc',
    'share.addSeparator',
    'share.addSeparatorDesc',
    'share.separatorLabel',
    'share.removeSeparator',
    'menu.allHidden',
    'menu.nothingAvailable',
    'preview.open',
    'preview.title',
    'preview.note',
    'preview.loading',
    'preview.empty',
    'preview.error',
    'preview.imageAlt',
    'preview.screenshotAlt',
  ];
  for (const locale of Object.keys(TRANSLATIONS)) {
    for (const key of keys) {
      assert.equal(typeof TRANSLATIONS[locale][key], 'string', `${locale} ${key}`);
      assert.ok(TRANSLATIONS[locale][key].length > 0, `${locale} ${key} is non-empty`);
    }
  }
});

test('automatic locale falls back to English when navigator is unavailable', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    assert.equal(configureLocale('auto'), 'en');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else delete globalThis.navigator;
  }
});
