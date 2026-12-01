import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { getSettings } from '../src/core/settings.js';
import { on } from '../src/core/bus.js';
import {
  createField,
  createNumberInput,
  createRow,
  createSelect,
  createSwitchRow,
  createTextArea,
  createTextInput,
} from '../src/features/settings/controls.js';
import { confirmDialog } from '../src/features/settings/confirm.js';
import {
  applyImportedSettings,
  closeSettingsPanel,
  getDraft,
  getScriptVersion,
  isSettingsPanelOpen,
  openSettingsPanel,
  registerPage,
} from '../src/features/settings/panel.js';

const SETTINGS_EVENTS = [
  'settings:general',
  'settings:sites',
  'settings:button',
  'settings:sharing',
  'settings:screenshot',
  'settings:language',
  'settings:toasts',
];

let env = null;

function freshStorage(seed) {
  const store = new Map();
  if (seed !== undefined) store.set('sst_settings_v1', JSON.stringify(seed));
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  return store;
}

function setup(html = '') {
  freshStorage();
  env = installDom(html);
  return env;
}

function teardown() {
  try {
    if (env) {
      for (const button of env.document.querySelectorAll('.sst-toast__close')) button.click();
    }
  } finally {
    closeSettingsPanel();
    if (env) env.cleanup();
    env = null;
    delete globalThis.localStorage;
  }
}

function keydown(document, window, key) {
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
}

/** Mirrors the panel's own focusable selector. */
const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'a[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function focusablesIn(container) {
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR))
    .filter((node) => !node.closest('[hidden]'));
}

function pressTab(document, window, shiftKey = false) {
  document.dispatchEvent(new window.KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  }));
}

