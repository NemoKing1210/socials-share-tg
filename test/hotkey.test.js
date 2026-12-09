import test from 'node:test';
import assert from 'node:assert/strict';
import {
  comboFromEvent,
  formatHotkeyCombo,
  matchesHotkey,
  normalizeHotkeyCombo,
} from '../src/utils/hotkey.js';

/** An event-like object; the helpers never touch the DOM. */
function keyEvent(key, modifiers = {}) {
  return {
    key,
    ctrlKey: modifiers.ctrl === true,
    altKey: modifiers.alt === true,
    shiftKey: modifiers.shift === true,
    metaKey: modifiers.meta === true,
  };
}

test('a combo is stored lowercased with modifiers in a fixed order', () => {
  assert.equal(normalizeHotkeyCombo('Shift + Ctrl + K'), 'ctrl+shift+k');
  assert.equal(normalizeHotkeyCombo('ALT+META+P'), 'alt+meta+p');
});

test('a combo without Ctrl, Alt or Meta falls back', () => {
  assert.equal(normalizeHotkeyCombo('s', 'ctrl+s'), 'ctrl+s');
  assert.equal(normalizeHotkeyCombo('shift+a', 'ctrl+s'), 'ctrl+s');
  assert.equal(normalizeHotkeyCombo('ctrl+', 'ctrl+s'), 'ctrl+s');
  assert.equal(normalizeHotkeyCombo('', 'ctrl+s'), 'ctrl+s');
  assert.equal(normalizeHotkeyCombo(null, 'ctrl+s'), 'ctrl+s');
});

test('named keys are stored in a stable spelling', () => {
  assert.equal(normalizeHotkeyCombo('alt+ArrowUp'), 'alt+arrowup');
  assert.equal(normalizeHotkeyCombo('ctrl+ '), 'ctrl+space');
  assert.equal(normalizeHotkeyCombo('ctrl+Escape'), 'ctrl+escape');
});

test('comboFromEvent accepts a shortcut and rejects modifier-only presses', () => {
  assert.equal(comboFromEvent(keyEvent('s', { ctrl: true })), 'ctrl+s');
  assert.equal(comboFromEvent(keyEvent('S', { ctrl: true, shift: true })), 'ctrl+shift+s');
  assert.equal(comboFromEvent(keyEvent(' ', { alt: true })), 'alt+space');
  assert.equal(comboFromEvent(keyEvent('ArrowDown', { meta: true })), 'meta+arrowdown');
  assert.equal(comboFromEvent(keyEvent('a', { shift: true })), null);
  assert.equal(comboFromEvent(keyEvent('Control', { ctrl: true })), null);
  assert.equal(comboFromEvent(keyEvent('Shift', { ctrl: true, shift: true })), null);
});

test('matchesHotkey compares every modifier exactly', () => {
  assert.equal(matchesHotkey(keyEvent('s', { ctrl: true }), 'ctrl+s'), true);
  assert.equal(matchesHotkey(keyEvent('S', { ctrl: true }), 'ctrl+s'), true);
  assert.equal(matchesHotkey(keyEvent('s', { ctrl: true, shift: true }), 'ctrl+s'), false);
  assert.equal(matchesHotkey(keyEvent('s', { meta: true }), 'ctrl+s'), false);
  assert.equal(matchesHotkey(keyEvent('d', { ctrl: true }), 'ctrl+s'), false);
});

test('formatHotkeyCombo prints readable keycaps', () => {
  assert.equal(formatHotkeyCombo('ctrl+shift+k'), 'Ctrl + Shift + K');
  assert.equal(formatHotkeyCombo('alt+arrowup'), 'Alt + Up');
  assert.equal(formatHotkeyCombo('meta+space'), 'Meta + Space');
  assert.equal(formatHotkeyCombo('bogus'), 'Ctrl + S');
});
