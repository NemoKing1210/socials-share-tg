import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  pageTheme,
  pageThemeClass,
  resolveTheme,
  systemTheme,
  themeClass,
} from '../src/utils/theme.js';

/** Make the system colour scheme dark or light, returning a restore function. */
function stubSystemTheme(dark) {
  const original = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: dark === true });
  return () => {
    if (original === undefined) delete globalThis.matchMedia;
    else globalThis.matchMedia = original;
  };
}

test('systemTheme reads prefers-color-scheme', () => {
  const dark = stubSystemTheme(true);
  try {
    assert.equal(systemTheme(), 'dark');
  } finally {
    dark();
  }

  const light = stubSystemTheme(false);
  try {
    assert.equal(systemTheme(), 'light');
  } finally {
    light();
  }
});

test('systemTheme without matchMedia falls back to light', () => {
  const original = globalThis.matchMedia;
  try {
    delete globalThis.matchMedia;
    assert.equal(systemTheme(), 'light');
  } finally {
    if (original !== undefined) globalThis.matchMedia = original;
  }
});

test('resolveTheme honours an explicit choice and follows the system for auto', () => {
  const restore = stubSystemTheme(true);
  try {
    assert.equal(resolveTheme('light'), 'light');
    assert.equal(resolveTheme('dark'), 'dark');
    assert.equal(resolveTheme('auto'), 'dark');
    assert.equal(resolveTheme('nonsense'), 'dark');
  } finally {
    restore();
  }
});

test('themeClass maps a theme to its sst-theme class', () => {
  assert.equal(themeClass('dark'), 'sst-theme-dark');
  assert.equal(themeClass('light'), 'sst-theme-light');
});

test('pageTheme prefers the meta color-scheme', () => {
  const { cleanup } = installDom('<meta name="color-scheme" content="dark">');
  try {
    assert.equal(pageTheme(), 'dark');
  } finally {
    cleanup();
  }
});

test('pageTheme falls back to the body background luminance', () => {
  const dark = installDom();
  try {
    globalThis.getComputedStyle = () => ({ backgroundColor: 'rgb(10, 10, 10)' });
    assert.equal(pageTheme(), 'dark');
  } finally {
    dark.cleanup();
  }
});

test('pageTheme without a DOM falls back to light', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  try {
    delete globalThis.document;
    assert.equal(pageTheme(), 'light');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor);
  }
});

test('pageThemeClass maps a theme to its sst-theme class', () => {
  const { cleanup } = installDom('<meta name="color-scheme" content="dark">');
  try {
    assert.equal(pageThemeClass(), 'sst-theme-dark');
  } finally {
    cleanup();
  }

  const light = installDom('<meta name="color-scheme" content="light">');
  try {
    assert.equal(pageThemeClass(), 'sst-theme-light');
  } finally {
    light.cleanup();
  }
});