/** A pointer press/release on `target`, as a browser would dispatch it. */
function pointerClick(window, target) {
  target.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
  target.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function registerFocusPage() {
  registerPage({
    id: 'focus-traptest',
    group: 'Main',
    labelKey: 'tab.general',
    descKey: 'tab.general.desc',
    render: (body) => {
      body.appendChild(createSwitchRow({ label: 'First toggle', onChange() {} }));
      body.appendChild(createSwitchRow({ label: 'Second toggle', onChange() {} }));
      body.appendChild(createRow({
        label: 'Name',
        control: createTextInput({ label: 'Name', onChange() {} }),
      }));
    },
  });
}

function footerButton(document, text) {
  return Array.from(document.querySelectorAll('.sst-panel__footer button'))
    .find((button) => button.textContent.trim() === text);
}

function countSettingsEvents() {
  const counts = Object.fromEntries(SETTINGS_EVENTS.map((event) => [event, 0]));
  const unsubscribe = SETTINGS_EVENTS.map((event) =>
    on(event, () => {
      counts[event] += 1;
    }));
  return { counts, unsubscribe };
}

function registerGeneral(render) {
  registerPage({
    id: 'general',
    group: 'Main',
    labelKey: 'tab.general',
    descKey: 'tab.general.desc',
    render,
  });
}

function registerSites(render) {
  registerPage({
    id: 'sites',
    group: 'Main',
    labelKey: 'tab.sites',
    descKey: 'tab.sites.desc',
    render,
  });
}

test('opening before any page is registered shows an empty dialog', () => {
  setup();
  try {
    openSettingsPanel();
    const panel = document.querySelector('.sst-panel');
    assert.ok(panel);
    assert.equal(panel.getAttribute('role'), 'dialog');
    assert.equal(panel.getAttribute('aria-modal'), 'true');
    assert.ok(document.querySelector('.sst-panel__nav'));
    assert.ok(document.querySelector('.sst-panel__body'));
    assert.ok(document.querySelector('.sst-panel__search'));
    assert.ok(document.querySelector('.sst-panel__footer'));
    assert.ok(document.querySelector('.sst-panel__empty'));
    assert.equal(isSettingsPanelOpen(), true);
  } finally {
    teardown();
  }
});

test('registerPage ignores malformed pages and renders registered ones', () => {
  setup();
  try {
    registerPage({ group: 'Main', render() {} });
    registerPage({ id: 'no-render' });
    registerGeneral((body, draft) => {
      body.appendChild(createRow({
        label: 'General body',
        control: createTextInput({
          value: draft.language,
          label: 'Language',
          onChange() {},
        }),
      }));
    });

    openSettingsPanel();
    const items = document.querySelectorAll('.sst-panel__nav-item');
    assert.equal(items.length, 1);
    assert.match(items[0].textContent, /General/);
    assert.match(document.querySelector('.sst-panel__body').textContent, /General body/);

    const draft = getDraft();
    assert.deepEqual(draft, getSettings());
    draft.sites.twitter = false;
    draft.toasts.duration = 1;
    assert.equal(getSettings().sites.twitter, true);
    assert.equal(getDraft().sites.twitter, true);
    assert.equal(getDraft().toasts.duration, 4000);

    registerGeneral((body) => {
      body.appendChild(createRow({ label: 'Replaced body' }));
    });
    openSettingsPanel();
    assert.equal(document.querySelectorAll('.sst-panel__nav-item').length, 1);
    assert.match(document.querySelector('.sst-panel__body').textContent, /Replaced body/);
  } finally {
    teardown();
  }
});

test('nav groups pages in registration order and selects the requested page', () => {
  setup();
  try {
    registerPage({
      id: 'general',
      group: 'First group',
      labelKey: 'tab.general',
      render: (body) => body.appendChild(createRow({ label: 'General body' })),
    });
    registerPage({
      id: 'sites',
      group: 'Second group',
      labelKey: 'tab.sites',
      render: (body) => body.appendChild(createRow({ label: 'Sites body' })),
    });

    openSettingsPanel('sites');
    const nav = document.querySelector('.sst-panel__nav');
    assert.ok(nav.textContent.indexOf('First group') < nav.textContent.indexOf('General'));
    assert.ok(nav.textContent.indexOf('General') < nav.textContent.indexOf('Second group'));
    assert.ok(nav.textContent.indexOf('Second group') < nav.textContent.indexOf('Sites'));
    assert.match(document.querySelector('.sst-panel__body').textContent, /Sites body/);
    const active = nav.querySelector('.sst-panel__nav-item[aria-current="page"]');
    assert.equal(active.dataset.pageId, 'sites');

    nav.querySelectorAll('.sst-panel__nav-item')[0].click();
    assert.match(document.querySelector('.sst-panel__body').textContent, /General body/);
  } finally {
    teardown();
  }
});

test('Save persists the draft, emits each settings event once, closes and toasts', () => {
  setup();
  const { counts, unsubscribe } = countSettingsEvents();
  try {
    registerGeneral((body, draft) => {
      body.appendChild(createSwitchRow({
        checked: draft.enabled,
        label: 'Enabled',
        onChange: (value) => {
          draft.enabled = value;
        },
      }));
    });
    registerSites(() => {});

    openSettingsPanel('general');
    const toggle = document.querySelector('.sst-panel__body .sst-switch');
    assert.equal(toggle.getAttribute('aria-checked'), 'true');
    toggle.click();
    assert.equal(toggle.getAttribute('aria-checked'), 'false');

    footerButton(document, 'Save').click();

    assert.equal(isSettingsPanelOpen(), false);
    assert.equal(document.querySelector('.sst-panel'), null);
    assert.equal(getSettings().enabled, false);
    const toast = document.querySelector('.sst-toast--success');
    assert.ok(toast);
    assert.match(toast.querySelector('.sst-toast__title').textContent, /Settings saved/);
    for (const event of SETTINGS_EVENTS) assert.equal(counts[event], 1, event);
  } finally {
    for (const off of unsubscribe) off();
    teardown();
  }
});

test('Cancel and Escape discard the draft and leave settings untouched', () => {
  setup();
  try {
    registerGeneral((body, draft) => {
      body.appendChild(createSwitchRow({
        checked: draft.enabled,
        label: 'Enabled',
        onChange: (value) => {
          draft.enabled = value;
        },
      }));
    });

    openSettingsPanel('general');
    document.querySelector('.sst-switch').click();
    footerButton(document, 'Cancel').click();
    assert.equal(isSettingsPanelOpen(), false);
    assert.equal(getSettings().enabled, true);

    openSettingsPanel('general');
    document.querySelector('.sst-switch').click();
    keydown(document, env.window, 'Escape');
    assert.equal(isSettingsPanelOpen(), false);
    assert.equal(document.querySelector('.sst-panel'), null);
    assert.equal(getSettings().enabled, true);
  } finally {
    teardown();
  }
});

test('Tab and Shift+Tab wrap focus inside the panel dialog', () => {
  setup();
  try {
    registerFocusPage();
    openSettingsPanel('focus-traptest');

    const overlay = document.querySelector('.sst-panel');
    const dialog = document.querySelector('.sst-panel__dialog');
    const items = focusablesIn(overlay);
    assert.ok(items.length > 2, 'the panel has several focusable controls');
    const first = items[0];
    const last = items[items.length - 1];

    last.focus();
    assert.equal(document.activeElement, last);
    pressTab(document, env.window);
    assert.equal(document.activeElement, first, 'Tab from the last wraps to the first');
    assert.ok(dialog.contains(document.activeElement));

    first.focus();
    assert.equal(document.activeElement, first);
    pressTab(document, env.window, true);
    assert.equal(document.activeElement, last, 'Shift+Tab from the first wraps to the last');
    assert.ok(dialog.contains(document.activeElement));
  } finally {
    teardown();
  }
});

test('Tab from the focused overlay lands on the first control inside the dialog', () => {
  setup();
  try {
    registerFocusPage();
    openSettingsPanel('focus-traptest');

    const overlay = document.querySelector('.sst-panel');
    const dialog = document.querySelector('.sst-panel__dialog');
    const items = focusablesIn(overlay);
    const first = items[0];
    const last = items[items.length - 1];

    // The c0f59d1 edge: the overlay itself holds focus after opening.
    overlay.focus();
    assert.equal(document.activeElement, overlay);
    pressTab(document, env.window);
    assert.notEqual(document.activeElement, overlay);
    assert.equal(document.activeElement, first);
    assert.ok(dialog.contains(document.activeElement), 'focus moves inside the dialog');

    overlay.focus();
    assert.equal(document.activeElement, overlay);
    pressTab(document, env.window, true);
    assert.equal(document.activeElement, last);
    assert.ok(dialog.contains(document.activeElement), 'focus stays inside the dialog');
  } finally {
    teardown();
  }
});

test('keyboard focus never leaves the dialog across a full forward and backward cycle', () => {
  setup();
  try {
    registerFocusPage();
    openSettingsPanel('focus-traptest');

    const overlay = document.querySelector('.sst-panel');
    const dialog = document.querySelector('.sst-panel__dialog');
    const items = focusablesIn(overlay);
    const count = items.length;
    assert.ok(count > 2);

    items[0].focus();
    for (let step = 0; step < count; step += 1) {
      assert.ok(dialog.contains(document.activeElement), `forward step ${step}`);
      pressTab(document, env.window);
    }
    assert.equal(document.activeElement, items[0], 'a forward cycle returns to the first');
    assert.ok(dialog.contains(document.activeElement));

    for (let step = 0; step < count; step += 1) {
      assert.ok(dialog.contains(document.activeElement), `backward step ${step}`);
      pressTab(document, env.window, true);
    }
    assert.equal(document.activeElement, items[0], 'a backward cycle returns to the first');
    assert.ok(dialog.contains(document.activeElement));
  } finally {
    teardown();
  }
});

test('a pointer interaction outside the dialog closes the panel and releases scroll lock', () => {
  setup();
  try {
    registerFocusPage();
    openSettingsPanel('focus-traptest');

    const overlay = document.querySelector('.sst-panel');
    const dialog = document.querySelector('.sst-panel__dialog');
    assert.ok(overlay);
    assert.equal(document.documentElement.classList.contains('sst-modal-open'), true);

    // A press/release inside the dialog must not dismiss the panel.
    pointerClick(env.window, dialog);
    assert.equal(isSettingsPanelOpen(), true);
    assert.equal(document.documentElement.classList.contains('sst-modal-open'), true);

    // A press/release on the overlay (outside the dialog) does.
    pointerClick(env.window, overlay);
    assert.equal(isSettingsPanelOpen(), false);
    assert.equal(document.querySelector('.sst-panel'), null);
    assert.equal(document.documentElement.classList.contains('sst-modal-open'), false,
      'closing releases the page scroll lock');
  } finally {
    teardown();
  }
});

test('search filters rows and shows the empty state when nothing matches', () => {
  setup();
  try {
    registerGeneral((body) => {
      body.appendChild(createRow({
        label: 'Alpha option',
        control: createTextInput({ value: '', label: 'Alpha option', onChange() {} }),
      }));
      body.appendChild(createRow({
        label: 'Beta option',
        control: createTextInput({ value: '', label: 'Beta option', onChange() {} }),
      }));
    });

    openSettingsPanel('general');
    const rows = Array.from(document.querySelectorAll('.sst-panel__body .sst-row'));
    assert.equal(rows.length, 2);
    const search = document.querySelector('.sst-panel__search');
    assert.equal(search.getAttribute('placeholder'), 'Search settings');

    search.value = 'alpha';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(rows[0].hidden, false);
    assert.equal(rows[1].hidden, true);
    assert.equal(document.querySelector('.sst-panel__empty'), null);

    search.value = 'zzz';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(rows[0].hidden, true);
    assert.equal(rows[1].hidden, true);
    const empty = document.querySelector('.sst-panel__empty');
    assert.ok(empty);
    assert.match(empty.textContent, /Nothing found/);

    search.value = '';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(rows[0].hidden, false);
    assert.equal(rows[1].hidden, false);
    assert.equal(document.querySelector('.sst-panel__empty'), null);
  } finally {
    teardown();
  }
});

test('Reset asks for confirmation and restores defaults without persisting', async () => {
  setup();
  try {
    registerGeneral((body, draft) => {
      body.appendChild(createSwitchRow({
        checked: draft.enabled,
        label: 'Enabled',
        onChange: (value) => {
          draft.enabled = value;
        },
      }));
    });

    openSettingsPanel('general');
    document.querySelector('.sst-switch').click();
    assert.equal(document.querySelector('.sst-switch').getAttribute('aria-checked'), 'false');

    footerButton(document, 'Reset').click();
    const dialog = document.querySelector('.sst-confirm');
    assert.ok(dialog);
    assert.match(dialog.textContent, /Reset all settings\?/);

    document.querySelector('.sst-confirm__confirm').click();
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(isSettingsPanelOpen(), true);
    assert.equal(document.querySelector('.sst-switch').getAttribute('aria-checked'), 'true');
    assert.equal(getSettings().enabled, true);
  } finally {
    teardown();
  }
});

test('applyImportedSettings normalises, persists, emits events and closes', () => {
  setup();
  const { counts, unsubscribe } = countSettingsEvents();
  try {
    registerGeneral(() => {});
    openSettingsPanel('general');
    assert.equal(isSettingsPanelOpen(), true);

    applyImportedSettings({
      language: 'ru',
      sites: { twitter: false },
      share: { textTrim: 999999 },
    });

    const saved = getSettings();
    assert.equal(saved.language, 'ru');
    assert.equal(saved.sites.twitter, false);
    assert.equal(saved.share.textTrim, 2000);
    assert.equal(isSettingsPanelOpen(), false);
    for (const event of SETTINGS_EVENTS) assert.equal(counts[event], 1, event);
  } finally {
    for (const off of unsubscribe) off();
    teardown();
  }
});

test('closeSettingsPanel is idempotent', () => {
  setup();
  try {
    assert.doesNotThrow(() => {
      closeSettingsPanel();
      closeSettingsPanel();
    });
    assert.equal(isSettingsPanelOpen(), false);
  } finally {
    teardown();
  }
});

test('createSwitchRow toggles aria-checked and reports booleans', () => {
  setup();
  try {
    const changes = [];
    const row = createSwitchRow({
      checked: true,
      label: 'Enabled',
      hint: 'Hint text',
      onChange: (value) => changes.push(value),
    });
    document.body.appendChild(row);
    const toggle = row.querySelector('.sst-switch');
    assert.equal(toggle.getAttribute('role'), 'switch');
    assert.equal(toggle.getAttribute('aria-checked'), 'true');

    toggle.click();
    assert.equal(toggle.getAttribute('aria-checked'), 'false');
    assert.deepEqual(changes, [false]);

    toggle.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    assert.equal(toggle.getAttribute('aria-checked'), 'true');
    assert.deepEqual(changes, [false, true]);

    const label = row.querySelector('label');
    assert.ok(label);
    assert.equal(label.tagName, 'LABEL');
    label.click();
    assert.equal(toggle.getAttribute('aria-checked'), 'false');
    assert.deepEqual(changes, [false, true, false]);
    assert.ok(row.querySelector('.sst-hint'));
  } finally {
    teardown();
  }
});

test('createSwitchRow gives the switch an accessible name through its label', () => {
  setup();
  try {
    const changes = [];
    const row = createSwitchRow({
      checked: false,
      label: 'Enable sharing',
      hint: 'Hint text',
      onChange: (value) => changes.push(value),
    });
    document.body.appendChild(row);

    const toggle = row.querySelector('.sst-switch');
    const label = row.querySelector('label');
    assert.ok(toggle.id, 'the switch gets an id');
    assert.match(toggle.id, /^sst-/);

    // A `<label for>` matching the switch id names it for assistive tech.
    assert.equal(label.getAttribute('for'), toggle.id);
    const associated = document.querySelector(`label[for="${toggle.id}"]`);
    assert.ok(associated, 'the label resolves to the switch');
    assert.match(associated.textContent, /Enable sharing/);

    // Clicking the row text toggles exactly once (no double activation from
    // the associated label plus a manual forwarding listener).
    row.querySelector('.sst-row__title').click();
    assert.equal(toggle.getAttribute('aria-checked'), 'true');
    assert.deepEqual(changes, [true]);
  } finally {
    teardown();
  }
});

test('createNumberInput clamps to min/max and ignores invalid values', () => {
  setup();
  try {
    const changes = [];
    const input = createNumberInput({
      value: 5,
      min: 1,
      max: 10,
      label: 'Height',
      onChange: (value) => changes.push(value),
    });
    document.body.appendChild(input);
    assert.equal(input.type, 'number');
    assert.equal(input.getAttribute('min'), '1');
    assert.equal(input.getAttribute('max'), '10');

    input.value = '99';
    input.dispatchEvent(new env.window.Event('change', { bubbles: true }));
    assert.equal(input.value, '10');

    input.value = '-4';
    input.dispatchEvent(new env.window.Event('change', { bubbles: true }));
    assert.equal(input.value, '1');

    input.value = '';
    input.dispatchEvent(new env.window.Event('change', { bubbles: true }));

    assert.deepEqual(changes, [10, 1]);
  } finally {
    teardown();
  }
});

test('text, textarea and select controls report values and associate labels', () => {
  setup();
  try {
    const changes = [];
    const text = createTextInput({
      value: 'a',
      label: 'Text',
      placeholder: 'Type here',
      onChange: (value) => changes.push(value),
    });
    document.body.appendChild(text);
    assert.equal(text.getAttribute('placeholder'), 'Type here');
    text.value = 'b';
    text.dispatchEvent(new env.window.Event('input', { bubbles: true }));

    const area = createTextArea({
      value: 'c',
      label: 'Area',
      rows: 4,
      onChange: (value) => changes.push(value),
    });
    document.body.appendChild(area);
    assert.equal(area.rows, 4);
    area.value = 'd';
    area.dispatchEvent(new env.window.Event('input', { bubbles: true }));

    const select = createSelect({
      options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }],
      value: 'b',
      label: 'Pick',
      onChange: (value) => changes.push(value),
    });
    document.body.appendChild(select);
    assert.equal(select.value, 'b');
    select.value = 'a';
    select.dispatchEvent(new env.window.Event('change', { bubbles: true }));

    assert.deepEqual(changes, ['b', 'd', 'a']);

    const field = createField({
      label: 'Name',
      hint: 'Your name',
      control: createTextInput({ value: 'x', label: 'Name', onChange() {} }),
    });
    document.body.appendChild(field);
    const label = field.querySelector('label');
    const fieldInput = field.querySelector('input');
    assert.ok(label);
    assert.equal(label.tagName, 'LABEL');
    assert.equal(label.htmlFor, fieldInput.id);
    assert.ok(fieldInput.id);
    assert.equal(field.querySelector('.sst-hint').textContent, 'Your name');
  } finally {
    teardown();
  }
});

