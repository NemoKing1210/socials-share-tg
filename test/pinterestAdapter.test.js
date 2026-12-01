import test from 'node:test';
import assert from 'node:assert/strict';

import '../src/sites/pinterest.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const pinterest = getSiteById('pinterest');

/** Collapse runs of whitespace the way the adapters do. */
function collapse(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

test('pinterest registers with its metadata and resolves its hosts', () => {
  assert.ok(pinterest, 'importing src/sites/pinterest.js must register the adapter');
  assert.equal(pinterest.id, 'pinterest');
  assert.equal(pinterest.name, 'Pinterest');
  assert.deepEqual(pinterest.hosts, ['pinterest.com']);
  assert.equal(pinterest.containerSelector, 'main, [role="main"]');

  for (const hostname of ['pinterest.com', 'www.pinterest.com', 'ru.pinterest.com']) {
    const loc = { hostname, href: `https://${hostname}/` };
    assert.equal(resolveSite(loc)?.id, 'pinterest', hostname);
  }
  assert.notEqual(resolveSite({ hostname: 'example.com', href: 'https://example.com/' })?.id, 'pinterest');
});

test('grid findPosts returns both pin cards', () => {
  const { document, cleanup } = loadFixture('pinterest/grid');
  try {
    const posts = pinterest.findPosts(document);
    assert.equal(posts.length, 2);
    assert.deepEqual(
      posts,
      Array.from(document.querySelectorAll('[data-test-id="pin"]')),
    );
  } finally {
    cleanup();
  }
});

test('grid pin URL, title, media, mount point and capture node', () => {
  const { document, cleanup } = loadFixture('pinterest/grid');
  try {
    const pin = pinterest.findPosts(document)[0];
    const bar = pin.querySelector('[data-test-id="pin-action-bar"]');

    assert.equal(pinterest.getUrl(pin), 'https://www.pinterest.com/pin/123456/');
    assert.equal(pinterest.getTitle(pin), 'Cozy reading nook ideas');
    assert.equal(pinterest.getText(pin), 'Cozy reading nook ideas');
    assert.deepEqual(pinterest.getAuthor(pin), { name: 'ann_dev', handle: '' });
    assert.deepEqual(
      pinterest.getMedia(pin).map((entry) => entry.src),
      ['https://i.pinimg.com/564x/ab/cd/ef.jpg'],
    );

    const mount = pinterest.getMountPoint(pin);
    assert.ok(mount, 'a pin action bar is present');
    assert.equal(mount, bar);
    assert.ok(pin.contains(mount));

    assert.equal(pinterest.getCaptureNode(pin), pin);
    assert.equal(pinterest.getTheme(pin), 'light');
    assert.ok(pinterest.hideDuringCapture.includes('[data-test-id="pin-action-bar"]'));
    assert.ok(pinterest.hideDuringCapture.includes('[data-test-id="related-pins"]'));
  } finally {
    cleanup();
  }
});

test('resolvePost walks up to the pin root', () => {
  const { document, cleanup } = loadFixture('pinterest/grid');
  try {
    const pin = pinterest.findPosts(document)[0];
    const title = pin.querySelector('[data-test-id="pin-title"]');
    assert.equal(pinterest.resolvePost(title), pin);
  } finally {
    cleanup();
  }
});

test('pin page finds the single pin and resolves its permalink', () => {
  const { document, cleanup } = loadFixture('pinterest/pin');
  try {
    const posts = pinterest.findPosts(document);
    assert.equal(posts.length, 1);
    assert.equal(posts[0], document.querySelector('[data-test-id="pin"]'));
    assert.equal(pinterest.getUrl(posts[0]), 'https://www.pinterest.com/pin/123456/');
    assert.equal(pinterest.getCaptureNode(posts[0]), posts[0]);
  } finally {
    cleanup();
  }
});

test('pin footer is the mount point when the action bar is absent', () => {
  const { document, cleanup } = loadFixture('pinterest/pin-footer');
  try {
    const posts = pinterest.findPosts(document);
    assert.equal(posts.length, 1);

    const pin = posts[0];
    const footer = pin.querySelector('footer');
    assert.ok(footer, 'the pin has its own footer');

    const mount = pinterest.getMountPoint(pin);
    assert.ok(mount);
    assert.equal(mount, footer);
    assert.ok(pin.contains(mount));
    assert.notEqual(mount, document.querySelector('.site-footer'));
  } finally {
    cleanup();
  }
});

test('pinterest methods are total on missing or hostile input', () => {
  assert.deepEqual(pinterest.findPosts(null), []);
  assert.equal(pinterest.getUrl(null), '');
  assert.equal(pinterest.getTitle(null), '');
  assert.deepEqual(pinterest.getAuthor(null), { name: '', handle: '' });
  assert.equal(pinterest.getText(null), '');
  assert.deepEqual(pinterest.getMedia(null), []);
  assert.equal(pinterest.getMountPoint(null), null);
  assert.equal(pinterest.getCaptureNode(null), null);
  assert.equal(collapse(pinterest.getText(null)), '');
});

test('pinterest accessors return null for non-element input instead of echoing it', () => {
  for (const post of [{}, 'x', null, undefined]) {
    assert.equal(
      pinterest.getMountPoint(post),
      null,
      `getMountPoint(${String(post)}) must return null`,
    );
    assert.equal(
      pinterest.getCaptureNode(post),
      null,
      `getCaptureNode(${String(post)}) must return null`,
    );
  }
});
