import test from 'node:test';
import assert from 'node:assert/strict';
import { Codes, createLogger, configureLogger, getLogEntries, getLogText } from '../src/core/logger/index.js';

test('logging is silent and does not buffer while disabled', () => {
  configureLogger(false);
  createLogger('t').error(Codes.SETTINGS_LOAD, 'x');
  assert.equal(getLogEntries().length, 0);
});

test('enabled logging buffers a scrubbed entry with its code', () => {
  configureLogger(true);
  const log = createLogger('t');
  log.error(Codes.SETTINGS_LOAD, 'bad', { token: 'secret', el: { nodeType: 1 } });
  const [entry] = getLogEntries();
  assert.match(entry.code, /^SST-\d{4}$/);
  assert.equal(entry.scope, 't');
  assert.equal(entry.detail.token, '[redacted]');
  assert.equal(entry.detail.el, '[Element]');
  assert.match(getLogText(), /SST-\d{4}/);
});
