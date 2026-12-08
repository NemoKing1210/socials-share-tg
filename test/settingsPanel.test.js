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

/** All focusable controls in a container, as a browser would order them. */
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
    assert.equal(panel.getAttribute('role'), 'complementary');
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

test('the dock does not trap Tab and keeps the page interactive', () => {
  setup();
  try {
    registerFocusPage();
    openSettingsPanel('focus-traptest');

    const panel = document.querySelector('.sst-panel');
    const items = focusablesIn(panel);
    assert.ok(items.length > 2, 'the panel has several focusable controls');

    // Every control in the rail is reachable in the document's own order.
    for (const item of items) {
      item.focus();
      assert.equal(document.activeElement, item);
    }

    // Tab is never intercepted, so focus can move to the page and back.
    const event = new env.window.KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
  } finally {
    teardown();
  }
});

test('a click on the host page leaves the dock open', () => {
  setup('<main id="host-page"><p>Host content</p></main>');
  try {
    registerFocusPage();
    openSettingsPanel('focus-traptest');

    const panel = document.querySelector('.sst-panel');
    assert.ok(panel);
    assert.equal(document.documentElement.classList.contains('sst-dock-open'), true);

    // A press/release inside the rail must not dismiss it.
    pointerClick(env.window, panel);
    assert.equal(isSettingsPanelOpen(), true);

    // Neither does interacting with the page the dock sits next to.
    pointerClick(env.window, document.getElementById('host-page'));
    assert.equal(isSettingsPanelOpen(), true);
    assert.ok(document.querySelector('.sst-panel'));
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
    const rows = () => Array.from(document.querySelectorAll('.sst-panel__body .sst-row'));
    assert.equal(rows().length, 2);
    const search = document.querySelector('.sst-panel__search');
    assert.equal(search.getAttribute('placeholder'), 'Search settings');

    search.value = 'alpha';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(rows()[0].hidden, false);
    assert.equal(rows()[1].hidden, true);
    assert.equal(document.querySelector('.sst-panel__empty'), null);

    search.value = 'zzz';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(rows()[0].hidden, true);
    assert.equal(rows()[1].hidden, true);
    const empty = document.querySelector('.sst-panel__empty');
    assert.ok(empty);
    assert.match(empty.textContent, /Nothing found/);
    assert.match(empty.textContent, /Try a different word/);

    search.value = '';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(rows()[0].hidden, false);
    assert.equal(rows()[1].hidden, false);
    assert.equal(document.querySelector('.sst-panel__empty'), null);
  } finally {
    teardown();
  }
});

test('search spans every settings page and groups the results by tab', () => {
  setup();
  try {
    registerGeneral((body) => {
      body.appendChild(createRow({ label: 'Alpha setting' }));
    });
    registerSites((body) => {
      body.appendChild(createRow({ label: 'Beta setting' }));
    });

    openSettingsPanel('general');
    const body = document.querySelector('.sst-panel__body');
    assert.match(body.textContent, /Alpha setting/);
    assert.doesNotMatch(body.textContent, /Beta setting/);

    const search = document.querySelector('.sst-panel__search');
    search.value = 'beta';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));

    // Both tabs are rendered as result groups, with only the matching tab open.
    // Other suites leave their own pages registered, so select ours by id.
    const group = (id) => document.querySelector(`.sst-panel__result-group[data-page-id="${id}"]`);
    assert.equal(group('general').hidden, true);
    assert.equal(group('sites').hidden, false);
    const title = group('sites').querySelector('.sst-panel__result-title');
    assert.equal(title.textContent, t('tab.sites'));

    // The result is the real, editable row, and the match is highlighted.
    const betaRow = group('sites').querySelector('.sst-row');
    assert.equal(betaRow.hidden, false);
    assert.ok(group('sites').querySelector('mark.sst-search-hit'));

    // A live count sits beside the tab and above the groups.
    const count = group('sites').querySelector('.sst-panel__result-count');
    assert.equal(count.hidden, false);
    assert.equal(count.textContent, '1');
    assert.match(
      document.querySelector('.sst-panel__search-summary').textContent,
      /^Matches: \d+$/,
    );

    // The rail steps aside while searching and comes back when cleared.
    assert.equal(document.querySelector('.sst-panel').classList.contains('sst-panel--search'), true);

    search.value = '';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(document.querySelectorAll('.sst-panel__result-group').length, 0);
    assert.equal(document.querySelector('.sst-panel').classList.contains('sst-panel--search'), false);
    assert.match(body.textContent, /Alpha setting/);
    assert.doesNotMatch(body.textContent, /Beta setting/);
  } finally {
    teardown();
  }
});

