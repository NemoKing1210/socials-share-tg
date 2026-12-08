import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHexColor, contrastForeground } from '../src/utils/color.js';
import { normalizeImportedSettings } from '../src/core/settings.js';
import { BUTTON_CUSTOM_COLOR_DEFAULT } from '../src/core/constants.js';

test('hex colours are normalised to lowercase #rrggbb', () => {
  assert.equal(normalizeHexColor('#229ED9', '#000000'), '#229ed9');
  assert.equal(normalizeHexColor('229ED9', '#000000'), '#229ed9');
  assert.equal(normalizeHexColor('#abc', '#000000'), '#aabbcc');
  assert.equal(normalizeHexColor('  #FFFFFF ', '#000000'), '#ffffff');
});

test('anything that is not a hex colour falls back', () => {
  for (const value of [null, undefined, 42, '', 'red', '#12345', '#ggg', {}, [], '#1234567']) {
    assert.equal(normalizeHexColor(value, '#229ed9'), '#229ed9', String(value));
  }
});

test('the foreground keeps the plane readable on the custom colour', () => {
  assert.equal(contrastForeground('#ffffff'), '#1f2328', 'white needs a dark glyph');
  assert.equal(contrastForeground('#f5f5f5'), '#1f2328');
  assert.equal(contrastForeground('#000000'), '#ffffff');
  assert.equal(contrastForeground('#229ed9'), '#ffffff');
  assert.equal(contrastForeground('#123456'), '#ffffff');
  assert.equal(contrastForeground('nonsense'), '#ffffff', 'a malformed colour is treated as dark');
});

test('settings normalise the custom colour and the new style', () => {
  assert.equal(
    normalizeImportedSettings({ button: { style: 'custom', customColor: '#ABC' } }).button.customColor,
    '#aabbcc',
    'a short hex from an imported backup is expanded',
  );
  assert.equal(
    normalizeImportedSettings({ button: { customColor: 'nope' } }).button.customColor,
    BUTTON_CUSTOM_COLOR_DEFAULT,
  );
  assert.equal(normalizeImportedSettings({ button: { style: 'custom' } }).button.style, 'custom');
  assert.equal(
    normalizeImportedSettings({ button: { style: 'neon' } }).button.style,
    'brand',
    'an unknown style still falls back',
  );
});
