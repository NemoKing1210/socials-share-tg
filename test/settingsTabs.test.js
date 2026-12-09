import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  PANEL_WIDTH_MAX,
  PANEL_WIDTH_MIN,
  SITE_IDS,
  SHARE_TEXT_TRIM_MAX,
  TOAST_MAX_DURATION_MS,
  TOAST_POSITIONS,
  getDefaults,
} from '../src/core/constants.js';
import { getSettings } from '../src/core/settings.js';
import { SUPPORTED_LOCALES } from '../src/i18n/meta.js';
import { t } from '../src/i18n/index.js';
import {
  closeSettingsPanel,
  getDraft,
  isSettingsPanelOpen,
  openSettingsPanel,
} from '../src/features/settings/panel.js';
import { renderGeneral } from '../src/features/settings/tabs/general.js';
import { SITE_HOME_URLS, SITE_LABELS, renderSites } from '../src/features/settings/tabs/sites.js';
import { SAMPLE_VARS, isReorderDragging, renderSharing } from '../src/features/settings/tabs/sharing.js';
import { renderScreenshot } from '../src/features/settings/tabs/screenshot.js';
import { renderBackup, serializeBackup } from '../src/features/settings/tabs/backup.js';
import { renderAbout } from '../src/features/settings/tabs/about.js';
import {
  initSettingsFeature,
  openSettings,
  setDiagnose,
} from '../src/features/settings/index.js';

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

function setup(seed) {
  freshStorage(seed);
  delete globalThis.GM_info;
  env = installDom();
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
    delete globalThis.GM_info;
  }
}

function makeContainer() {
  const container = env.document.createElement('div');
  env.document.body.appendChild(container);
  return container;
}

function findTitled(root, title) {
  return Array.from(root.querySelectorAll('.sst-row, .sst-field')).find((row) => {
    const label = row.querySelector('.sst-row__title');
    return label && label.textContent === title;
  });
}

function controlFor(root, title, selector) {
  const row = findTitled(root, title);
  assert.ok(row, `row "${title}" should exist`);
  const control = row.querySelector(selector);
  assert.ok(control, `control "${selector}" in "${title}" should exist`);
  return control;
}

function switchFor(root, title) {
  return controlFor(root, title, '.sst-switch');
}

function buttonByText(root, text) {
  return Array.from(root.querySelectorAll('button'))
    .find((button) => button.textContent.trim() === text);
}

function change(window, control, value) {
  control.value = String(value);
  control.dispatchEvent(new window.Event('change', { bubbles: true }));
}