test('confirmDialog resolves false on Escape and on overlay click, true on confirm', async () => {
  setup('<button id="opener">Open</button>');
  try {
    const opener = document.getElementById('opener');
    opener.focus();

    let promise = confirmDialog({ title: 'Reset?', message: 'Sure?', confirmLabel: 'Yes' });
    let overlay = document.querySelector('.sst-confirm');
    assert.ok(overlay);
    assert.equal(overlay.getAttribute('role'), 'alertdialog');
    assert.equal(overlay.getAttribute('aria-modal'), 'true');
    keydown(document, env.window, 'Escape');
    assert.equal(await promise, false);
    assert.equal(document.querySelector('.sst-confirm'), null);
    assert.equal(document.activeElement, opener);

    promise = confirmDialog({ title: 'Reset?', message: 'Sure?', confirmLabel: 'Yes' });
    overlay = document.querySelector('.sst-confirm');
    overlay.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
    assert.equal(await promise, false);
    assert.equal(document.querySelector('.sst-confirm'), null);

    promise = confirmDialog({ title: 'Reset?', message: 'Sure?', confirmLabel: 'Yes' });
    document.querySelector('.sst-confirm__confirm').click();
    assert.equal(await promise, true);
    assert.equal(document.querySelector('.sst-confirm'), null);
    assert.equal(document.activeElement, opener);
  } finally {
    teardown();
  }
});

test('getScriptVersion reads GM_info and falls back to 0.1.0', () => {
  const previous = globalThis.GM_info;
  try {
    globalThis.GM_info = { script: { version: '2.5.0' } };
    assert.equal(getScriptVersion(), '2.5.0');
    delete globalThis.GM_info;
    assert.equal(getScriptVersion(), '0.1.0');
  } finally {
    if (previous === undefined) delete globalThis.GM_info;
    else globalThis.GM_info = previous;
  }
});
