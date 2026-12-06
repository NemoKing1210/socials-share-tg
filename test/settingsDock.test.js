import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  closeSettingsPanel,
  isSettingsPanelOpen,
  openSettingsPanel,
  registerPage,
} from '../src/features/settings/panel.js';
import { createSwitchRow } from '../src/features/settings/controls.js';
import { DOCK_DEFAULT } from '../src/features/settings/dock.js';

let env = null;

function setup(html = '') {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  env = installDom(html);
  return env;
}

function teardown() {
  try {
    closeSettingsPanel();
  } finally {
    if (env) env.cleanup();
    env = null;
    delete globalThis.localStorage;
  }
}

function registerGeneral() {
  registerPage({
    id: 'general',
    labelKey: 'tab.general',
    descKey: 'tab.general.desc',
    render: (body) => {
      body.appendChild(createSwitchRow({ label: 'Enabled', onChange() {} }));
    },
  });
}

function setViewport(width) {
  Object.defineProperty(env.window, 'innerWidth', {
    configurable: true,
    value: width,
  });
}

test('the settings panel opens as a right-hand dock, not a modal', () => {
  setup();
  try {
    registerGeneral();
    openSettingsPanel('general');

    const dock = document.querySelector('.sst-dock');
    const panel = document.querySelector('.sst-panel');
    assert.ok(dock, 'the dock root exists');
    assert.ok(panel, 'the rail exists');
    assert.equal(dock.querySelector('.sst-panel'), panel);

    // A complementary landmark, not a dialog: the page stays usable.
    assert.equal(panel.getAttribute('role'), 'complementary');
    assert.equal(panel.hasAttribute('aria-modal'), false);
    assert.equal(panel.getAttribute('aria-label'), 'Settings');
    assert.equal(dock.getAttribute('role'), null);
    assert.equal(isSettingsPanelOpen(), true);
  } finally {
    teardown();
  }
});

test('opening the dock shifts the page and leaves scrolling unlocked', () => {
  setup();
  try {
    setViewport(1440);
    registerGeneral();
    openSettingsPanel('general');

    const html = document.documentElement;
    assert.equal(html.classList.contains('sst-dock-open'), true);
    assert.equal(html.classList.contains('sst-modal-open'), false,
      'a dock must not lock the page scroll');
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), `${DOCK_DEFAULT}px`);
    assert.equal(html.style.getPropertyValue('--sst-dock-width'), `${DOCK_DEFAULT}px`);
  } finally {
    teardown();
  }
});

test('closing the dock removes it and restores the page shift', () => {
  setup();
  try {
    registerGeneral();
    openSettingsPanel('general');
    closeSettingsPanel();

    const html = document.documentElement;
    assert.equal(document.querySelector('.sst-dock'), null);
    assert.equal(isSettingsPanelOpen(), false);
    assert.equal(html.classList.contains('sst-dock-open'), false);
    assert.equal(html.classList.contains('sst-dock-full'), false);
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), '');
    assert.equal(html.style.getPropertyValue('--sst-dock-width'), '');
  } finally {
    teardown();
  }
});

test('a narrow window gets a full-width rail instead of a sliver of page', () => {
  setup();
  try {
    setViewport(600);
    registerGeneral();
    openSettingsPanel('general');

    const html = document.documentElement;
    assert.equal(html.classList.contains('sst-dock-full'), true);
    assert.equal(document.querySelector('.sst-dock').classList.contains('sst-dock--full'), true);
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), '0px');
  } finally {
    teardown();
  }
});

test('resizing the window switches between docked and full rail', () => {
  setup();
  try {
    setViewport(1400);
    registerGeneral();
    openSettingsPanel('general');
    assert.equal(document.documentElement.classList.contains('sst-dock-full'), false);

    setViewport(500);
    env.window.dispatchEvent(new env.window.Event('resize'));
    assert.equal(document.documentElement.classList.contains('sst-dock-full'), true);
    assert.equal(document.documentElement.style.getPropertyValue('--sst-dock-offset'), '0px');

    setViewport(1400);
    env.window.dispatchEvent(new env.window.Event('resize'));
    assert.equal(document.documentElement.classList.contains('sst-dock-full'), false);
    assert.notEqual(document.documentElement.style.getPropertyValue('--sst-dock-offset'), '0px');
  } finally {
    teardown();
  }
});

