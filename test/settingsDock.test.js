import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  closeSettingsPanel,
  isSettingsPanelOpen,
  openSettingsPanel,
  refreshSettingsTheme,
  registerPage,
} from '../src/features/settings/panel.js';
import { createSelect, createSwitchRow } from '../src/features/settings/controls.js';
import { DOCK_DEFAULT, DOCK_MAX, DOCK_MIN } from '../src/features/settings/dock.js';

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

/** Make `auto` resolve to `dark` or `light`, returning a restore function. */
function stubSystemTheme(dark) {
  const original = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: dark === true });
  return () => {
    if (original === undefined) delete globalThis.matchMedia;
    else globalThis.matchMedia = original;
  };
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

test('the dock follows the system theme in auto, not the site', () => {
  setup('<meta name="color-scheme" content="light">');
  const restoreTheme = stubSystemTheme(true);
  try {
    registerGeneral();
    openSettingsPanel('general');

    const dock = document.querySelector('.sst-dock');
    assert.equal(dock.classList.contains('sst-theme-dark'), true);
    assert.equal(dock.classList.contains('sst-theme-light'), false);
  } finally {
    teardown();
    restoreTheme();
  }
});

test('the dock stays light when the system is light, even on a dark page', () => {
  setup('<meta name="color-scheme" content="dark">');
  const restoreTheme = stubSystemTheme(false);
  try {
    registerGeneral();
    openSettingsPanel('general');

    const dock = document.querySelector('.sst-dock');
    assert.equal(dock.classList.contains('sst-theme-light'), true);
    assert.equal(dock.classList.contains('sst-theme-dark'), false);
  } finally {
    teardown();
    restoreTheme();
  }
});

test('changing the theme row previews it on the open dock', () => {
  setup();
  const restoreTheme = stubSystemTheme(false);
  try {
    registerPage({
      id: 'theme',
      render: (body, draft) => {
        body.appendChild(createSelect({
          options: [
            { value: 'auto', label: 'Auto' },
            { value: 'dark', label: 'Dark' },
          ],
          value: draft.theme,
          label: 'Theme',
          onChange: (value) => {
            draft.theme = value;
            refreshSettingsTheme();
          },
        }));
      },
    });
    openSettingsPanel('theme');

    const dock = document.querySelector('.sst-dock');
    assert.equal(dock.classList.contains('sst-theme-light'), true);

    const select = document.querySelector('.sst-dock select');
    select.value = 'dark';
    select.dispatchEvent(new env.window.Event('change', { bubbles: true }));

    assert.equal(dock.classList.contains('sst-theme-dark'), true);
    assert.equal(dock.classList.contains('sst-theme-light'), false);
  } finally {
    teardown();
    restoreTheme();
  }
});

test('the confirm dialog follows the system theme in auto', async () => {
  setup('<meta name="color-scheme" content="light">');
  const restoreTheme = stubSystemTheme(true);
  try {
    const { confirmDialog } = await import('../src/features/settings/confirm.js');
    const promise = confirmDialog({ title: 'Reset?', confirmLabel: 'Yes' });
    const overlay = document.querySelector('.sst-confirm');
    assert.equal(overlay.classList.contains('sst-theme-dark'), true);
    document.querySelector('.sst-confirm__cancel').click();
    assert.equal(await promise, false);
  } finally {
    teardown();
    restoreTheme();
  }
});

