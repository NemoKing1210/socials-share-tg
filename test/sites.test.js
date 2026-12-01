import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSite, resolveSite, getSiteById, listSites } from '../src/sites/index.js';
import { getSettings, saveSettings } from '../src/core/settings.js';

function freshStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  return store;
}

const fake = {
  id: 'fake', name: 'Fake', hosts: ['fake.example'], containerSelector: 'main',
  findPosts: () => [], resolvePost: () => null, getMountPoint: () => null,
  getUrl: () => '', getTitle: () => '', getAuthor: () => ({ name: '', handle: '' }),
  getText: () => '', getMedia: () => [], getCaptureNode: (p) => p, getTheme: () => null,
};

test('host suffix resolution matches subdomains', () => {
  registerSite(fake);
  const loc = { hostname: 'm.fake.example', href: 'https://m.fake.example/p/1' };
  assert.equal(resolveSite(loc).id, 'fake');
  assert.equal(getSiteById('fake').name, 'Fake');
  assert.ok(listSites().some((s) => s.id === 'fake'));
});

test('match predicate resolves federated hosts and wins nothing without it', () => {
  registerSite({ ...fake, id: 'fed', hosts: [], match: (loc) => loc.hostname.endsWith('.social') });
  assert.equal(resolveSite({ hostname: 'a.social', href: 'https://a.social/' }).id, 'fed');
  assert.equal(resolveSite({ hostname: 'b.example', href: 'https://b.example/' }), null);
});

test('generic is not resolved while its setting is off', () => {
  freshStorage();
  registerSite({ ...fake, id: 'generic', hosts: [], match: () => true });
  const s = getSettings(); // defaults: sites.generic false
  saveSettings(s);
  assert.equal(resolveSite({ hostname: 'unknown.example', href: 'https://unknown.example/' }), null);
});

test('registering the same id replaces the adapter in place', () => {
  registerSite({ ...fake, id: 'dup-a', hosts: ['a.dup.example'] });
  registerSite({ ...fake, id: 'dup', hosts: ['dup.example'], name: 'first' });
  registerSite({ ...fake, id: 'dup-b', hosts: ['b.dup.example'] });
  const before = listSites().map((adapter) => adapter.id);

  registerSite({ ...fake, id: 'dup', hosts: ['dup.example'], name: 'second' });

  assert.deepEqual(listSites().map((adapter) => adapter.id), before);
  assert.equal(getSiteById('dup').name, 'second');
  assert.equal(before.filter((id) => id === 'dup').length, 1);
});

test('non-object registrations are ignored', () => {
  const before = listSites().length;
  for (const bad of [null, undefined, 42, 'site', true, {}, { id: '' }, { id: 7 }]) {
    registerSite(bad);
  }
  assert.equal(listSites().length, before);
});

test('listSites returns a fresh copy', () => {
  const first = listSites();
  first.push({ id: 'injected' });
  assert.equal(listSites().some((adapter) => adapter.id === 'injected'), false);
});

test('a throwing match predicate does not break resolution', () => {
  freshStorage();
  registerSite({
    ...fake,
    id: 'boom',
    hosts: [],
    match: () => {
      throw new Error('predicate exploded');
    },
  });
  registerSite({ ...fake, id: 'after-boom', hosts: ['match.example'] });

  assert.equal(resolveSite({ hostname: 'match.example', href: 'https://match.example/' }).id, 'after-boom');
  assert.equal(resolveSite({ hostname: 'other.example', href: 'https://other.example/' }), null);
});

test('named adapters resolve regardless of their site setting', () => {
  freshStorage();
  const settings = getSettings();
  settings.sites.twitter = false;
  saveSettings(settings);
  registerSite({ ...fake, id: 'twitter', name: 'Twitter', hosts: ['twitter.example'] });

  assert.equal(
    resolveSite({ hostname: 'twitter.example', href: 'https://twitter.example/' }).id,
    'twitter',
  );
});

test('generic resolves when sites.generic is saved true', () => {
  freshStorage();
  registerSite({ ...fake, id: 'generic', hosts: [], match: () => true });
  const settings = getSettings();
  settings.sites.generic = true;
  saveSettings(settings);

  assert.equal(
    resolveSite({ hostname: 'unknown.example', href: 'https://unknown.example/' }).id,
    'generic',
  );
});