test('the dock follows the site theme on a dark page', () => {
  setup('<meta name="color-scheme" content="dark">');
  try {
    registerGeneral();
    openSettingsPanel('general');

    const dock = document.querySelector('.sst-dock');
    assert.equal(dock.classList.contains('sst-theme-dark'), true);
    assert.equal(dock.classList.contains('sst-theme-light'), false);
  } finally {
    teardown();
  }
});

test('the dock follows the site theme on a light page', () => {
  setup('<meta name="color-scheme" content="light">');
  try {
    registerGeneral();
    openSettingsPanel('general');

    const dock = document.querySelector('.sst-dock');
    assert.equal(dock.classList.contains('sst-theme-light'), true);
    assert.equal(dock.classList.contains('sst-theme-dark'), false);
  } finally {
    teardown();
  }
});

test('the confirm dialog inherits the site theme', async () => {
  setup('<meta name="color-scheme" content="dark">');
  try {
    const { confirmDialog } = await import('../src/features/settings/confirm.js');
    const promise = confirmDialog({ title: 'Reset?', confirmLabel: 'Yes' });
    const overlay = document.querySelector('.sst-confirm');
    assert.equal(overlay.classList.contains('sst-theme-dark'), true);
    document.querySelector('.sst-confirm__cancel').click();
    assert.equal(await promise, false);
  } finally {
    teardown();
  }
});

test('toasts inherit the site theme', async () => {
  setup('<meta name="color-scheme" content="dark">');
  try {
    const { showToast, resetToasts } = await import('../src/ui/toast.js');
    if (typeof resetToasts === 'function') resetToasts();
    showToast({ type: 'success', title: 'Saved', duration: 0 });
    const container = document.querySelector('.sst-toasts');
    assert.ok(container);
    assert.equal(container.classList.contains('sst-theme-dark'), true);
  } finally {
    teardown();
  }
});

test('a click on the host page leaves the dock open', () => {
  setup('<main id="page"><p>Page</p></main>');
  try {
    registerGeneral();
    openSettingsPanel('general');

    const page = document.getElementById('page');
    page.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
    assert.equal(isSettingsPanelOpen(), true);
    assert.ok(document.querySelector('.sst-dock'));
  } finally {
    teardown();
  }
});

test('Tab is not trapped inside the dock', () => {
  setup('<button id="page-button">Page</button>');
  try {
    registerGeneral();
    openSettingsPanel('general');

    const pageButton = document.getElementById('page-button');
    pageButton.focus();
    assert.equal(document.activeElement, pageButton, 'focus can sit on the page outside the dock');

    const event = new env.window.KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false, 'the dock does not own the Tab key');
  } finally {
    teardown();
  }
});

test('the close button closes the dock', () => {
  setup();
  try {
    registerGeneral();
    openSettingsPanel('general');

    const close = document.querySelector('.sst-panel__close');
    assert.ok(close);
    assert.equal(close.getAttribute('aria-label'), 'Close');
    close.click();
    assert.equal(isSettingsPanelOpen(), false);
    assert.equal(document.querySelector('.sst-dock'), null);
  } finally {
    teardown();
  }
});

test('Escape clears the search first and only then closes the dock', () => {
  setup();
  try {
    registerGeneral();
    openSettingsPanel('general');

    const search = document.querySelector('.sst-panel__search');
    search.value = 'zzz';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));

    document.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    }));
    assert.equal(isSettingsPanelOpen(), true, 'the first Escape clears the search');
    assert.equal(search.value, '');
    assert.equal(document.activeElement, search, 'focus returns to the search field');

    document.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    }));
    assert.equal(isSettingsPanelOpen(), false, 'the second Escape closes the dock');
  } finally {
    teardown();
  }
});
