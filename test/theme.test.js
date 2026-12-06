import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { pageTheme, pageThemeClass } from '../src/utils/theme.js';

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
