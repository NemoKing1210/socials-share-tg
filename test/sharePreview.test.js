import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  closeSharePreview,
  isSharePreviewOpen,
  openSharePreview,
} from '../src/ui/sharePreview.js';
import { t } from '../src/i18n/index.js';

/*
 * The "what will be sent" dialog. jsdom has no object-URL support, so the
 * tests install fakes on the jsdom window (the module reads `window.URL` at
 * call time) and restore them afterwards.
 */
function stubObjectUrls(window) {
  const originalCreate = window.URL.createObjectURL;
  const originalRevoke = window.URL.revokeObjectURL;
  const originalScrollTo = window.scrollTo;
  const created = [];
  const revoked = [];
  let sequence = 0;

  window.scrollTo = () => {};
  window.URL.createObjectURL = () => {
    sequence += 1;
    const url = `blob:sst-shareview-${sequence}`;
    created.push(url);
    return url;
  };
  window.URL.revokeObjectURL = (url) => {
    revoked.push(url);
  };

  return {
    created,
    revoked,
    restore() {
      if (originalCreate === undefined) delete window.URL.createObjectURL;
      else window.URL.createObjectURL = originalCreate;
      if (originalRevoke === undefined) delete window.URL.revokeObjectURL;
      else window.URL.revokeObjectURL = originalRevoke;
      if (originalScrollTo === undefined) delete window.scrollTo;
      else window.scrollTo = originalScrollTo;
    },
  };
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Make `auto` resolve to `dark` or `light`, returning a restore function. */
function stubSystemTheme(dark) {
  const original = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: dark === true });
  return () => {
    if (original === undefined) delete globalThis.matchMedia;
    else globalThis.matchMedia = original;
  };
}

test('the link-and-text preview shows the message bubble and the link card', () => {
  const { document, cleanup } = installDom();
  const restoreTheme = stubSystemTheme(true);
  try {
    openSharePreview({
      title: 'Send link and text',
      text: 'Hello world',
      link: { url: 'https://x.com/a/status/1', site: 'X (Twitter)', title: 'Hello title' },
    });

    assert.equal(isSharePreviewOpen(), true);

    const root = document.querySelector('.sst-shareview');
    assert.ok(root, 'the overlay exists');
    assert.equal(root.classList.contains('sst-theme-dark'), true);

    const dialog = root.querySelector('.sst-shareview__dialog');
    assert.equal(dialog.getAttribute('role'), 'dialog');
    assert.equal(dialog.getAttribute('aria-modal'), 'true');
    assert.equal(dialog.getAttribute('aria-label'), 'Send link and text');

    const bubble = root.querySelector('.sst-chat__bubble--out');
    assert.equal(bubble.textContent, 'Hello world', 'the exact message text is shown');

    const card = root.querySelector('.sst-shareview__card');
    assert.ok(card, 'the link card exists');
    assert.equal(card.querySelector('.sst-shareview__card-site').textContent, 'X (Twitter)');
    assert.equal(card.querySelector('.sst-shareview__card-title').textContent, 'Hello title');
    assert.equal(
      card.querySelector('.sst-shareview__card-url').textContent,
      'https://x.com/a/status/1',
    );

    assert.ok(root.textContent.includes(t('preview.note')), 'the dialog says nothing is sent');
    assert.equal(root.querySelector('.sst-shareview__media'), null, 'no image is pending');

    assert.equal(document.documentElement.classList.contains('sst-modal-open'), true);
  } finally {
    closeSharePreview();
    cleanup();
    restoreTheme();
  }
});

test('link only shows the card without a message bubble', () => {
  const { document, cleanup } = installDom();
  try {
    openSharePreview({
      title: 'Send link only',
      link: { url: 'https://x.com/a/status/1', site: 'X (Twitter)', title: 'Hello title' },
    });
    assert.equal(document.querySelector('.sst-chat__bubble--out'), null);
    assert.ok(document.querySelector('.sst-shareview__card'));
  } finally {
    closeSharePreview();
    cleanup();
  }
});

