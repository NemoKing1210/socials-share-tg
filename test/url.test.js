import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { toAbsoluteUrl, isHttpUrl } from '../src/utils/url.js';

const base = 'https://x.com/p/1';

test('toAbsoluteUrl resolves relative paths against the base', () => {
  assert.equal(toAbsoluteUrl('/a', base), 'https://x.com/a');
  assert.equal(toAbsoluteUrl('a', base), 'https://x.com/p/a');
});

test('toAbsoluteUrl keeps absolute http(s) URLs', () => {
  assert.equal(toAbsoluteUrl('https://other.test/x/y?q=1', base), 'https://other.test/x/y?q=1');
  assert.equal(toAbsoluteUrl('http://other.test', base), 'http://other.test/');
});

test('toAbsoluteUrl rejects non-http(s) schemes', () => {
  assert.equal(toAbsoluteUrl('javascript:alert(1)', base), '');
  assert.equal(toAbsoluteUrl('data:text/html,x', base), '');
  assert.equal(toAbsoluteUrl('file:///etc/passwd', base), '');
  assert.equal(toAbsoluteUrl('tg://msg_url?url=x', base), '');
});

test('toAbsoluteUrl returns empty for empty, non-string and unparsable input', () => {
  assert.equal(toAbsoluteUrl('', base), '');
  assert.equal(toAbsoluteUrl('   ', base), '');
  assert.equal(toAbsoluteUrl(null, base), '');
  assert.equal(toAbsoluteUrl(undefined, base), '');
  assert.equal(toAbsoluteUrl(42, base), '');
  assert.equal(toAbsoluteUrl('http://[', base), '');
});

test('toAbsoluteUrl defaults to the current location when no base is given', () => {
  const { cleanup } = installDom('<!doctype html><html><body></body></html>', {
    url: 'https://site.test/dir/page',
  });
  assert.equal(toAbsoluteUrl('/a'), 'https://site.test/a');
  assert.equal(toAbsoluteUrl('https://other.test/x'), 'https://other.test/x');
  cleanup();
});

test('isHttpUrl accepts only http and https', () => {
  assert.equal(isHttpUrl('http://a'), true);
  assert.equal(isHttpUrl('https://a'), true);
  assert.equal(isHttpUrl('tg://x'), false);
  assert.equal(isHttpUrl('data:text/html,x'), false);
  assert.equal(isHttpUrl('ftp://a'), false);
  assert.equal(isHttpUrl(''), false);
  assert.equal(isHttpUrl(null), false);
});
