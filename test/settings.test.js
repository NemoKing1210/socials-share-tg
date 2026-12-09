import test from 'node:test';
import assert from 'node:assert/strict';

function freshStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  return store;
}

test('getDefaults is deep-independent', async () => {
  const { getDefaults } = await import('../src/core/constants.js');
  const a = getDefaults();
  a.sites.twitter = false;
  assert.equal(getDefaults().sites.twitter, true);
});

test('unknown language, scale and toast position fall back to defaults', async () => {
  freshStorage();
  const { normalizeImportedSettings } = await import('../src/core/settings.js');
  const out = normalizeImportedSettings({
    language: 'xx', screenshot: { scale: 9 }, toasts: { position: 'middle' },
  });
  assert.equal(out.language, 'auto');
  assert.equal(out.screenshot.scale, 2);
  assert.equal(out.toasts.position, 'bottom-right');
});

test('the theme setting defaults to auto and rejects unknown values', async () => {
  freshStorage();
  const { normalizeImportedSettings, getThemePreference } =
    await import('../src/core/settings.js');
  assert.equal(normalizeImportedSettings({}).theme, 'auto');
  assert.equal(normalizeImportedSettings({ theme: 'light' }).theme, 'light');
  assert.equal(normalizeImportedSettings({ theme: 'dark' }).theme, 'dark');
  assert.equal(normalizeImportedSettings({ theme: 'sepia' }).theme, 'auto');
  assert.equal(normalizeImportedSettings({ theme: 1 }).theme, 'auto');
  assert.equal(getThemePreference(), 'auto');
});

test('site keys are whitelisted and missing ones get defaults', async () => {
  freshStorage();
  const { normalizeImportedSettings } = await import('../src/core/settings.js');
  const out = normalizeImportedSettings({ sites: { twitter: false, nope: true } });
  assert.equal(out.sites.twitter, false);
  assert.equal(out.sites.reddit, true);
  assert.equal('nope' in out.sites, false);
});

test('textTrim is clamped and saveSettings round-trips through storage', async () => {
  freshStorage();
  const { normalizeImportedSettings, saveSettings, getSettings } =
    await import('../src/core/settings.js');
  assert.equal(normalizeImportedSettings({ share: { textTrim: 999999 } }).share.textTrim, 2000);
  saveSettings({ ...normalizeImportedSettings({ language: 'ru' }) });
  assert.equal(getSettings().language, 'ru');
});

test('corrupted storage yields defaults', async () => {
  freshStorage();
  localStorage.setItem('sst_settings_v1', '{not json');
  const { getSettings } = await import('../src/core/settings.js');
  assert.equal(getSettings().enabled, true);
});

test('a corrupt read logs a settings-load warning when logging is enabled', async () => {
  freshStorage();
  localStorage.setItem('sst_settings_v1', '{not json');
  const { configureLogger, getLogEntries, Codes } =
    await import('../src/core/logger/index.js');
  const { getSettings } = await import('../src/core/settings.js');
  configureLogger(true);

  assert.equal(getSettings().enabled, true);

  const entry = getLogEntries().find((item) => item.code === Codes.SETTINGS_LOAD);
  assert.ok(entry, 'expected a buffered SETTINGS_LOAD entry');
  assert.match(entry.code, /^SST-\d{4}$/);
  assert.equal(entry.level, 'warn');
});

test('a corrupt read still yields defaults and buffers nothing when logging is disabled', async () => {
  freshStorage();
  localStorage.setItem('sst_settings_v1', '{not json');
  const { configureLogger, getLogEntries } = await import('../src/core/logger/index.js');
  const { getSettings } = await import('../src/core/settings.js');
  configureLogger(false);

  assert.doesNotThrow(() => getSettings());
  assert.equal(getSettings().enabled, true);
  assert.equal(getLogEntries().length, 0);
});

test('panel width defaults to 720 and normalises into its bounds', async () => {
  freshStorage();
  const { normalizeImportedSettings } = await import('../src/core/settings.js');
  const {
    PANEL_WIDTH_DEFAULT,
    PANEL_WIDTH_MAX,
    PANEL_WIDTH_MIN,
  } = await import('../src/core/constants.js');

  assert.equal(PANEL_WIDTH_DEFAULT, 720);
  assert.deepEqual(normalizeImportedSettings({}).panel, { width: 720 });
  assert.equal(normalizeImportedSettings({ panel: { width: 9999 } }).panel.width, PANEL_WIDTH_MAX);
  assert.equal(normalizeImportedSettings({ panel: { width: 1 } }).panel.width, PANEL_WIDTH_MIN);
  assert.equal(normalizeImportedSettings({ panel: { width: 'nonsense' } }).panel.width, 720);
  assert.equal(normalizeImportedSettings({ panel: { width: 733.6 } }).panel.width, 734);
  assert.deepEqual(normalizeImportedSettings({ panel: null }).panel, { width: 720 });
});