function input(window, control, value) {
  control.value = String(value);
  control.dispatchEvent(new window.Event('input', { bubbles: true }));
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test('General tab edits language, notifications and button options in the draft only', () => {
  setup();
  try {
    const { document, window } = env;
    const draft = getDraft();
    const container = makeContainer();
    renderGeneral(container, draft);

    const language = controlFor(container, t('general.language'), 'select');
    assert.equal(language.options.length, 11);
    assert.deepEqual(
      Array.from(language.options).map((option) => option.value),
      ['auto', ...SUPPORTED_LOCALES],
    );
    assert.equal(language.value, 'auto');
    change(window, language, 'ru');
    assert.equal(draft.language, 'ru');
    assert.equal(getSettings().language, 'auto', 'the draft must not persist');

    const theme = controlFor(container, t('general.theme'), 'select');
    assert.deepEqual(
      Array.from(theme.options).map((option) => option.value),
      ['auto', 'light', 'dark'],
    );
    assert.equal(theme.value, 'auto');
    change(window, theme, 'dark');
    assert.equal(draft.theme, 'dark');
    assert.equal(getSettings().theme, 'auto', 'the draft must not persist');

    const logging = switchFor(container, t('general.logging'));
    assert.equal(logging.getAttribute('aria-checked'), 'false');
    logging.click();
    assert.equal(draft.logging.enabled, true);
    assert.equal(getSettings().logging.enabled, false, 'the draft must not persist');

    const toasts = switchFor(container, t('general.toasts'));
    assert.equal(toasts.getAttribute('aria-checked'), 'true');
    toasts.click();
    assert.equal(draft.toasts.enabled, false);

    const position = controlFor(container, t('general.toastPosition'), 'select');
    assert.deepEqual(
      Array.from(position.options).map((option) => option.value),
      TOAST_POSITIONS,
    );
    assert.equal(position.value, 'bottom-right');
    change(window, position, 'top-left');
    assert.equal(draft.toasts.position, 'top-left');

    const duration = controlFor(container, t('general.toastDuration'), 'input[type="number"]');
    assert.equal(duration.min, '0');
    assert.equal(duration.max, String(TOAST_MAX_DURATION_MS));
    assert.equal(duration.value, '4000');
    change(window, duration, '6000');
    assert.equal(draft.toasts.duration, 6000);

    const enabled = switchFor(container, t('general.enabled'));
    enabled.click();
    assert.equal(draft.enabled, false);

    const style = controlFor(container, t('general.buttonStyle'), 'select');
    assert.deepEqual(
      Array.from(style.options).map((option) => option.value),
      ['brand', 'mono', 'custom'],
    );
    change(window, style, 'mono');
    assert.equal(draft.button.style, 'mono');

    const CONDITIONAL = 'data-sst-conditional-hidden';
    const colorRow = () => findTitled(container, t('general.buttonColor'));
    assert.ok(colorRow().hasAttribute(CONDITIONAL), 'the colour row is hidden for the brand style');
    assert.equal(colorRow().hidden, false, 'the shared hidden property is left to the search');

    change(window, style, 'custom');
    assert.equal(draft.button.style, 'custom');
    assert.equal(colorRow().hasAttribute(CONDITIONAL), false, 'the colour row appears for the custom style');
    assert.equal(colorRow().hidden, false, 'the row is really visible, not only unmarked');

    change(window, style, 'mono');
    assert.ok(colorRow().hasAttribute(CONDITIONAL), 'the colour row hides again');
    change(window, style, 'custom');

    // A search that ran while the row was hidden leaves `hidden` set on it;
    // the style switch must clear that too or the row stays collapsed.
    colorRow().hidden = true;
    change(window, style, 'mono');
    change(window, style, 'custom');
    assert.equal(colorRow().hidden, false, 'a stale search hidden flag is cleared');

    const picker = controlFor(container, t('general.buttonColor'), 'input[type="color"]');
    input(window, picker, '#ff8800');
    assert.equal(draft.button.customColor, '#ff8800');

    // The live preview beside the picker follows the style and the colour.
    const preview = container.querySelector('.sst-share-btn--preview');
    assert.ok(preview, 'the style row shows a sample button');
    assert.ok(preview.classList.contains('sst-share-btn--custom'));
    assert.equal(preview.style.backgroundColor, 'rgb(255, 136, 0)');
    change(window, style, 'mono');
    assert.ok(preview.classList.contains('sst-share-btn--mono'));
    assert.equal(preview.style.backgroundColor, '');
    change(window, style, 'custom');

    const hex = colorRow().querySelector('.sst-color__text');
    input(window, hex, '#0a0');
    assert.equal(draft.button.customColor, '#00aa00', 'a short hex is expanded');
    assert.equal(picker.value, '#00aa00', 'the picker follows the hex field');

    input(window, hex, '#zzz');
    assert.equal(draft.button.customColor, '#00aa00', 'an invalid value is ignored');

    assert.equal(getSettings().toasts.duration, 4000);
    assert.equal(getSettings().enabled, true);
    assert.equal(getSettings().button.style, 'brand');
    assert.equal(getSettings().button.customColor, '#229ED9');
  } finally {
    teardown();
  }
});

test('Sites tab toggles every site, warns about generic mode and reports diagnosis', async () => {
  setup();
  try {
    const { document, window } = env;
    const draft = getDraft();
    const container = makeContainer();

    let calls = 0;
    setDiagnose(async () => {
      calls += 1;
      return { siteId: 'twitter', containers: 2, posts: 3, mounted: true };
    });

    renderSites(container, draft);

    assert.equal(
      container.querySelectorAll('.sst-switch').length,
      SITE_IDS.length + 1,
      'one switch per adapter plus generic',
    );

    const twitter = switchFor(container, 'X (Twitter)');
    assert.equal(twitter.getAttribute('aria-checked'), 'true');
    twitter.click();
    assert.equal(draft.sites.twitter, false);
    assert.equal(getSettings().sites.twitter, true);

    const genericRow = findTitled(container, t('sites.generic'));
    assert.ok(genericRow);
    assert.ok(genericRow.textContent.includes(t('sites.genericWarning')));
    switchFor(container, t('sites.generic')).click();
    assert.equal(draft.sites.generic, true);

    const diagnoseButton = buttonByText(container, t('sites.diagnose'));
    assert.ok(diagnoseButton);
    diagnoseButton.click();
    await flush();

    assert.equal(calls, 1);
    const result = container.querySelector('.sst-sites-diagnose-result');
    assert.ok(result);
    assert.equal(result.hidden, false);
    assert.equal(
      result.textContent,
      t('sites.diagnosed', { site: 'twitter', posts: 3, mounted: true }),
    );
    assert.match(result.textContent, /twitter/);
    assert.match(result.textContent, /3/);
  } finally {
    setDiagnose(null);
    teardown();
  }
});

test('Sharing tab edits target, template preview, trim and action switches', () => {
  setup();
  try {
    const { window } = env;
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);

    const target = controlFor(container, t('share.target'), 'select');
    assert.deepEqual(
      Array.from(target.options).map((option) => option.value),
      ['web', 'desktop'],
    );
    assert.equal(target.value, 'web');
    change(window, target, 'desktop');
    assert.equal(draft.share.target, 'desktop');

    const template = controlFor(container, t('share.template'), 'textarea');
    assert.equal(template.value, '{text}');
    const preview = container.querySelector('.sst-share-preview');
    assert.ok(preview);
    assert.equal(preview.dataset.sstSettingsOnly, 'true');
    assert.equal(preview.textContent, 'Hello world');

    input(window, template, '{text} — {title}');
    assert.equal(draft.share.textTemplate, '{text} — {title}');
    assert.equal(preview.textContent, 'Hello world — Title');
    // The sample variables are the documented preview context.
    assert.deepEqual(SAMPLE_VARS, {
      text: 'Hello world',
      title: 'Title',
      author: 'Ann',
      handle: '@ann',
      site: 'X (Twitter)',
    });

    const trim = controlFor(container, t('share.trim'), 'input[type="number"]');
    assert.equal(trim.min, '0');
    assert.equal(trim.max, String(SHARE_TEXT_TRIM_MAX));
    change(window, trim, '9999');
    assert.equal(trim.value, String(SHARE_TEXT_TRIM_MAX));
    assert.equal(draft.share.textTrim, SHARE_TEXT_TRIM_MAX);

    for (const key of Object.keys(draft.share.actions)) {
      const row = container.querySelector(`.sst-reorder__row[data-action-id="${key}"]`);
      assert.ok(row, `a row for ${key}`);
      const toggle = row.querySelector('.sst-switch');
      assert.equal(toggle.getAttribute('aria-checked'), 'true', key);
    }
    const linkOnly = container.querySelector('.sst-reorder__row[data-action-id="linkOnly"] .sst-switch');
    linkOnly.click();
    assert.equal(draft.share.actions.linkOnly, false);

    assert.equal(getSettings().share.textTrim, 1000);
    assert.equal(getSettings().share.actions.linkOnly, true);
  } finally {
    teardown();
  }
});

