import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { showToast } from '../src/ui/toast.js';

function stubSettings(value) {
  globalThis.localStorage = {
    getItem: (key) => (key === 'sst_settings_v1' ? JSON.stringify(value) : null),
    setItem() {},
    removeItem() {},
  };
}

function restoreSettings() {
  delete globalThis.localStorage;
}

test('creates one sst-toasts container with aria-live', () => {
  const { document, cleanup } = installDom();
  const toast = showToast({ title: 'A' });
  try {
    const box = document.querySelector('.sst-toasts');
    assert.equal(box.getAttribute('aria-live'), 'polite');
    assert.equal(box.classList.contains('sst-toasts--bottom-right'), true);
    assert.equal(document.querySelector('.sst-toast').getAttribute('role'), 'status');
  } finally {
    toast.dismiss();
    cleanup();
  }
});

test('a repeated key refreshes instead of stacking', () => {
  const { document, cleanup } = installDom();
  const first = showToast({ title: 'A', key: 'k' });
  try {
    showToast({ title: 'B', key: 'k' });
    assert.equal(document.querySelectorAll('.sst-toast').length, 1);
    assert.match(document.querySelector('.sst-toast').textContent, /B/);
  } finally {
    first.dismiss();
    cleanup();
  }
});

test('a same-key refresh replaces its actions', () => {
  const { document, cleanup } = installDom();
  const calls = [];
  const toast = showToast({
    title: 'First post',
    key: 'k1',
    duration: 0,
    actions: [{ label: 'Open first', onClick: () => { calls.push('first'); } }],
  });
  try {
    showToast({
      title: 'Second post',
      key: 'k1',
      duration: 0,
      actions: [{ label: 'Open second', onClick: () => { calls.push('second'); } }],
    });
    assert.equal(document.querySelectorAll('.sst-toast').length, 1);
    const buttons = document.querySelectorAll('.sst-toast__action');
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].textContent, 'Open second');
    buttons[0].click();
    assert.deepEqual(calls, ['second']);
  } finally {
    toast.dismiss();
    cleanup();
  }
});

test('a same-key refresh with no actions removes the action row', () => {
  const { document, cleanup } = installDom();
  const toast = showToast({
    title: 'With action',
    key: 'k2',
    duration: 0,
    actions: [{ label: 'Open', onClick() {} }],
  });
  try {
    assert.ok(document.querySelector('.sst-toast__actions'));
    showToast({ title: 'Without action', key: 'k2', duration: 0 });
    assert.equal(document.querySelectorAll('.sst-toast').length, 1);
    assert.equal(document.querySelector('.sst-toast__actions'), null);
  } finally {
    toast.dismiss();
    cleanup();
  }
});

test('at most three toasts stay visible', () => {
  const { document, cleanup } = installDom();
  const handles = [];
  try {
    for (let i = 0; i < 5; i += 1) handles.push(showToast({ title: `T${i}` }));
    assert.equal(document.querySelectorAll('.sst-toast').length, 3);
  } finally {
    for (const handle of handles) handle.dismiss();
    cleanup();
  }
});

test('action buttons run their handler and dismiss', () => {
  const { document, cleanup } = installDom();
  let ran = 0;
  const toast = showToast({
    title: 'A',
    actions: [{ label: 'Open', onClick: () => { ran += 1; } }],
  });
  try {
    document.querySelector('.sst-toast__action').click();
    assert.equal(ran, 1);
    assert.equal(document.querySelectorAll('.sst-toast').length, 0);
  } finally {
    toast.dismiss();
    cleanup();
  }
});

test('duration 0 keeps a toast until it is dismissed', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { document, cleanup } = installDom();
  const toast = showToast({ title: 'Sticky', duration: 0 });
  try {
    assert.equal(document.querySelector('.sst-toast__progress'), null);
    t.mock.timers.tick(10000);
    assert.equal(document.querySelectorAll('.sst-toast').length, 1);
  } finally {
    toast.dismiss();
    cleanup();
  }
});

test('a positive duration auto-dismisses when its timer fires', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { document, cleanup } = installDom();
  const toast = showToast({ title: 'Temporary', duration: 1000 });
  try {
    t.mock.timers.tick(999);
    assert.equal(document.querySelectorAll('.sst-toast').length, 1);
    t.mock.timers.tick(1);
    assert.equal(document.querySelectorAll('.sst-toast').length, 0);
  } finally {
    toast.dismiss();
    cleanup();
  }
});

test('update changes the title and message', () => {
  const { document, cleanup } = installDom();
  const toast = showToast({ title: 'Old', message: 'First', duration: 0 });
  try {
    toast.update({ title: 'New', message: 'Second' });
    assert.equal(document.querySelector('.sst-toast__title').textContent, 'New');
    const message = document.querySelector('.sst-toast__message');
    assert.equal(message.textContent, 'Second');
    assert.equal(message.hidden, false);
    toast.update({ message: '' });
    assert.equal(message.hidden, true);
  } finally {
    toast.dismiss();
    cleanup();
  }
});

test('the disabled setting returns a no-op handle and renders nothing', () => {
  stubSettings({ toasts: { enabled: false } });
  const { document, cleanup } = installDom();
  try {
    const toast = showToast({ title: 'Hidden' });
    assert.equal(document.querySelector('.sst-toasts'), null);
    assert.equal(document.querySelectorAll('.sst-toast').length, 0);
    assert.equal(typeof toast.dismiss, 'function');
    assert.equal(typeof toast.update, 'function');
    toast.dismiss();
    toast.update({ title: 'Still nothing' });
    assert.equal(document.querySelectorAll('.sst-toast').length, 0);
  } finally {
    cleanup();
    restoreSettings();
  }
});

test('every showToast syncs the container position class', () => {
  stubSettings({ toasts: { position: 'top-left' } });
  const { document, cleanup } = installDom();
  const toast = showToast({ title: 'Top left' });
  try {
    const box = document.querySelector('.sst-toasts');
    assert.equal(box.classList.contains('sst-toasts--top-left'), true);
    assert.equal(box.classList.contains('sst-toasts--bottom-right'), false);
  } finally {
    toast.dismiss();
    cleanup();
    restoreSettings();
  }
});

test('showToast does not throw without a document body', () => {
  const { document, cleanup } = installDom();
  try {
    document.body.remove();
    let handle;
    assert.doesNotThrow(() => {
      handle = showToast({ title: 'No body' });
    });
    assert.equal(typeof handle.dismiss, 'function');
    handle.dismiss();
    assert.equal(document.querySelector('.sst-toasts'), null);
  } finally {
    cleanup();
  }
});
