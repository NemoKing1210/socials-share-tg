import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  closePreviewModal,
  isPreviewModalOpen,
  openPreviewModal,
} from '../src/ui/previewModal.js';
import { t } from '../src/i18n/index.js';

/**
 * jsdom has no `URL.createObjectURL`/`revokeObjectURL`, so every test installs
 * fakes on the jsdom window (the module resolves `window.URL` at call time)
 * and restores the originals afterwards.
 */
function stubObjectUrls(window) {
  const originalCreate = window.URL.createObjectURL;
  const originalRevoke = window.URL.revokeObjectURL;
  const originalScrollTo = window.scrollTo;
  const created = [];
  const revoked = [];
  let sequence = 0;

  // jsdom logs "Not implemented"; the scroll lock only needs it to be callable.
  window.scrollTo = () => {};

  window.URL.createObjectURL = () => {
    sequence += 1;
    const url = `blob:sst-test-${sequence}`;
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

function makeBlob(window) {
  return new window.Blob(['pixels'], { type: 'image/png' });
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

test('opening builds the dialog, object-URL image, copy button and download link', () => {
  const { window, document, cleanup } = installDom('<button id="opener">open</button>');
  const stubs = stubObjectUrls(window);
  const opener = document.getElementById('opener');
  opener.focus();

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: async () => {},
    });

    assert.equal(isPreviewModalOpen(), true);

    const root = document.querySelector('.sst-preview');
    assert.ok(root, 'modal root exists');

    const dialog = root.querySelector('.sst-preview__dialog');
    assert.ok(dialog, 'dialog exists');
    assert.equal(dialog.getAttribute('role'), 'dialog');
    assert.equal(dialog.getAttribute('aria-modal'), 'true');

    const image = root.querySelector('img.sst-preview__image');
    assert.ok(image, 'preview image exists');
    assert.equal(image.getAttribute('src'), stubs.created[0]);

    const copy = root.querySelector('.sst-preview__copy');
    assert.ok(copy, 'copy button exists');
    assert.equal(copy.tagName, 'BUTTON');
    assert.equal(copy.textContent.trim(), t('common.copy'));
    assert.equal(copy.disabled, false);

    const actions = root.querySelector('.sst-preview__actions');
    assert.ok(actions, 'actions container exists');
    const link = actions.querySelector('a[download]');
    assert.ok(link, 'download link exists');
    assert.equal(link.getAttribute('download'), 'post.png');
    assert.equal(link.getAttribute('href'), stubs.created[0]);
    assert.equal(link.textContent.trim(), t('common.download'));

    assert.equal(root.querySelector('.sst-preview__bar').textContent.includes('post.png'), true);
    assert.equal(root.textContent.includes(t('toast.captureFailedHint')), true);

    const close = root.querySelector('.sst-preview__close');
    assert.ok(close, 'close button exists');
    assert.equal(close.getAttribute('aria-label'), t('common.close'));

    assert.equal(document.documentElement.classList.contains('sst-modal-open'), true);
    assert.equal(document.activeElement === close, true, 'focus moves into the dialog');
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('the preview modal follows the theme setting, not the host page', () => {
  const { window, document, cleanup } = installDom(
    '<meta name="color-scheme" content="light"><button id="opener">open</button>',
  );
  const stubs = stubObjectUrls(window);
  const restoreTheme = stubSystemTheme(true);

  try {
    openPreviewModal({ blob: makeBlob(window), filename: 'post.png' });
    const root = document.querySelector('.sst-preview');
    assert.ok(root);
    assert.equal(root.classList.contains('sst-theme-dark'), true);
    assert.equal(root.classList.contains('sst-theme-light'), false);
  } finally {
    closePreviewModal();
    stubs.restore();
    restoreTheme();
    cleanup();
  }
});

test('closing revokes the object URL once, unlocks scroll and is idempotent', () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: async () => {},
    });
    const root = document.querySelector('.sst-preview');
    const url = stubs.created[0];

    closePreviewModal();

    assert.equal(isPreviewModalOpen(), false);
    assert.equal(document.querySelector('.sst-preview'), null);
    assert.equal(root.isConnected, false);
    assert.deepEqual(stubs.revoked, [url]);
    assert.equal(document.documentElement.classList.contains('sst-modal-open'), false);

    closePreviewModal();
    assert.deepEqual(stubs.revoked, [url], 'a second close revokes nothing again');
    assert.equal(document.documentElement.classList.contains('sst-modal-open'), false);
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('copy stays open while pending, then shows success and closes on resolve', async () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: () => {
        calls += 1;
        return gate;
      },
    });

    const copy = document.querySelector('.sst-preview__copy');
    copy.click();

    assert.equal(calls, 1);
    assert.equal(copy.disabled, true);
    assert.equal(copy.getAttribute('aria-disabled'), 'true');
    assert.equal(isPreviewModalOpen(), true, 'stays open while the promise is pending');

    await flush();
    assert.equal(isPreviewModalOpen(), true, 'still open after a pending tick');

    release();
    await flush();

    assert.equal(isPreviewModalOpen(), false);
    assert.equal(document.querySelector('.sst-preview'), null);
    assert.deepEqual(stubs.revoked, [stubs.created[0]]);
    assert.ok(document.querySelector('.sst-toast--success'), 'success toast is shown');
    assert.equal(
      document.querySelector('.sst-toast--success').textContent.includes(t('toast.screenshotCopied')),
      true,
    );
  } finally {
    release?.();
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('a rejected copy shows an error toast, stays open and re-enables the button', async () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);
  let rejectCopy;

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: () => new Promise((resolve, reject) => {
        rejectCopy = reject;
      }),
    });

    const copy = document.querySelector('.sst-preview__copy');
    copy.click();
    assert.equal(copy.disabled, true);

    rejectCopy(new Error('clipboard write failed'));
    await flush();

    assert.equal(isPreviewModalOpen(), true, 'stays open after a rejection');
    assert.ok(document.querySelector('.sst-preview'));
    assert.equal(copy.disabled, false);
    assert.equal(copy.getAttribute('aria-disabled'), 'false');
    assert.deepEqual(stubs.revoked, [], 'nothing revoked while still open');

    const errorToast = document.querySelector('.sst-toast--error');
    assert.ok(errorToast, 'error toast is shown');
    assert.equal(errorToast.textContent.includes(t('toast.captureFailed')), true);
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('a missing onCopy follows the success path', async () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openPreviewModal({ blob: makeBlob(window), filename: 'post.png' });
    document.querySelector('.sst-preview__copy').click();
    await flush();

    assert.equal(isPreviewModalOpen(), false);
    assert.ok(document.querySelector('.sst-toast--success'));
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('Escape closes and restores focus to the previously focused element', () => {
  const { window, document, cleanup } = installDom('<button id="opener">open</button>');
  const stubs = stubObjectUrls(window);
  const opener = document.getElementById('opener');
  opener.focus();

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: async () => {},
    });
    assert.equal(document.activeElement === opener, false);

    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    assert.equal(isPreviewModalOpen(), false);
    assert.equal(document.querySelector('.sst-preview'), null);
    assert.equal(document.activeElement, opener);
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('a close-button click closes the modal', () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: async () => {},
    });

    document.querySelector('.sst-preview__close').click();

    assert.equal(isPreviewModalOpen(), false);
    assert.equal(document.querySelector('.sst-preview'), null);
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('pointerdown on the overlay closes, pointerdown inside the dialog does not', () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: async () => {},
    });

    document
      .querySelector('.sst-preview__dialog')
      .dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(isPreviewModalOpen(), true, 'inside pointerdown keeps it open');

    document
      .querySelector('.sst-preview')
      .dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    assert.equal(isPreviewModalOpen(), false, 'overlay pointerdown closes it');
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('Tab and Shift+Tab wrap focus inside the dialog', () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'post.png',
      onCopy: async () => {},
    });

    const root = document.querySelector('.sst-preview');
    const close = root.querySelector('.sst-preview__close');
    const copy = root.querySelector('.sst-preview__copy');
    const download = root.querySelector('.sst-preview__actions a[download]');

    assert.equal(document.activeElement, close, 'first focusable receives focus');

    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.equal(document.activeElement, copy);

    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.equal(document.activeElement, download);

    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.equal(document.activeElement, close, 'Tab wraps to the first element');

    document.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }),
    );
    assert.equal(document.activeElement, download, 'Shift+Tab wraps to the last element');
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('opening a second time closes the first cleanly and leaves exactly one modal', () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);

  try {
    openPreviewModal({
      blob: makeBlob(window),
      filename: 'first.png',
      onCopy: async () => {},
    });
    const firstUrl = stubs.created[0];

    openPreviewModal({
      blob: makeBlob(window),
      filename: 'second.png',
      onCopy: async () => {},
    });

    assert.equal(document.querySelectorAll('.sst-preview').length, 1);
    assert.deepEqual(stubs.revoked, [firstUrl], 'the first object URL is revoked');
    assert.equal(document.documentElement.classList.contains('sst-modal-open'), true);
    assert.equal(
      document.querySelector('.sst-preview').textContent.includes('second.png'),
      true,
    );
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});

test('a missing body makes opening a no-op instead of throwing', () => {
  const { window, document, cleanup } = installDom();
  const stubs = stubObjectUrls(window);
  document.body.remove();

  try {
    assert.equal(document.body, null);
    assert.doesNotThrow(() => {
      openPreviewModal({ blob: makeBlob(window), filename: 'post.png' });
    });
    assert.equal(isPreviewModalOpen(), false);
    assert.equal(document.querySelector('.sst-preview'), null);
    assert.deepEqual(stubs.created, []);
  } finally {
    closePreviewModal();
    stubs.restore();
    cleanup();
  }
});