test('Menu actions card lists items in draft order and toggles visibility', () => {
  setup({ share: { actionOrder: ['about', 'linkText', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);

    const rows = Array.from(container.querySelectorAll('.sst-reorder__row'));
    assert.deepEqual(rows.map((row) => row.dataset.actionId), [
      'about', 'linkText', 'settings',
      'linkOnly', 'screenshot', 'image', 'copyLink', 'copyText',
    ]);

    // Settings and About are ordinary rows with a switch.
    const aboutSwitch = rows[0].querySelector('.sst-switch');
    assert.equal(aboutSwitch.getAttribute('aria-checked'), 'true');
    aboutSwitch.click();
    assert.equal(draft.share.actions.about, false);
  } finally {
    teardown();
  }
});

test('arrows move a row in the draft and in the DOM', () => {
  setup();
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const rows = () => Array.from(container.querySelectorAll('.sst-reorder__row'))
      .map((row) => row.dataset.actionId);

    const secondRow = container.querySelectorAll('.sst-reorder__row')[1];
    const up = secondRow.querySelector('.sst-reorder__move-up');
    const down = secondRow.querySelector('.sst-reorder__move-down');
    up.click();
    assert.deepEqual(draft.share.actionOrder.slice(0, 2), ['linkOnly', 'linkText']);
    assert.deepEqual(rows().slice(0, 2), ['linkOnly', 'linkText']);
    down.click();
    assert.deepEqual(draft.share.actionOrder.slice(0, 2), ['linkText', 'linkOnly']);
  } finally {
    teardown();
  }
});

test('first and last rows disable their outward arrow', () => {
  setup();
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const rows = container.querySelectorAll('.sst-reorder__row');
    const first = rows[0];
    const last = rows[rows.length - 1];
    assert.equal(first.querySelector('.sst-reorder__move-up').disabled, true);
    assert.equal(last.querySelector('.sst-reorder__move-down').disabled, true);
    assert.equal(first.querySelector('.sst-reorder__move-down').disabled, false);
  } finally {
    teardown();
  }
});