test('menu hints default to on and only a boolean turns them off', async () => {
  freshStorage();
  const { normalizeImportedSettings } = await import('../src/core/settings.js');
  assert.equal(normalizeImportedSettings({}).share.showHints, true);
  assert.equal(normalizeImportedSettings({ share: { showHints: false } }).share.showHints, false);
  assert.equal(normalizeImportedSettings({ share: { showHints: 'no' } }).share.showHints, true);
  assert.equal(normalizeImportedSettings({ share: { showHints: 0 } }).share.showHints, true);
});

test('menu order defaults to all eight items and normalizes unknown input', async () => {
  const { SHARE_SEPARATOR_ID, getDefaults, SHARE_ACTION_IDS } =
    await import('../src/core/constants.js');
  const { normalizeImportedSettings } = await import('../src/core/settings.js');

  assert.deepEqual([...SHARE_ACTION_IDS], [
    'linkText', 'linkOnly', 'screenshot', 'image',
    'copyLink', 'copyText', 'settings', 'about',
  ]);
  // The default order carries the one divider the menu always had, in front of
  // the system block.
  assert.deepEqual(getDefaults().share.actionOrder, [
    ...SHARE_ACTION_IDS.slice(0, 6), SHARE_SEPARATOR_ID, ...SHARE_ACTION_IDS.slice(6),
  ]);
  assert.equal(getDefaults().share.actions.settings, true);
  assert.equal(getDefaults().share.actions.about, true);

  assert.deepEqual(normalizeImportedSettings({}).share.actionOrder,
    getDefaults().share.actionOrder);
  assert.deepEqual(
    normalizeImportedSettings({ share: { actionOrder: 'nope' } }).share.actionOrder,
    getDefaults().share.actionOrder,
  );

  // Unknown entries dropped, duplicates collapsed, missing ids appended last.
  const partial = normalizeImportedSettings({
    share: { actionOrder: ['about', 'nope', 'linkText', 'about', 42] },
  }).share.actionOrder;
  assert.deepEqual(partial, [
    'about', 'linkText',
    'linkOnly', 'screenshot', 'image', 'copyLink', 'copyText', 'settings',
  ]);

  // Legacy record: no actionOrder, no settings/about keys.
  const legacy = normalizeImportedSettings({
    share: { actions: { linkText: false } },
  });
  assert.deepEqual(legacy.share.actionOrder, getDefaults().share.actionOrder);
  assert.equal(legacy.share.actions.linkText, false);
  assert.equal(legacy.share.actions.settings, true);
  assert.equal(legacy.share.actions.about, true);

  // A saved backup round-trips its order.
  const saved = normalizeImportedSettings({ share: { actionOrder: ['about', 'settings', 'linkText'] } });
  assert.deepEqual(
    normalizeImportedSettings(JSON.parse(JSON.stringify(saved))).share.actionOrder,
    saved.share.actionOrder,
  );
});

test('separators survive normalization, repeat, and are limited in count', async () => {
  const { SHARE_ACTION_ORDER_MAX, SHARE_SEPARATOR_ID } =
    await import('../src/core/constants.js');
  const { normalizeImportedSettings } = await import('../src/core/settings.js');

  // A user who deleted every divider keeps it deleted: an explicit order is
  // taken at face value and only missing actions are appended.
  const noDividers = normalizeImportedSettings({ share: { actionOrder: ['linkText', 'settings'] } });
  assert.deepEqual(noDividers.share.actionOrder.slice(0, 2), ['linkText', 'settings']);
  assert.equal(noDividers.share.actionOrder.includes(SHARE_SEPARATOR_ID), false);

  // Separators are kept where they were put and may repeat.
  const placed = normalizeImportedSettings({
    share: { actionOrder: ['separator', 'about', 'separator', 'separator', 'linkText'] },
  }).share.actionOrder;
  assert.deepEqual(placed.slice(0, 5), [
    SHARE_SEPARATOR_ID, 'about', SHARE_SEPARATOR_ID, SHARE_SEPARATOR_ID, 'linkText',
  ]);

  // The list is bounded, whatever the input.
  const huge = normalizeImportedSettings({
    share: { actionOrder: Array.from({ length: 500 }, () => SHARE_SEPARATOR_ID) },
  }).share.actionOrder;
  assert.ok(huge.length <= SHARE_ACTION_ORDER_MAX);
});