test('search finds a page by name and a card by its header', () => {
  setup();
  try {
    registerGeneral((body) => {
      body.appendChild(createRow({ label: 'Alpha setting' }));
    });
    registerSites((body) => {
      body.appendChild(createSection({ title: 'Networks', hint: 'Supported sites' }))
        .appendChild(createRow({ label: 'Beta setting' }));
    });

    openSettingsPanel('general');
    const search = document.querySelector('.sst-panel__search');

    // The tab name is part of the searchable text: every row on it matches.
    search.value = t('tab.sites');
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    const sitesGroup = () => document.querySelector('.sst-panel__result-group[data-page-id="sites"]');
    assert.equal(document.querySelector('.sst-panel__result-group[data-page-id="general"]').hidden, true);
    assert.equal(sitesGroup().hidden, false);
    assert.equal(sitesGroup().querySelector('.sst-row').hidden, false);

    // A card header match keeps the whole card, not just the heading.
    search.value = 'networks';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(sitesGroup().hidden, false);
    assert.equal(sitesGroup().querySelector('.sst-row').hidden, false);
    assert.ok(sitesGroup().querySelector('.sst-section__title mark.sst-search-hit'));
  } finally {
    teardown();
  }
});

test('picking a tab or pressing Escape leaves the cross-tab results', () => {
  setup();
  try {
    registerGeneral((body) => body.appendChild(createRow({ label: 'Alpha setting' })));
    registerSites((body) => body.appendChild(createRow({ label: 'Beta setting' })));

    openSettingsPanel('general');
    const search = document.querySelector('.sst-panel__search');
    const group = (id) => document.querySelector(`.sst-panel__result-group[data-page-id="${id}"]`);
    search.value = 'beta';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.ok(group('sites'));

    keydown(document, env.window, 'Escape');
    assert.equal(search.value, '');
    assert.equal(document.querySelectorAll('.sst-panel__result-group').length, 0);
    assert.match(document.querySelector('.sst-panel__body').textContent, /Alpha setting/);
    assert.equal(isSettingsPanelOpen(), true);

    search.value = 'beta';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    document.querySelector('.sst-panel__nav-item[data-page-id="sites"]').click();
    assert.equal(search.value, '');
    assert.equal(document.querySelectorAll('.sst-panel__result-group').length, 0);
    assert.match(document.querySelector('.sst-panel__body').textContent, /Beta setting/);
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

import { createSection } from '../src/features/settings/controls.js';
import { t } from '../src/i18n/index.js';

test('nav groups use localized group keys and the page head owns the tab title', () => {
  setup();
  try {
    registerPage({
      id: 'general',
      groupKey: 'group.main',
      labelKey: 'tab.general',
      descKey: 'tab.general.desc',
      render: (body) => body.appendChild(createRow({ label: 'General body' })),
    });
    registerPage({
      id: 'sharing',
      groupKey: 'group.publishing',
      labelKey: 'tab.sharing',
      descKey: 'tab.sharing.desc',
      render: (body) => body.appendChild(createRow({ label: 'Sharing body' })),
    });

    openSettingsPanel('general');
    const nav = document.querySelector('.sst-panel__nav');
    assert.ok(nav.textContent.includes(t('group.main')));
    assert.ok(nav.textContent.includes(t('group.publishing')));

    const head = document.querySelector('.sst-panel__page-head');
    assert.ok(head);
    assert.equal(head.querySelector('.sst-panel__page-title').textContent, t('tab.general'));
    assert.equal(head.querySelector('.sst-panel__page-desc').textContent, t('tab.general.desc'));

    document.querySelector('.sst-panel__nav-item[data-page-id="sharing"]').click();
    assert.equal(
      document.querySelector('.sst-panel__page-title').textContent,
      t('tab.sharing'),
    );
  } finally {
    teardown();
  }
});

test('a section puts its rows in a card and forwards appended children', () => {
  setup();
  try {
    const section = createSection({ title: 'Caps', hint: 'Hint' });
    const row = createRow({ label: 'Inside' });
    section.appendChild(row);

    const card = section.querySelector('.sst-section__card');
    assert.ok(card);
    assert.equal(card.contains(row), true);
    assert.equal(section.querySelector('.sst-section__title').textContent, 'Caps');

    const second = createRow({ label: 'Second' });
    section.append(second);
    assert.equal(card.contains(second), true);
  } finally {
    teardown();
  }
});

test('search collapses a card whose rows are all filtered out', () => {
  setup();
  try {
    registerPage({
      id: 'search-cards',
      labelKey: 'tab.general',
      render: (body) => {
        body.appendChild(createSection({ title: 'Alpha card' }))
          .appendChild(createRow({ label: 'Alpha option' }));
        body.appendChild(createSection({ title: 'Beta card' }))
          .appendChild(createRow({ label: 'Beta option' }));
      },
    });

    openSettingsPanel('search-cards');
    const search = document.querySelector('.sst-panel__search');
    search.value = 'alpha';
    search.dispatchEvent(new env.window.Event('input', { bubbles: true }));

    const cards = Array.from(document.querySelectorAll('.sst-section'));
    assert.equal(cards[0].hidden, false);
    assert.equal(cards[1].hidden, true);
  } finally {
    teardown();
  }
});

test('settings field controls are shielded from host skin !important rules', () => {
  setup();
  try {
    const controls = {
      text: createTextInput({ label: 'Text' }),
      number: createNumberInput({ label: 'Number' }),
      area: createTextArea({ label: 'Area' }),
      select: createSelect({ options: [{ value: 'a', label: 'A' }], label: 'Pick' }),
    };
    for (const [name, control] of Object.entries(controls)) {
      const style = control.getAttribute('style') || '';
      for (const [property, token] of [
        ['background-color', '--sst-field-bg'],
        ['border-color', '--sst-field-border'],
        ['color', '--sst-field-text'],
      ]) {
        assert.match(
          style,
          new RegExp(`${property}:\\s*var\\(${token}\\)\\s*!important`),
          `${name}: ${property} is inline !important and reads ${token}`,
        );
      }
      // The shield must not clobber the element's own declarations.
      assert.doesNotMatch(style, /(?:display|width|padding)\s*:/,
        `${name}: unrelated declarations are untouched`);
    }
  } finally {
    teardown();
  }
});

test('the settings search field is shielded from host skin !important rules', () => {
  setup();
  try {
    registerPage({ id: 'general', labelKey: 'tab.general', render() {} });
    openSettingsPanel('general');
    const search = document.querySelector('.sst-panel__search');
    assert.ok(search, 'the search field exists');
    const style = search.getAttribute('style') || '';
    for (const [property, token] of [
      ['background-color', '--sst-field-bg'],
      ['border-color', '--sst-field-border'],
      ['color', '--sst-field-text'],
    ]) {
      assert.match(style, new RegExp(`${property}:\\s*var\\(${token}\\)\\s*!important`));
    }
  } finally {
    teardown();
  }
});

test('the colour control mirrors the picker and the hex field', async () => {
  setup();
  try {
    const { createColorInput } = await import('../src/features/settings/controls.js');
    const changes = [];
    const control = createColorInput({
      value: '#abc',
      label: 'Colour',
      onChange: (value) => changes.push(value),
    });
    document.body.appendChild(control);

    const picker = control.querySelector('input[type="color"]');
    const text = control.querySelector('.sst-color__text');
    assert.equal(picker.value, '#aabbcc', 'the short hex is expanded before it reaches the picker');
    assert.equal(text.value, '#aabbcc');

    picker.value = '#123456';
    picker.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(text.value, '#123456', 'the hex field follows the picker');

    text.value = '#ff0000';
    text.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.equal(picker.value, '#ff0000', 'the picker follows the hex field');

    text.value = 'nonsense';
    text.dispatchEvent(new env.window.Event('input', { bubbles: true }));
    assert.deepEqual(changes, ['#123456', '#ff0000'], 'only valid colours are reported');

    text.dispatchEvent(new env.window.Event('blur', { bubbles: true }));
    assert.equal(text.value, '#ff0000', 'an invalid value snaps back on blur');

    // The hex field keeps its host-skin shield like every other text input.
    assert.match(text.getAttribute('style') || '', /background-color:\s*var\(--sst-field-bg\)\s*!important/);
  } finally {
    teardown();
  }
});