test('a pointer drag on the handle reorders the draft', () => {
  setup();
  try {
    const draft = getDraft();
    const container = makeContainer();
    document.body.appendChild(container);
    renderSharing(container, draft);
    const rows = container.querySelectorAll('.sst-reorder__row');
    const first = rows[0];
    const third = rows[2];
    // jsdom has no layout: give the rows rects so the hit test can work.
    function fakeRect(top, height) {
      return () => ({
        top, bottom: top + height, height, left: 0, right: 300, width: 300,
      });
    }
    first.getBoundingClientRect = fakeRect(0, 40);
    rows[1].getBoundingClientRect = fakeRect(40, 40);
    third.getBoundingClientRect = fakeRect(80, 40);

    const handle = first.querySelector('.sst-reorder__handle');
    handle.dispatchEvent(new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: 20,
    }));
    document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, buttons: 1, clientX: 10, clientY: 90,
    }));
    document.dispatchEvent(new env.window.PointerEvent('pointerup', { bubbles: true }));

    assert.deepEqual(draft.share.actionOrder.slice(0, 3), ['linkOnly', 'screenshot', 'linkText']);
  } finally {
    teardown();
  }
});

test('Escape cancels a drag and keeps the panel open', () => {
  setup();
  try {
    // Use the canonical registration so the module-level page map is not
    // reordered by a one-off page definition.
    initSettingsFeature();
    openSettingsPanel('sharing');
    const card = document.querySelector('.sst-reorder');
    assert.ok(card);
    const handle = card.querySelector('.sst-reorder__handle');
    handle.dispatchEvent(new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: 20,
    }));
    assert.equal(isReorderDragging(), true);
    document.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }));
    assert.equal(isReorderDragging(), false);
    assert.equal(isSettingsPanelOpen(), true);
  } finally {
    teardown();
  }
});

test('a drag whose card was removed cleans itself up without throwing', () => {
  setup();
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const handle = container.querySelector('.sst-reorder__handle');
    handle.dispatchEvent(new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: 20,
    }));
    assert.equal(isReorderDragging(), true);
    container.remove();
    assert.doesNotThrow(() => {
      document.dispatchEvent(new env.window.PointerEvent('pointermove', {
        bubbles: true, buttons: 1, clientX: 10, clientY: 90,
      }));
    });
    assert.equal(isReorderDragging(), false);
    assert.deepEqual(draft.share.actionOrder.slice(0, 2), ['linkText', 'linkOnly']);
  } finally {
    teardown();
  }
});

test('menu items card can hide the item descriptions', () => {
  setup();
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);

    assert.equal(draft.share.showHints, true, 'descriptions are on by default');
    const toggle = switchFor(container, t('share.showHints'));
    assert.equal(toggle.getAttribute('aria-checked'), 'true');
    toggle.click();
    assert.equal(draft.share.showHints, false);
    assert.equal(getSettings().share.showHints, true, 'the draft must not persist');
  } finally {
    teardown();
  }
});

test('menu item rows expose accessible names for the switch and the arrows', () => {
  setup();
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const row = container.querySelector('.sst-reorder__row[data-action-id="linkOnly"]');
    const toggle = row.querySelector('.sst-switch');
    assert.equal(toggle.getAttribute('aria-label'), t('share.action.linkOnly'));
    assert.ok(row.querySelector('.sst-reorder__handle').getAttribute('aria-label'));
    assert.ok(row.querySelector('.sst-reorder__move-up').getAttribute('aria-label'));
    assert.ok(row.querySelector('.sst-reorder__move-down').getAttribute('aria-label'));
  } finally {
    teardown();
  }
});

test('Screenshot tab edits scale, bounds and the two capture switches', () => {
  setup();
  try {
    const { window } = env;
    const draft = getDraft();
    const container = makeContainer();
    renderScreenshot(container, draft);

    const scale = controlFor(container, t('screenshot.scale'), 'select');
    assert.deepEqual(
      Array.from(scale.options).map((option) => option.value),
      ['1', '2'],
    );
    assert.equal(scale.value, '2');
    change(window, scale, '1');
    assert.equal(draft.screenshot.scale, 1);

    const maxHeight = controlFor(container, t('screenshot.maxHeight'), 'input[type="number"]');
    assert.equal(maxHeight.min, '500');
    assert.equal(maxHeight.max, '8000');
    change(window, maxHeight, '9000');
    assert.equal(maxHeight.value, '8000');
    assert.equal(draft.screenshot.maxHeight, 8000);

    const wait = controlFor(container, t('screenshot.waitImages'), 'input[type="number"]');
    assert.equal(wait.min, '0');
    assert.equal(wait.max, '10000');
    change(window, wait, '2500');
    assert.equal(draft.screenshot.waitForImagesMs, 2500);

    assert.equal(container.querySelectorAll('.sst-switch').length, 2);
    switchFor(container, t('screenshot.sourceCaption')).click();
    assert.equal(draft.screenshot.sourceCaption, true);
    switchFor(container, t('screenshot.hideChrome')).click();
    assert.equal(draft.screenshot.hideSiteChrome, false);

    assert.equal(getSettings().screenshot.scale, 2);
    assert.equal(getSettings().screenshot.maxHeight, 4000);
  } finally {
    teardown();
  }
});

