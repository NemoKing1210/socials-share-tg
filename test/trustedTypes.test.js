/**
 * Trusted Types hardening.
 *
 * YouTube (and other Google properties) ship
 * `require-trusted-types-for 'script'`, and under it every `innerHTML`-class
 * sink throws on a plain string. Before this was handled, the share button was
 * created and then threw on `button.innerHTML = TELEGRAM_ICON`; the error was
 * swallowed, so YouTube simply showed no button at all.
 *
 * These tests run the real UI builders against a window that enforces the
 * policy, so a regression fails here instead of silently on YouTube.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { enforceTrustedTypes } from './helpers/trustedTypes.js';

test('the helper really blocks innerHTML, so the assertions below mean something', () => {
  const { document } = installDom('<div id="host"></div>');
  const restore = enforceTrustedTypes(document.defaultView);
  const node = document.createElement('div');
  assert.throws(() => { node.innerHTML = '<b>x</b>'; }, /TrustedHTML/);
  restore();
  node.innerHTML = '<b>x</b>';
  assert.equal(node.innerHTML, '<b>x</b>');
});

test('createShareButton builds its icon without an innerHTML sink', async () => {
  const { document, cleanup } = installDom('<main><div class="actions"></div></main>');
  const { window } = document.defaultView;
  const restore = enforceTrustedTypes(window);
  try {
    const { createShareButton } = await import('../src/features/shareButton/inject.js');
    const button = createShareButton({ id: 'youtube' }, null, () => {});

    assert.ok(button.querySelector('svg'), 'the icon SVG is present');
    assert.equal(button.querySelector('svg').getAttribute('viewBox'), '0 0 240 240');
    assert.ok(button.querySelector('svg circle'), 'the brand disc is a real SVG element');
  } finally {
    restore();
    cleanup();
  }
});

test('mountShareButton mounts on a Trusted Types page', async () => {
  const { document, cleanup } = installDom('<main><article><div class="actions"></div></article></main>');
  const { window } = document.defaultView;
  const restore = enforceTrustedTypes(window);
  try {
    const { mountShareButton } = await import('../src/features/shareButton/inject.js');
    const post = document.querySelector('article');
    const adapter = { id: 'youtube', getMountPoint: (node) => node.querySelector('.actions') };

    const ok = mountShareButton(adapter, post, () => {});

    assert.equal(ok, true, 'mounting must succeed under Trusted Types');
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 1);
    assert.equal(post.hasAttribute('data-sst-mounted'), true);
  } finally {
    restore();
    cleanup();
  }
});

test('toasts, the share menu and the settings nav render under Trusted Types', async () => {
  const { document, cleanup } = installDom('<body></body>', { url: 'https://www.youtube.com/watch?v=1' });
  const { window } = document.defaultView;
  const restore = enforceTrustedTypes(window);
  try {
    const { showToast } = await import('../src/ui/toast.js');
    const { openShareMenu, closeShareMenu } = await import('../src/ui/shareMenu.js');
    const { initSettingsFeature, openSettings } = await import('../src/features/settings/index.js');
    const { closeSettingsPanel } = await import('../src/features/settings/panel.js');

    showToast({ type: 'success', title: 'Hello', icon: 'telegram' });
    assert.ok(document.querySelector('.sst-toast svg circle'), 'the toast shows the Telegram mark');

    const anchor = document.createElement('button');
    document.body.appendChild(anchor);
    openShareMenu({ anchor, items: [{ id: 'copyLink', label: 'Copy link', icon: 'copy', onSelect() {} }] });
    assert.ok(document.querySelector('.sst-menu svg'), 'the share menu renders its icons');

    initSettingsFeature();
    openSettings('general');
    assert.ok(document.querySelector('.sst-panel__nav svg'), 'the settings nav renders its icons');

    closeSettingsPanel();
    closeShareMenu();
  } finally {
    restore();
    cleanup();
  }
});