test('toasts follow the system theme in auto', async () => {
  setup('<meta name="color-scheme" content="light">');
  const restoreTheme = stubSystemTheme(true);
  try {
    const { showToast, resetToasts } = await import('../src/ui/toast.js');
    if (typeof resetToasts === 'function') resetToasts();
    showToast({ type: 'success', title: 'Saved', duration: 0 });
    const container = document.querySelector('.sst-toasts');
    assert.ok(container);
    assert.equal(container.classList.contains('sst-theme-dark'), true);
  } finally {
    teardown();
    restoreTheme();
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

test('the dock opens at the stored width', () => {
  setup();
  try {
    globalThis.localStorage.setItem('sst_settings_v1', JSON.stringify({ panel: { width: 900 } }));
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');

    const html = document.documentElement;
    assert.equal(html.style.getPropertyValue('--sst-dock-width'), '900px');
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), '900px');
    const resizer = document.querySelector('.sst-panel__resizer');
    assert.equal(resizer.getAttribute('aria-valuenow'), '900');
  } finally {
    teardown();
  }
});

test('the resizer exposes slider semantics and its bounds', () => {
  setup();
  try {
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');

    const resizer = document.querySelector('.sst-panel__resizer');
    assert.equal(resizer.getAttribute('role'), 'separator');
    assert.equal(resizer.getAttribute('aria-orientation'), 'vertical');
    assert.equal(resizer.getAttribute('aria-label'), 'Resize settings panel');
    assert.equal(resizer.getAttribute('aria-valuemin'), String(DOCK_MIN));
    assert.equal(resizer.getAttribute('aria-valuemax'), String(DOCK_MAX));
    assert.equal(resizer.getAttribute('aria-valuenow'), String(DOCK_DEFAULT));
    assert.equal(resizer.tabIndex, 0);
  } finally {
    teardown();
  }
});

test('dragging the left edge resizes the rail and the page shift', () => {
  setup();
  try {
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');
    const html = document.documentElement;
    const resizer = document.querySelector('.sst-panel__resizer');

    resizer.dispatchEvent(new env.window.MouseEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 880,
    }));
    assert.equal(html.classList.contains('sst-dock-resizing'), true);

    document.dispatchEvent(new env.window.MouseEvent('pointermove', {
      bubbles: true, clientX: 880,
    }));
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), '720px');

    document.dispatchEvent(new env.window.MouseEvent('pointermove', {
      bubbles: true, clientX: 1000,
    }));
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), '600px');
    assert.equal(resizer.getAttribute('aria-valuenow'), '600');

    document.dispatchEvent(new env.window.MouseEvent('pointerup', { bubbles: true }));
    assert.equal(html.classList.contains('sst-dock-resizing'), false);
  } finally {
    teardown();
  }
});

test('dragging past a bound clamps to it', () => {
  setup();
  try {
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');
    const resizer = document.querySelector('.sst-panel__resizer');
    resizer.dispatchEvent(new env.window.MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    document.dispatchEvent(new env.window.MouseEvent('pointermove', { bubbles: true, clientX: -400 }));
    assert.equal(resizer.getAttribute('aria-valuenow'), String(DOCK_MAX));
    document.dispatchEvent(new env.window.MouseEvent('pointerup', { bubbles: true }));
  } finally {
    teardown();
  }
});

test('the keyboard resizes, jumps and resets the width', () => {
  setup();
  try {
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');
    const html = document.documentElement;
    const resizer = document.querySelector('.sst-panel__resizer');
    const key = (name, shiftKey = false) => resizer.dispatchEvent(
      new env.window.KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true }),
    );

    key('ArrowLeft');
    assert.equal(resizer.getAttribute('aria-valuenow'), '744');
    key('ArrowRight');
    assert.equal(resizer.getAttribute('aria-valuenow'), '720');
    key('ArrowLeft', true);
    assert.equal(resizer.getAttribute('aria-valuenow'), '816');
    key('Home');
    assert.equal(resizer.getAttribute('aria-valuenow'), String(DOCK_MIN));
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), DOCK_MIN + 'px');
    key('End');
    assert.equal(resizer.getAttribute('aria-valuenow'), String(DOCK_MAX));
    // The chosen width is 1200; the 1600px window caps the render at 1040.
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), '1040px');

    resizer.dispatchEvent(new env.window.MouseEvent('dblclick', { bubbles: true }));
    assert.equal(resizer.getAttribute('aria-valuenow'), String(DOCK_DEFAULT));
  } finally {
    teardown();
  }
});

test('Cancel and Escape discard a dragged width; Save persists it', () => {
  setup();
  try {
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');
    const resizer = document.querySelector('.sst-panel__resizer');

    resizer.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'ArrowRight', bubbles: true, cancelable: true,
    }));
    document.querySelector('.sst-panel__footer .sst-btn--ghost').click();

    openSettingsPanel('general');
    assert.equal(
      document.querySelector('.sst-panel__resizer').getAttribute('aria-valuenow'),
      String(DOCK_DEFAULT),
    );

    document.querySelector('.sst-panel__resizer').dispatchEvent(
      new env.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );
    document.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }));
    openSettingsPanel('general');
    assert.equal(
      document.querySelector('.sst-panel__resizer').getAttribute('aria-valuenow'),
      String(DOCK_DEFAULT),
      'Escape must not persist the dragged width',
    );

    openSettingsPanel('general');
    document.querySelector('.sst-panel__resizer').dispatchEvent(
      new env.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );
    document.querySelector('.sst-panel__footer .sst-btn--primary').click();
    assert.equal(JSON.parse(globalThis.localStorage.getItem('sst_settings_v1')).panel.width, 696);

    openSettingsPanel('general');
    assert.equal(
      document.querySelector('.sst-panel__resizer').getAttribute('aria-valuenow'),
      '696',
    );
  } finally {
    teardown();
  }
});