test('Backup tab exports, imports with validation, and resets the draft', async () => {
  setup();
  const { document, window } = env;
  const urlApi = globalThis.URL;
  const originalCreate = urlApi.createObjectURL;
  const originalRevoke = urlApi.revokeObjectURL;
  const anchorProto = window.HTMLAnchorElement.prototype;
  const originalClick = anchorProto.click;
  try {
    let exportedBlob = null;
    const revoked = [];
    let clicked = null;
    urlApi.createObjectURL = (blob) => {
      exportedBlob = blob;
      return 'blob:sst-test';
    };
    urlApi.revokeObjectURL = (url) => revoked.push(url);
    anchorProto.click = function click() {
      clicked = { download: this.download, href: this.getAttribute('href') };
    };

    const draft = getDraft();
    draft.language = 'ru';
    const container = makeContainer();
    renderBackup(container, draft);

    const exportButton = buttonByText(container, t('backup.export'));
    assert.ok(exportButton);
    exportButton.click();
    assert.ok(exportedBlob, 'downloadText should create a Blob');
    assert.equal(clicked.download, 'share-to-telegram-settings.json');
    assert.deepEqual(revoked, ['blob:sst-test']);

    const exported = JSON.parse(await exportedBlob.text());
    assert.equal(exported.app, 'share-to-telegram');
    assert.equal(exported.version, '0.1.0');
    assert.deepEqual(exported.settings, draft);

    // Import through the panel so the close-on-success behaviour is covered.
    initSettingsFeature();
    openSettingsPanel('backup');
    assert.equal(isSettingsPanelOpen(), true);
    const fileInput = document.querySelector('.sst-panel__body input[type="file"]');
    assert.ok(fileInput);
    assert.match(fileInput.accept, /application\/json/);

    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [{
        text: async () => JSON.stringify({ language: 'de', sites: { twitter: false } }),
      }],
    });
    fileInput.dispatchEvent(new window.Event('change', { bubbles: true }));
    await flush();

    assert.equal(isSettingsPanelOpen(), false);
    const imported = getSettings();
    assert.equal(imported.language, 'de');
    assert.equal(imported.sites.twitter, false);
    const importedToast = document.querySelector('.sst-toast--success');
    assert.ok(importedToast);
    assert.match(importedToast.querySelector('.sst-toast__title').textContent,
      new RegExp(t('toast.imported')));

    // Invalid JSON keeps the panel open, changes nothing and reports failure.
    openSettingsPanel('backup');
    const badInput = document.querySelector('.sst-panel__body input[type="file"]');
    Object.defineProperty(badInput, 'files', {
      configurable: true,
      value: [{ text: async () => '{not json' }],
    });
    badInput.dispatchEvent(new window.Event('change', { bubbles: true }));
    await flush();
    assert.equal(isSettingsPanelOpen(), true);
    assert.equal(getSettings().language, 'de');
    const failedToast = document.querySelector('.sst-toast--error');
    assert.ok(failedToast);
    assert.match(failedToast.querySelector('.sst-toast__title').textContent,
      new RegExp(t('toast.importFailed')));
    closeSettingsPanel();

    // Reset asks for confirmation and replaces the draft with defaults.
    const resetDraft = getDraft();
    resetDraft.enabled = false;
    resetDraft.sites.twitter = false;
    const resetContainer = makeContainer();
    renderBackup(resetContainer, resetDraft);
    buttonByText(resetContainer, t('backup.reset')).click();
    const confirm = document.querySelector('.sst-confirm');
    assert.ok(confirm);
    confirm.querySelector('.sst-confirm__confirm').click();
    await flush();

    assert.deepEqual(resetDraft, getDefaults());
    assert.equal(getSettings().enabled, true);
    assert.equal(getSettings().sites.twitter, false, 'reset must not persist');
  } finally {
    anchorProto.click = originalClick;
    urlApi.createObjectURL = originalCreate;
    urlApi.revokeObjectURL = originalRevoke;
    teardown();
  }
});