test('a pending image renders a spinner and then the blob once it resolves', async () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);
  const blob = new window.Blob(['png'], { type: 'image/png' });
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });

  try {
    openSharePreview({
      title: 'Send screenshot',
      image: pending,
      alt: 'Screenshot that will be sent',
    });

    const root = document.querySelector('.sst-shareview');
    assert.ok(root.querySelector('.sst-shareview__loading'), 'the spinner is shown first');
    assert.equal(root.querySelector('img.sst-shareview__image'), null);

    release(blob);
    await flush();
    await flush();

    assert.equal(root.querySelector('.sst-shareview__loading'), null, 'the spinner is gone');
    const image = root.querySelector('img.sst-shareview__image');
    assert.ok(image, 'the captured picture is rendered');
    assert.equal(image.getAttribute('src'), stubs.created[0]);
    assert.equal(image.getAttribute('alt'), 'Screenshot that will be sent');
    assert.equal(root.querySelector('.sst-chat'), null, 'an image-only preview has no bubble stream');
  } finally {
    closeSharePreview();
    stubs.restore();
    cleanup();
  }
});

test('a rejected image preview explains the failure instead of throwing', async () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openSharePreview({
      title: 'Send screenshot',
      image: Promise.reject(new Error('capture-failed')),
    });
    await flush();
    await flush();

    const root = document.querySelector('.sst-shareview');
    assert.equal(root.querySelector('.sst-shareview__loading'), null);
    assert.ok(root.querySelector('.sst-shareview__error'), 'the failure is shown inside the dialog');
    assert.ok(root.textContent.includes(t('preview.error')));
    assert.equal(isSharePreviewOpen(), true, 'the dialog stays usable');
  } finally {
    closeSharePreview();
    stubs.restore();
    cleanup();
  }
});

test('closing revokes the object URL once, unlocks scroll and restores focus', async () => {
  const { window, document, cleanup } = installDom('<button id="opener">open</button>');
  const stubs = stubObjectUrls(window);
  const opener = document.getElementById('opener');
  opener.focus();
  const blob = new window.Blob(['png'], { type: 'image/png' });

  try {
    openSharePreview({ title: 'Image', image: Promise.resolve(blob) });
    await flush();
    await flush();

    const url = stubs.created[0];
    assert.ok(url);
    assert.notEqual(document.activeElement, opener, 'focus moved into the dialog');

    closeSharePreview();

    assert.equal(isSharePreviewOpen(), false);
    assert.equal(document.querySelector('.sst-shareview'), null);
    assert.deepEqual(stubs.revoked, [url]);
    assert.equal(document.documentElement.classList.contains('sst-modal-open'), false);
    assert.equal(document.activeElement, opener, 'focus returns to the opener');

    closeSharePreview();
    assert.deepEqual(stubs.revoked, [url], 'a second close revokes nothing again');
  } finally {
    closeSharePreview();
    stubs.restore();
    cleanup();
  }
});

test('Escape, the close button, Done and the overlay all dismiss it', async () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openSharePreview({ title: 'One', text: 'a' });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(isSharePreviewOpen(), false);

    openSharePreview({ title: 'Two', text: 'b' });
    document.querySelector('.sst-shareview__close').click();
    assert.equal(isSharePreviewOpen(), false);

    openSharePreview({ title: 'Three', text: 'c' });
    document.querySelector('.sst-shareview__done').click();
    assert.equal(isSharePreviewOpen(), false);

    openSharePreview({ title: 'Four', text: 'd' });
    document.querySelector('.sst-shareview__dialog')
      .dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(isSharePreviewOpen(), true, 'a pointerdown inside keeps it open');
    document.querySelector('.sst-shareview')
      .dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(isSharePreviewOpen(), false, 'a pointerdown on the overlay closes it');
  } finally {
    closeSharePreview();
    stubs.restore();
    cleanup();
  }
});

test('Tab wraps focus inside the dialog', () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openSharePreview({ title: 'Preview', text: 'hello' });
    const close = document.querySelector('.sst-shareview__close');
    const done = document.querySelector('.sst-shareview__done');
    assert.equal(document.activeElement, close, 'the close button receives focus');

    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.equal(document.activeElement, done);

    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.equal(document.activeElement, close, 'Tab wraps to the first element');

    document.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }),
    );
    assert.equal(document.activeElement, done, 'Shift+Tab wraps to the last element');
  } finally {
    closeSharePreview();
    stubs.restore();
    cleanup();
  }
});