test('the footer Reset restores the default width immediately', async () => {
  setup();
  try {
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');
    const resizer = document.querySelector('.sst-panel__resizer');
    resizer.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'ArrowRight', bubbles: true, cancelable: true,
    }));
    assert.equal(document.documentElement.style.getPropertyValue('--sst-dock-offset'), '696px');

    document.querySelector('.sst-panel__footer .sst-btn--danger').click();
    document.querySelector('.sst-confirm__confirm').click();
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(resizer.getAttribute('aria-valuenow'), String(DOCK_DEFAULT));
    assert.equal(
      document.documentElement.style.getPropertyValue('--sst-dock-offset'),
      DOCK_DEFAULT + 'px',
    );
  } finally {
    teardown();
  }
});

test('a full rail hides the resizer and keeps the chosen width', () => {
  setup();
  try {
    setViewport(800);
    registerGeneral();
    openSettingsPanel('general');

    const html = document.documentElement;
    const resizer = document.querySelector('.sst-panel__resizer');
    assert.equal(resizer.hidden, true);
    assert.equal(html.classList.contains('sst-dock-full'), true);
    assert.equal(html.style.getPropertyValue('--sst-dock-offset'), '0px');
    assert.equal(html.style.getPropertyValue('--sst-dock-width'), '');
  } finally {
    teardown();
  }
});

test('the Backup tab reset restores and applies the default width', async () => {
  setup();
  try {
    setViewport(1600);
    const { renderBackup } = await import('../src/features/settings/tabs/backup.js');
    registerPage({ id: 'backup', labelKey: 'tab.backup', render: renderBackup });
    openSettingsPanel('backup');
    const resizer = document.querySelector('.sst-panel__resizer');
    resizer.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'ArrowRight', bubbles: true, cancelable: true,
    }));
    assert.equal(document.documentElement.style.getPropertyValue('--sst-dock-offset'), '696px');

    const resetButton = Array.from(document.querySelectorAll('.sst-panel__body button'))
      .find((button) => button.textContent.trim() === 'Reset all settings');
    assert.ok(resetButton);
    resetButton.click();
    document.querySelector('.sst-confirm__confirm').click();
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(resizer.getAttribute('aria-valuenow'), String(DOCK_DEFAULT));
    assert.equal(
      document.documentElement.style.getPropertyValue('--sst-dock-offset'),
      DOCK_DEFAULT + 'px',
    );
  } finally {
    teardown();
  }
});

test('a host that throws on setPointerCapture cannot break dragging', () => {
  setup();
  try {
    setViewport(1600);
    registerGeneral();
    openSettingsPanel('general');
    const resizer = document.querySelector('.sst-panel__resizer');
    resizer.setPointerCapture = () => { throw new Error('unsupported'); };

    assert.doesNotThrow(() => {
      resizer.dispatchEvent(new env.window.MouseEvent('pointerdown', {
        bubbles: true, button: 0, clientX: 880,
      }));
      document.dispatchEvent(new env.window.MouseEvent('pointermove', {
        bubbles: true, clientX: 1000,
      }));
      document.dispatchEvent(new env.window.MouseEvent('pointerup', { bubbles: true }));
    });
    assert.equal(document.documentElement.style.getPropertyValue('--sst-dock-offset'), '600px');
  } finally {
    teardown();
  }
});

test('a stored width the window cannot fit renders capped but stays in the draft', () => {
  setup();
  try {
    localStorage.setItem('sst_settings_v1', JSON.stringify({ panel: { width: 1200 } }));
    setViewport(1000);
    registerGeneral();
    openSettingsPanel('general');

    const resizer = document.querySelector('.sst-panel__resizer');
    // 65% of 1000 px is 650 px rendered, while the stored width is untouched.
    assert.equal(document.documentElement.style.getPropertyValue('--sst-dock-width'), '650px');
    assert.equal(document.documentElement.style.getPropertyValue('--sst-dock-offset'), '650px');
    assert.equal(resizer.getAttribute('aria-valuenow'), '1200');

    // Widening the window restores the chosen width without a write.
    setViewport(2000);
    env.window.dispatchEvent(new env.window.Event('resize'));
    assert.equal(document.documentElement.style.getPropertyValue('--sst-dock-width'), '1200px');
    assert.equal(resizer.getAttribute('aria-valuenow'), '1200');
  } finally {
    teardown();
  }
});
