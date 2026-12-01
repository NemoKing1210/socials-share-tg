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