test('per-entry options keep titles, descriptions and the per-item switch', async () => {
  const { normalizeImportedSettings } = await import('../src/core/settings.js');
  const base = {
    share: {
      actionOrder: ['linkText', 'separator-1', 'settings'],
      itemOptions: {
        linkText: { title: '  Send to chat  ', hint: 'Custom', showHint: false },
        'separator-1': { title: 'More', hint: 'ignored', showHint: false },
        settings: { showHint: true, title: '' },
        about: { title: 'not in the order' },
        nope: { title: 'unknown key' },
      },
    },
  };
  const out = normalizeImportedSettings(base);
  assert.equal(out.share.itemOptions.linkText.title, 'Send to chat', 'titles are trimmed');
  assert.equal(out.share.itemOptions.linkText.hint, 'Custom');
  assert.equal(out.share.itemOptions.linkText.showHint, false);
  // A divider keeps only its title.
  assert.equal(out.share.itemOptions['separator-1'].title, 'More');
  assert.equal('hint' in out.share.itemOptions['separator-1'], false);
  assert.equal('showHint' in out.share.itemOptions['separator-1'], false);
  // `showHint: true` is the default, so it is not stored; unknown keys are
  // dropped. "about" is appended by normalization, so its override survives;
  // an id outside the final order would not.
  assert.equal('settings' in out.share.itemOptions, false);
  assert.equal(out.share.itemOptions.about.title, 'not in the order');
  assert.equal('nope' in out.share.itemOptions, false);

  // A normalised record round-trips unchanged through JSON.
  assert.deepEqual(
    normalizeImportedSettings(JSON.parse(JSON.stringify(out))).share.itemOptions,
    out.share.itemOptions,
  );
});

test('per-entry options are bounded and never throw on junk', async () => {
  const { SHARE_ITEM_HINT_MAX, SHARE_ITEM_TITLE_MAX } =
    await import('../src/core/constants.js');
  const { normalizeImportedSettings } = await import('../src/core/settings.js');
  const out = normalizeImportedSettings({
    share: {
      actionOrder: ['linkText', 'image'],
      itemOptions: {
        linkText: { title: 'x'.repeat(500), hint: 'y'.repeat(500) },
        image: 'not an object',
      },
    },
  });
  assert.equal(out.share.itemOptions.linkText.title.length, SHARE_ITEM_TITLE_MAX);
  assert.equal(out.share.itemOptions.linkText.hint.length, SHARE_ITEM_HINT_MAX);
  assert.equal('image' in out.share.itemOptions, false);
});

test('generated separator ids are recognised and normalised as dividers', async () => {
  const { isSeparatorId } = await import('../src/core/constants.js');
  const { normalizeImportedSettings } = await import('../src/core/settings.js');
  assert.equal(isSeparatorId('separator'), true);
  assert.equal(isSeparatorId('separator-1'), true);
  assert.equal(isSeparatorId('separator-x'), false);
  assert.equal(isSeparatorId('separator-1-2'), false);
  assert.equal(isSeparatorId('linkText'), false);
  assert.equal(isSeparatorId(null), false);

  const out = normalizeImportedSettings({
    share: { actionOrder: ['separator-1', 'linkText', 'separator-1'] },
  });
  assert.deepEqual(out.share.actionOrder.slice(0, 3), ['separator-1', 'linkText', 'separator-1'],
    'generated ids repeat like the legacy token');
});

test('the keyboard shortcut is off by default and normalises its combo', async () => {
  const { DEFAULT_HOTKEY_COMBO, getDefaults } = await import('../src/core/constants.js');
  const { normalizeImportedSettings } = await import('../src/core/settings.js');

  assert.equal(DEFAULT_HOTKEY_COMBO, 'ctrl+s');
  assert.deepEqual(getDefaults().hotkey, { enabled: false, combo: 'ctrl+s' });
  assert.deepEqual(normalizeImportedSettings({}).hotkey, { enabled: false, combo: 'ctrl+s' });

  const enabled = normalizeImportedSettings({ hotkey: { enabled: true, combo: 'Alt + M' } });
  assert.deepEqual(enabled.hotkey, { enabled: true, combo: 'alt+m' });

  // A combo with no Ctrl/Alt/Meta is not a shortcut: fall back to the default.
  assert.equal(normalizeImportedSettings({ hotkey: { combo: 'shift+k' } }).hotkey.combo, 'ctrl+s');
  assert.equal(normalizeImportedSettings({ hotkey: { combo: 'nonsense' } }).hotkey.combo, 'ctrl+s');
  assert.equal(normalizeImportedSettings({ hotkey: { enabled: 'yes' } }).hotkey.enabled, false);
  assert.equal(normalizeImportedSettings({ hotkey: null }).hotkey.enabled, false);
});

test('a hotkey setting round-trips through saveSettings', async () => {
  freshStorage();
  const { saveSettings, getSettings, normalizeImportedSettings } =
    await import('../src/core/settings.js');
  const saved = saveSettings(normalizeImportedSettings({
    hotkey: { enabled: true, combo: 'ctrl+alt+k' },
  }));
  assert.deepEqual(saved.hotkey, { enabled: true, combo: 'ctrl+alt+k' });
  assert.deepEqual(getSettings().hotkey, { enabled: true, combo: 'ctrl+alt+k' });
});