test('a preview without an action offers no Send button', () => {
  const { document, cleanup } = installDom();
  try {
    openSharePreview({ title: 'Preview', text: 'hello' });
    assert.equal(document.querySelector('.sst-shareview__send'), null);
    assert.equal(
      document.querySelector('.sst-shareview__done').classList.contains('sst-shareview__done--quiet'),
      false,
      'Done keeps the primary style when it is the only action',
    );
  } finally {
    closeSharePreview();
    cleanup();
  }
});

test('the Send button closes the dialog and runs the action once', () => {
  const { document, cleanup } = installDom();
  let calls = 0;
  try {
    openSharePreview({
      title: 'Send',
      text: 'hello',
      onSend: () => {
        calls += 1;
      },
    });

    const send = document.querySelector('.sst-shareview__send');
    assert.ok(send, 'the Send button exists');
    assert.equal(send.textContent, t('preview.send'));
    assert.equal(send.type, 'button');
    assert.equal(
      document.querySelector('.sst-shareview__done').classList.contains('sst-shareview__done--quiet'),
      true,
      'Done becomes the secondary action',
    );

    send.click();
    assert.equal(calls, 1, 'the action ran exactly once');
    assert.equal(isSharePreviewOpen(), false, 'the dialog is gone before the action runs');
    assert.equal(document.querySelector('.sst-shareview'), null);
  } finally {
    closeSharePreview();
    cleanup();
  }
});

test('a throwing or rejecting Send action never escapes the click', async () => {
  const { document, cleanup } = installDom();
  const rejections = [];
  const onUnhandled = (reason) => rejections.push(reason);
  process.on('unhandledRejection', onUnhandled);
  try {
    openSharePreview({
      title: 'Broken',
      text: 'hello',
      onSend: () => {
        throw new Error('sync-failure');
      },
    });
    assert.doesNotThrow(() => document.querySelector('.sst-shareview__send').click());

    openSharePreview({
      title: 'Still broken',
      text: 'hello',
      onSend: () => Promise.reject(new Error('async-failure')),
    });
    document.querySelector('.sst-shareview__send').click();
    await flush();
    await flush();

    assert.equal(isSharePreviewOpen(), false);
    assert.equal(rejections.length, 0, 'the swallowed rejection is not unhandled');
  } finally {
    process.off('unhandledRejection', onUnhandled);
    closeSharePreview();
    cleanup();
  }
});

test('opening a second preview closes the first and keeps one dialog', () => {
  const { document, cleanup } = installDom();
  try {
    openSharePreview({ title: 'First', text: 'one' });
    openSharePreview({ title: 'Second', text: 'two' });
    assert.equal(document.querySelectorAll('.sst-shareview').length, 1);
    assert.equal(
      document.querySelector('.sst-shareview__dialog').getAttribute('aria-label'),
      'Second',
    );
  } finally {
    closeSharePreview();
    cleanup();
  }
});

test('the dialog follows the theme setting, not the page theme', () => {
  const { document, cleanup } = installDom('<meta name="color-scheme" content="light">');
  const restoreTheme = stubSystemTheme(true);
  try {
    openSharePreview({ title: 'Themed', text: 'hello' });
    assert.equal(
      document.querySelector('.sst-shareview').classList.contains('sst-theme-dark'),
      true,
      'auto follows the system even when the page is light',
    );
  } finally {
    closeSharePreview();
    cleanup();
    restoreTheme();
  }
});

test('an empty preview says there is nothing to show', () => {
  const { document, cleanup } = installDom();
  try {
    openSharePreview({ title: 'Nothing' });
    assert.ok(document.querySelector('.sst-shareview__empty'));
    assert.equal(
      document.querySelector('.sst-shareview__empty').textContent,
      t('preview.empty'),
    );
  } finally {
    closeSharePreview();
    cleanup();
  }
});

test('a missing body makes opening a no-op instead of throwing', () => {
  const { document, cleanup } = installDom();
  document.body.remove();
  try {
    assert.doesNotThrow(() => openSharePreview({ title: 'x', text: 'y' }));
    assert.equal(isSharePreviewOpen(), false);
  } finally {
    cleanup();
  }
});