test('Backup import rejects unrelated JSON objects and accepts the exported envelope', async () => {
  setup({ language: 'ru', sites: { twitter: false, pinterest: false } });
  const { document, window } = env;
  try {
    initSettingsFeature();
    openSettingsPanel('backup');
    assert.equal(isSettingsPanelOpen(), true);

    async function importFile(text) {
      const input = document.querySelector('.sst-panel__body input[type="file"]');
      assert.ok(input, 'the open backup tab should render a file input');
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: [{ text: async () => text }],
      });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
      await flush();
    }

    function expectRejected() {
      assert.equal(isSettingsPanelOpen(), true, 'panel must stay open on rejection');
      const toast = document.querySelector('.sst-toast--error');
      assert.ok(toast, 'rejection must show an error toast');
      assert.match(toast.querySelector('.sst-toast__title').textContent,
        new RegExp(t('toast.importFailed')));
    }

    function expectSettingsUntouched() {
      assert.equal(getSettings().language, 'ru', 'settings must not be wiped');
      assert.equal(getSettings().sites.twitter, false, 'settings must not be wiped');
    }

    // A valid JSON object with no known keys and no app marker is not a backup.
    await importFile(JSON.stringify({ anything: true }));
    expectRejected();
    expectSettingsUntouched();
    assert.equal(document.querySelector('.sst-toast--success'), null);

    // A backup envelope for another application is rejected too.
    await importFile(JSON.stringify({ app: 'other-app', settings: { language: 'de' } }));
    expectRejected();
    expectSettingsUntouched();

    // A marked envelope whose settings payload is not an object is rejected.
    await importFile(JSON.stringify({ app: 'share-to-telegram', settings: 'nope' }));
    expectRejected();
    expectSettingsUntouched();

    await importFile(JSON.stringify({ app: 'share-to-telegram', settings: [1, 2] }));
    expectRejected();
    expectSettingsUntouched();

    // The app marker alone is not enough; settings keys are required.
    await importFile(JSON.stringify({ app: 'share-to-telegram' }));
    expectRejected();
    expectSettingsUntouched();

    // The marker itself must be the expected string.
    await importFile(JSON.stringify({ app: 123 }));
    expectRejected();
    expectSettingsUntouched();

    await importFile(JSON.stringify({ app: '' }));
    expectRejected();
    expectSettingsUntouched();

    // A bare partial record with one recognised key is a valid legacy backup.
    await importFile(JSON.stringify({ language: 'fr' }));
    assert.equal(isSettingsPanelOpen(), false, 'a successful import closes the panel');
    assert.equal(getSettings().language, 'fr');
    const partialToast = document.querySelector('.sst-toast--success');
    assert.ok(partialToast);
    assert.match(partialToast.querySelector('.sst-toast__title').textContent,
      new RegExp(t('toast.imported')));

    // The text produced by the export path round-trips.
    openSettingsPanel('backup');
    const draft = getDraft();
    draft.language = 'de';
    draft.sites.twitter = false;
    await importFile(serializeBackup(draft));
    assert.equal(isSettingsPanelOpen(), false, 'a successful import closes the panel');
    assert.equal(getSettings().language, 'de');
    assert.equal(getSettings().sites.twitter, false);
    const successToast = document.querySelector('.sst-toast--success');
    assert.ok(successToast);
    assert.match(successToast.querySelector('.sst-toast__title').textContent,
      new RegExp(t('toast.imported')));
  } finally {
    teardown();
  }
});

test('About tab shows the script version, links, license and disclaimer', () => {
  setup();
  const previous = globalThis.GM_info;
  try {
    globalThis.GM_info = { script: { version: '3.2.1' } };
    const container = makeContainer();
    renderAbout(container, getDraft());
    assert.match(container.textContent, /3\.2\.1/);

    const links = Array.from(container.querySelectorAll('a')).map((a) => a.href);
    assert.ok(links.some((href) => href === 'https://github.com/NemoKing1210/socials-share-tg'));
    assert.ok(links.some((href) => href === 'https://github.com/NemoKing1210/socials-share-tg/issues'));
    assert.ok(links.some((href) => href === 'https://github.com/NemoKing1210/socials-share-tg/security'));

    assert.match(container.textContent, /MIT/);
    assert.ok(container.textContent.includes(t('about.license')));
    assert.ok(container.textContent.includes(t('about.thirdParty')));
    assert.ok(container.textContent.includes(t('about.disclaimer')));
    for (const anchor of container.querySelectorAll('a')) {
      assert.equal(anchor.target, '_blank');
      assert.match(anchor.rel, /noopener/);
    }

    delete globalThis.GM_info;
    const fallbackContainer = makeContainer();
    renderAbout(fallbackContainer, getDraft());
    assert.match(fallbackContainer.textContent, /0\.1\.0/);
  } finally {
    if (previous === undefined) delete globalThis.GM_info;
    else globalThis.GM_info = previous;
    teardown();
  }
});

test('initSettingsFeature registers the six pages once and maps tab aliases', () => {
  setup();
  try {
    const { document } = env;
    initSettingsFeature();
    initSettingsFeature();

    openSettingsPanel();
    const ids = Array.from(document.querySelectorAll('.sst-panel__nav-item'))
      .map((item) => item.dataset.pageId);
    assert.deepEqual(ids, ['general', 'sites', 'sharing', 'screenshot', 'backup', 'about']);

    const groups = Array.from(document.querySelectorAll('.sst-panel__group-title'))
      .map((node) => node.textContent);
    assert.deepEqual(groups, [t('group.main'), t('group.publishing'), t('group.system')]);
    closeSettingsPanel();

    openSettings('share');
    let active = document.querySelector('.sst-panel__nav-item[aria-current="page"]');
    assert.equal(active.dataset.pageId, 'sharing');
    closeSettingsPanel();

    openSettings('about');
    active = document.querySelector('.sst-panel__nav-item[aria-current="page"]');
    assert.equal(active.dataset.pageId, 'about');
    closeSettingsPanel();

    openSettings('screenshot');
    active = document.querySelector('.sst-panel__nav-item[aria-current="page"]');
    assert.equal(active.dataset.pageId, 'screenshot');
  } finally {
    teardown();
  }
});

