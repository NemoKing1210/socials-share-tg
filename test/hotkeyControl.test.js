import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { t } from '../src/i18n/index.js';
import { createHotkeyInput } from '../src/features/settings/controls.js';

function setup() {
  const env = installDom('<div id="root"></div>');
  const changes = [];
  const control = createHotkeyInput({
    value: 'ctrl+s',
    defaultValue: 'ctrl+s',
    label: 'Shortcut',
    onChange: (value) => changes.push(value),
  });
  env.document.body.appendChild(control);
  return {
    ...env,
    changes,
    control,
    valueButton: control.querySelector('.sst-hotkey__value'),
    resetButton: control.querySelector('.sst-hotkey__reset'),
  };
}

function press(env, init) {
  const event = new env.window.KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  env.window.dispatchEvent(event);
  return event;
}

test('the control shows the combo and records a new one', () => {
  const env = setup();
  try {
    assert.equal(env.valueButton.textContent, 'Ctrl + S');
    env.valueButton.click();
    assert.equal(env.valueButton.textContent, t('hotkey.recording'));
    assert.equal(env.valueButton.classList.contains('sst-hotkey__value--recording'), true);

    const event = press(env, { key: 'K', ctrlKey: true, altKey: true });
    assert.equal(event.defaultPrevented, true, 'the panel does not close on the recorded key');
    assert.deepEqual(env.changes, ['ctrl+alt+k']);
    assert.equal(env.valueButton.textContent, 'Ctrl + Alt + K');
    assert.equal(env.valueButton.classList.contains('sst-hotkey__value--recording'), false);
  } finally {
    env.cleanup();
  }
});

test('a combination without Ctrl, Alt or Meta stays in recording mode', () => {
  const env = setup();
  try {
    env.valueButton.click();
    press(env, { key: 'K', shiftKey: true });
    press(env, { key: 'Control', ctrlKey: true });
    assert.deepEqual(env.changes, []);
    assert.equal(env.valueButton.textContent, t('hotkey.recording'));
  } finally {
    env.cleanup();
  }
});

test('Escape cancels recording and keeps the previous combo', () => {
  const env = setup();
  try {
    env.valueButton.click();
    press(env, { key: 'Escape' });
    assert.deepEqual(env.changes, []);
    assert.equal(env.valueButton.textContent, 'Ctrl + S');
  } finally {
    env.cleanup();
  }
});

test('the reset control restores the default combo', () => {
  const env = setup();
  try {
    env.resetButton.click();
    assert.deepEqual(env.changes, ['ctrl+s']);
    assert.equal(env.valueButton.textContent, 'Ctrl + S');
  } finally {
    env.cleanup();
  }
});

test('blur cancels a recording session', () => {
  const env = setup();
  try {
    env.valueButton.focus();
    env.valueButton.click();
    env.valueButton.blur();
    assert.deepEqual(env.changes, []);
    assert.equal(env.valueButton.textContent, 'Ctrl + S');
  } finally {
    env.cleanup();
  }
});
