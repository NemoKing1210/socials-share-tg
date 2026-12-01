import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTemplate,
  buildSharePayload,
  trimShareText,
} from '../src/features/share/payload.js';

const post = {};
const adapter = {
  name: 'X (Twitter)',
  getUrl: () => 'https://x.com/a/status/1',
  getTitle: () => 'Title',
  getAuthor: () => ({ name: 'Ann', handle: '@ann' }),
  getText: () => '  Hello\n\nworld  ',
};

// --- Pinned tests --------------------------------------------------------

test('default template yields collapsed post text', () => {
  const p = buildSharePayload({ adapter, post, template: '{text}', trim: 1000 });
  assert.equal(p.text, 'Hello world');
  assert.equal(p.url, 'https://x.com/a/status/1');
});

test('tokens substitute author, handle, title and site', () => {
  const p = buildSharePayload({ adapter, post, template: '{author} ({handle}) — {site}: {text}', trim: 1000 });
  assert.equal(p.text, 'Ann (@ann) — X (Twitter): Hello world');
});

test('unknown tokens stay literal and trim applies after substitution', () => {
  assert.equal(buildSharePayload({ adapter, post, template: '{nope} {text}', trim: 1000 }).text,
    '{nope} Hello world');
  assert.equal(buildSharePayload({ adapter, post, template: '{text}', trim: 5 }).text, 'Hello');
});

test('a non-http adapter URL becomes empty', () => {
  const bad = { ...adapter, getUrl: () => 'javascript:alert(1)' };
  assert.equal(buildSharePayload({ adapter: bad, post, template: '{text}', trim: 100 }).url, '');
});

test('a data: adapter URL becomes empty', () => {
  const bad = { ...adapter, getUrl: () => 'data:text/html,<script>alert(1)</script>' };
  assert.equal(buildSharePayload({ adapter: bad, post, template: '{text}', trim: 100 }).url, '');
});

test('a throwing adapter getter yields an empty field instead of throwing', () => {
  const broken = { ...adapter, getAuthor: () => { throw new Error('selector'); } };
  assert.doesNotThrow(() => buildSharePayload({ adapter: broken, post, template: '{author}', trim: 100 }));
  assert.equal(buildSharePayload({ adapter: broken, post, template: '{author}', trim: 100 }).text, '');
});

test('applyTemplate replaces every occurrence', () => {
  assert.equal(applyTemplate('{x}-{x}', { x: 'a' }), 'a-a');
});

// --- trimShareText -------------------------------------------------------

test('trimShareText cuts without an ellipsis and ignores non-positive or non-finite limits', () => {
  assert.equal(trimShareText('Hello world', 5), 'Hello');
  assert.equal(trimShareText('Hello world', 0), 'Hello world');
  assert.equal(trimShareText('Hello world', -3), 'Hello world');
  assert.equal(trimShareText('Hello world', Infinity), 'Hello world');
  assert.equal(trimShareText('Hello world', Number.NaN), 'Hello world');
  assert.equal(trimShareText('  a\n\n b  ', 100), 'a b');
  assert.equal(trimShareText('Hello world', 5).includes('…'), false);
});

// --- Additional buildSharePayload cases ----------------------------------

test('an empty adapter URL yields an empty url', () => {
  const noUrl = { ...adapter, getUrl: () => '' };
  assert.equal(buildSharePayload({ adapter: noUrl, post, template: '{text}', trim: 100 }).url, '');
});

test('a null adapter never throws', () => {
  let payload;
  assert.doesNotThrow(() => {
    payload = buildSharePayload({ adapter: null, post, template: '{text}', trim: 100 });
  });
  assert.deepEqual(payload, { url: '', title: '', text: '', author: '', handle: '', site: '' });
});

test('an omitted template defaults to the text token', () => {
  assert.equal(buildSharePayload({ adapter, post, trim: 100 }).text, 'Hello world');
});

test('an empty handle renders empty parentheses without throwing', () => {
  const noHandle = { ...adapter, getAuthor: () => ({ name: 'Ann', handle: '' }) };
  const p = buildSharePayload({ adapter: noHandle, post, template: '{author} ({handle})', trim: 100 });
  assert.equal(p.text, 'Ann ()');
  assert.equal(p.handle, '');
});

test('site falls back to the adapter id when the name is empty', () => {
  const anonymous = { ...adapter, name: '', id: 'x' };
  assert.equal(buildSharePayload({ adapter: anonymous, post, template: '{site}', trim: 100 }).text, 'x');
});

test('applyTemplate is total: non-string templates and null vars yield empty', () => {
  assert.equal(applyTemplate(null, { text: 'x' }), '');
  assert.equal(applyTemplate('{text}', null), '');
  assert.equal(applyTemplate(42, {}), '');
});