test('General tab edits the panel width in the draft', () => {
  setup();
  try {
    const { window } = env;
    const draft = getDraft();
    const container = makeContainer();
    renderGeneral(container, draft);

    const width = controlFor(container, t('settings.width'), 'input[type="number"]');
    assert.equal(width.min, String(PANEL_WIDTH_MIN));
    assert.equal(width.max, String(PANEL_WIDTH_MAX));
    assert.equal(width.value, '720');
    assert.equal(width.dataset.sstPanelWidth, 'true');

    change(window, width, '640');
    assert.equal(draft.panel.width, 640);
    assert.equal(getSettings().panel.width, 720, 'the draft must not persist');

    change(window, width, '9999');
    assert.equal(width.value, String(PANEL_WIDTH_MAX));
  } finally {
    teardown();
  }
});

test('tabs no longer repeat the page title or description', () => {
  setup();
  try {
    const renderers = [
      [renderGeneral, t('tab.general')],
      [renderSites, t('tab.sites')],
      [renderSharing, t('tab.sharing')],
      [renderScreenshot, t('tab.screenshot')],
      [renderBackup, t('tab.backup')],
      [renderAbout, t('tab.about')],
    ];
    for (const [render, title] of renderers) {
      const container = makeContainer();
      render(container, getDraft());
      assert.equal(container.textContent.includes(title), false, `${title} is not repeated`);
      assert.equal(container.textContent.includes(t('tab.general.desc')), false);
    }
  } finally {
    teardown();
  }
});

test('Sharing tab previews the template as a Telegram chat', () => {
  setup();
  try {
    const { window } = env;
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);

    const chat = container.querySelector('.sst-chat');
    assert.ok(chat);
    assert.equal(chat.querySelector('.sst-chat__head').textContent, t('share.previewChat'));
    assert.equal(
      chat.querySelector('.sst-chat__bubble--in').textContent,
      t('share.previewSample'),
    );

    const preview = chat.querySelector('.sst-chat__bubble--out.sst-share-preview');
    assert.ok(preview);
    assert.equal(preview.dataset.sstSettingsOnly, 'true');
    assert.equal(preview.getAttribute('aria-live'), 'polite');
    assert.equal(preview.textContent, 'Hello world');

    const template = controlFor(container, t('share.template'), 'textarea');
    input(window, template, '{text} — {title}');
    assert.equal(preview.textContent, 'Hello world — Title');
  } finally {
    teardown();
  }
});

test('About reads as "About the script" and names the script', () => {
  setup();
  try {
    const container = makeContainer();
    renderAbout(container, getDraft());

    // The page says what it is about, not which browser API it is.
    assert.equal(t('tab.about'), 'About the script');
    assert.equal(t('menu.about'), 'About the script');
    assert.equal(t('tab.about'), t('menu.about'));

    const hero = container.querySelector('.sst-about__hero');
    assert.ok(hero, 'the page opens with a hero');
    assert.ok(hero.textContent.includes('Share to Telegram'), 'the script name is shown');
  } finally {
    teardown();
  }
});

test('About describes the script, its author and where to report problems', () => {
  setup();
  try {
    const container = makeContainer();
    renderAbout(container, getDraft());

    assert.ok(container.textContent.includes(t('about.tagline')), 'the tagline is shown');

    const rows = Array.from(container.querySelectorAll('.sst-row'));
    const authorRow = rows.find((row) => row.textContent.includes(t('about.author')));
    assert.ok(authorRow, 'the author row exists');
    const authorLink = authorRow.querySelector('a');
    assert.equal(authorLink.href, 'https://github.com/NemoKing1210');
    assert.equal(authorLink.rel.includes('noopener'), true);

    const linkRows = Array.from(container.querySelectorAll('.sst-row'));
    for (const [label, href] of [
      [t('about.repo'), 'https://github.com/NemoKing1210/socials-share-tg'],
      [t('about.issues'), 'https://github.com/NemoKing1210/socials-share-tg/issues'],
      [t('about.security'), 'https://github.com/NemoKing1210/socials-share-tg/security'],
    ]) {
      const row = linkRows.find((node) => node.textContent.includes(label));
      assert.ok(row, `${label} row exists`);
      assert.equal(row.querySelector('a').href, href);
      assert.equal(row.querySelector('a').target, '_blank');
    }
  } finally {
    teardown();
  }
});

test('every site row shows that site\'s favicon', () => {
  setup();
  try {
    const container = makeContainer();
    renderSites(container, getDraft());

    for (const id of SITE_IDS) {
      const row = findTitled(container, SITE_LABELS[id]);
      assert.ok(row, `${id}: row exists`);
      const icon = row.querySelector(`img.sst-site-icon[data-site-icon="${id}"]`);
      assert.ok(icon, `${id}: favicon rendered`);
      assert.match(icon.getAttribute('src'), /^data:image\/png;base64,iVBOR/, `${id}: embedded PNG`);
      assert.equal(icon.alt, '', `${id}: decorative, the label names the site`);
      assert.equal(icon.getAttribute('aria-hidden'), 'true');
      assert.equal(icon.getAttribute('decoding'), 'async', 'decoding never blocks the dock');
    }

    assert.equal(container.querySelectorAll('.sst-switch').length, SITE_IDS.length + 1);
  } finally {
    teardown();
  }
});

test('every site row links to that site in a new tab', () => {
  setup();
  try {
    const container = makeContainer();
    renderSites(container, getDraft());

    const links = container.querySelectorAll('.sst-site-link');
    assert.equal(links.length, SITE_IDS.length, 'one quick link per site');

    for (const id of SITE_IDS) {
      const row = findTitled(container, SITE_LABELS[id]);
      const link = row.querySelector('.sst-site-link');
      assert.ok(link, `${id}: link rendered`);
      assert.equal(link.href, SITE_HOME_URLS[id], `${id}: points at the site home`);
      assert.equal(link.target, '_blank', `${id}: opens in a new tab`);
      assert.match(link.rel, /noopener/, `${id}: no opener access`);
      assert.match(link.rel, /noreferrer/, `${id}: no referrer`);
      assert.equal(link.getAttribute('aria-label'), t('sites.openSite', { site: SITE_LABELS[id] }));
      assert.ok(link.querySelector('svg'), `${id}: the link shows a glyph`);

      // The link must not sit inside the row label, or clicking it would
      // toggle the site switch as well as navigating.
      assert.equal(row.querySelector('label .sst-site-link'), null, `${id}: outside the label`);
      assert.ok(row.querySelector('.sst-switch'), `${id}: the switch is still there`);
    }

    assert.equal(findTitled(container, t('sites.generic')).querySelector('.sst-site-link'), null,
      'the fallback has no site to open');
  } finally {
    teardown();
  }
});

test('every site home URL is a unique https address', () => {
  for (const id of SITE_IDS) {
    const href = SITE_HOME_URLS[id];
    assert.ok(href, `${id}: has a home URL`);
    assert.match(href, /^https:\/\//, `${id}: https only`);
  }
  const values = Object.values(SITE_HOME_URLS);
  assert.equal(new Set(values).size, values.length, 'no two sites share a home URL');
});

test('the generic row draws the globe glyph, not a site favicon', () => {
  setup();
  try {
    const container = makeContainer();
    renderSites(container, getDraft());
    const row = findTitled(container, t('sites.generic'));
    assert.ok(row);
    assert.equal(row.querySelector('img.sst-site-icon'), null);
    assert.ok(row.querySelector('svg.sst-row__icon'), 'a neutral glyph marks the fallback');
  } finally {
    teardown();
  }
});

test('General tab offers the keyboard shortcut and edits the draft', () => {
  setup();
  try {
    const { window } = env;
    const draft = getDraft();
    const container = makeContainer();
    renderGeneral(container, draft);

    const toggle = switchFor(container, t('hotkey.enabled'));
    assert.equal(toggle.getAttribute('aria-checked'), 'false', 'the shortcut is off by default');
    toggle.click();
    assert.equal(draft.hotkey.enabled, true);
    assert.equal(getSettings().hotkey.enabled, false, 'the draft must not persist');

    const row = findTitled(container, t('hotkey.combo'));
    assert.ok(row, 'the combo row exists');
    const valueButton = row.querySelector('.sst-hotkey__value');
    assert.ok(valueButton, 'the combo is recorded by a button');
    assert.equal(valueButton.textContent, 'Ctrl + S');

    valueButton.click();
    window.dispatchEvent(new window.KeyboardEvent('keydown', {
      key: 'M',
      altKey: true,
      bubbles: true,
      cancelable: true,
    }));
    assert.equal(draft.hotkey.combo, 'alt+m');
    assert.equal(valueButton.textContent, 'Alt + M');
    assert.equal(getSettings().hotkey.combo, 'ctrl+s', 'the draft must not persist');
  } finally {
    teardown();
  }
});
