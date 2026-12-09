import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  buildMenuItems,
  copyLink,
  copyText,
  registerScreenshotActions,
  setPanelOpener,
} from '../src/features/share/actions.js';
import { ACTION_ICONS } from '../src/ui/icons.js';
import { t } from '../src/i18n/index.js';

const POST = {};

function makeAdapter(overrides = {}) {
  return {
    id: 'twitter',
    name: 'X (Twitter)',
    getUrl: () => 'https://x.com/a/status/1',
    getTitle: () => 'Hello title',
    getAuthor: () => ({ name: 'Ann', handle: '@ann' }),
    getText: () => 'Hello world',
    getMedia: () => ['https://x.com/a.jpg'],
    ...overrides,
  };
}

function stubSettings(share = {}) {
  globalThis.localStorage = {
    getItem: (key) => (key === 'sst_settings_v1' ? JSON.stringify({ share }) : null),
    setItem() {},
    removeItem() {},
  };
}

function restoreSettings() {
  delete globalThis.localStorage;
}

function ids(items) {
  return items.map((item) => (item ? item.id : null));
}

// Must stay first: module state has no screenshot handlers yet.
test('menu order before screenshot handlers are registered', () => {
  stubSettings();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    assert.deepEqual(ids(items), [
      'linkText',
      'linkOnly',
      'copyLink',
      'copyText',
      null,
      'settings',
      'about',
    ]);
    assert.equal(items[0].label, t('menu.linkText'));
    assert.equal(items[0].icon, ACTION_ICONS.link);
    assert.equal(items[1].icon, ACTION_ICONS.link);
    assert.equal(items[2].icon, ACTION_ICONS.copy);
    assert.equal(items[3].icon, ACTION_ICONS.text);
    assert.equal(items[5].icon, ACTION_ICONS.settings);
    assert.equal(items[6].icon, ACTION_ICONS.info);
  } finally {
    restoreSettings();
  }
});

test('registered screenshot handlers insert both items after link only', () => {
  const screenshot = () => {};
  const image = () => {};
  registerScreenshotActions({ screenshot, image });
  stubSettings();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    assert.deepEqual(ids(items), [
      'linkText',
      'linkOnly',
      'screenshot',
      'image',
      'copyLink',
      'copyText',
      null,
      'settings',
      'about',
    ]);
    assert.equal(items[2].icon, ACTION_ICONS.screenshot);
    assert.equal(items[2].hint, t('menu.screenshotHint'));
    assert.equal(items[3].icon, ACTION_ICONS.image);
    assert.equal(items[3].hint, t('menu.imageHint'));
  } finally {
    restoreSettings();
  }
});

test('copyText and image are omitted when there is nothing to share', () => {
  stubSettings();
  try {
    const adapter = makeAdapter({
      getText: () => '   \n ',
      getMedia: () => [],
    });
    const list = ids(buildMenuItems({ adapter, post: POST }));
    assert.ok(!list.includes('copyText'), 'copyText is omitted for whitespace text');
    assert.ok(!list.includes('image'), 'image is omitted without media');
    assert.ok(list.includes('screenshot'), 'screenshot stays available');
  } finally {
    restoreSettings();
  }
});

test('a disabled copyLink switch omits the item', () => {
  stubSettings({ actions: { copyLink: false } });
  try {
    const list = ids(buildMenuItems({ adapter: makeAdapter(), post: POST }));
    assert.ok(!list.includes('copyLink'));
    assert.ok(list.includes('copyText'));
  } finally {
    restoreSettings();
  }
});

test('a throwing adapter getter omits that item instead of throwing', () => {
  stubSettings();
  try {
    const adapter = makeAdapter({
      getText: () => { throw new Error('selector'); },
      getMedia: () => { throw new Error('selector'); },
    });
    let list;
    assert.doesNotThrow(() => {
      list = ids(buildMenuItems({ adapter, post: POST }));
    });
    assert.ok(!list.includes('copyText'));
    assert.ok(!list.includes('image'));
  } finally {
    restoreSettings();
  }
});

test('settings and about items open the panel on their tab', () => {
  stubSettings();
  const opened = [];
  setPanelOpener((tab) => opened.push(tab));
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    items.find((item) => item && item.id === 'settings').onSelect();
    items.find((item) => item && item.id === 'about').onSelect();
    assert.deepEqual(opened, ['share', 'about']);
  } finally {
    setPanelOpener(() => {});
    restoreSettings();
  }
});

test('copyLink writes the URL and its toast action calls openShare', async () => {
  const env = installDom();
  stubSettings();
  const copied = [];
  Object.defineProperty(env.window.navigator, 'clipboard', {
    value: { writeText: async (text) => { copied.push(text); } },
    configurable: true,
  });
  const opened = [];
  const stub = { location: { href: '' } };
  const originalOpen = env.window.open;
  env.window.open = (...args) => {
    opened.push(args);
    return stub;
  };
  try {
    const result = await copyLink({ adapter: makeAdapter(), post: POST });
    assert.equal(result, true);
    assert.deepEqual(copied, ['https://x.com/a/status/1']);

    const toast = env.document.querySelector('.sst-toast');
    assert.ok(toast);
    assert.equal(
      toast.querySelector('.sst-toast__title').textContent,
      t('toast.linkCopied'),
    );
    const action = toast.querySelector('.sst-toast__action');
    assert.ok(action, 'the toast offers Open Telegram');
    assert.equal(action.textContent, t('toast.openTelegramAction'));

    action.click();
    assert.deepEqual(opened, [['', '_blank']], 'the action opens a blank tab inside the gesture');
    assert.equal(
      stub.location.href,
      'https://t.me/share/url?url=https%3A%2F%2Fx.com%2Fa%2Fstatus%2F1',
    );
  } finally {
    env.window.open = originalOpen;
    restoreSettings();
    env.cleanup();
  }
});

test('copyText writes the built text and offers Open Telegram when a URL exists', async () => {
  const env = installDom();
  stubSettings();
  const copied = [];
  Object.defineProperty(env.window.navigator, 'clipboard', {
    value: { writeText: async (text) => { copied.push(text); } },
    configurable: true,
  });
  try {
    const result = await copyText({ adapter: makeAdapter(), post: POST });
    assert.equal(result, true);
    assert.deepEqual(copied, ['Hello world']);
    const toast = env.document.querySelector('.sst-toast');
    assert.equal(
      toast.querySelector('.sst-toast__title').textContent,
      t('toast.textCopied'),
    );
    assert.ok(toast.querySelector('.sst-toast__action'));
  } finally {
    restoreSettings();
    env.cleanup();
  }
});

test('copyLink never throws and reports a failure when the adapter URL is unusable', async () => {
  const env = installDom();
  stubSettings();
  try {
    const adapter = makeAdapter({ getUrl: () => { throw new Error('boom'); } });
    let result;
    await assert.doesNotReject(async () => {
      result = await copyLink({ adapter, post: POST });
    });
    assert.equal(result, false);
    const toast = env.document.querySelector('.sst-toast');
    assert.ok(toast, 'an error toast is shown');
    assert.equal(
      toast.querySelector('.sst-toast__title').textContent,
      t('toast.shareBlocked'),
    );
  } finally {
    restoreSettings();
    env.cleanup();
  }
});

/**
 * Stub settings for the order tests. The visibility map carries every id, as
 * `normalizeSettings` would produce; only `actionOrder` varies.
 */
function stubOrder(order) {
  // Make screenshot/image availability independent of test order: both
  // handlers are registered, so only content gating can remove them.
  registerScreenshotActions({ screenshot: () => {}, image: () => {} });
  globalThis.localStorage = {
    getItem: (key) => (key === 'sst_settings_v1'
      ? JSON.stringify({
        share: {
          actions: {
            linkText: true, linkOnly: true, screenshot: true, image: true,
            copyLink: true, copyText: true, settings: true, about: true,
          },
          actionOrder: order,
        },
      })
      : null),
    setItem() {},
    removeItem() {},
  };
}

test('a user-placed separator keeps its position and repeats', () => {
  stubOrder(['linkText', 'separator', 'settings', 'separator', 'about']);
  try {
    const list = ids(buildMenuItems({ adapter: makeAdapter(), post: POST }));
    assert.deepEqual(list.slice(0, 5), [
      'linkText', null, 'settings', null, 'about',
    ]);
  } finally {
    restoreSettings();
  }
});

test('leading, trailing and doubled dividers are collapsed', () => {
  stubOrder(['separator', 'linkText', 'separator', 'separator', 'settings', 'separator']);
  try {
    const list = ids(buildMenuItems({ adapter: makeAdapter(), post: POST }));
    assert.equal(list[0], 'linkText', 'no leading divider');
    assert.equal(list[1], null, 'one divider between the entries');
    assert.equal(list[2], 'settings');
    assert.equal(list[3], null, 'the divider before the appended actions survives');
    // Leading is gone, the doubled pair between linkText and Settings is one,
    // and the "trailing" divider now separates the appended actions.
    assert.equal(list.filter((id) => id === null).length, 2);
  } finally {
    restoreSettings();
  }
});

test('a hidden item between two dividers collapses them into one', () => {
  stubOrder(['linkText', 'separator', 'copyText', 'separator', 'settings']);
  try {
    const adapter = makeAdapter({ getText: () => '   ' });
    const list = ids(buildMenuItems({ adapter, post: POST }));
    assert.deepEqual(list.slice(0, 3), ['linkText', null, 'settings']);
  } finally {
    restoreSettings();
  }
});

test('custom order is honoured for actions and system items', () => {
  stubOrder(['about', 'copyText', 'linkText', 'settings']);
  try {
    const list = ids(buildMenuItems({ adapter: makeAdapter(), post: POST }));
    // Missing ids are appended in their default order by normalization. About
    // leads without a separator; Settings gets the only separator once
    // actions precede it.
    // The separator is a real entry now: missing ids are appended in their
    // default order, and no implicit divider is inserted before Settings.
    assert.deepEqual(list, [
      'about', 'copyText', 'linkText', 'settings',
      'linkOnly', 'screenshot', 'image', 'copyLink',
    ]);
  } finally {
    restoreSettings();
  }
});

test('settings first means no leading separator', () => {
  stubOrder(['settings', 'about', 'linkText']);
  try {
    const list = ids(buildMenuItems({ adapter: makeAdapter(), post: POST }));
    assert.deepEqual(list, [
      'settings', 'about', 'linkText',
      'linkOnly', 'screenshot', 'image', 'copyLink', 'copyText',
    ]);
  } finally {
    restoreSettings();
  }
});

test('hidden system items are omitted', () => {
  stubSettings({ actions: { settings: false, about: false } });
  try {
    const list = ids(buildMenuItems({ adapter: makeAdapter(), post: POST }));
    assert.ok(!list.includes('settings'));
    assert.ok(!list.includes('about'));
    assert.equal(list[list.length - 1], 'copyText');
    assert.ok(!list.includes(null), 'no trailing separator');
  } finally {
    restoreSettings();
  }
});

test('a fully hidden menu returns an empty list', () => {
  stubSettings({
    actions: {
      linkText: false, linkOnly: false, screenshot: false, image: false,
      copyLink: false, copyText: false, settings: false, about: false,
    },
  });
  try {
    assert.deepEqual(buildMenuItems({ adapter: makeAdapter(), post: POST }), []);
  } finally {
    restoreSettings();
  }
});

test('menu hints are shown by default and dropped when showHints is off', () => {
  stubSettings();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    const image = items.find((item) => item && item.id === 'image');
    assert.ok(image, 'image needs a registered handler from an earlier test');
    assert.equal(image.hint, t('menu.imageHint'), 'hints are on by default');
  } finally {
    restoreSettings();
  }

  stubSettings({ showHints: false });
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    for (const item of items) {
      if (!item) continue;
      assert.equal('hint' in item, false, `${item.id} carries no hint`);
      assert.ok(item.label, 'the label survives');
      assert.equal(typeof item.onSelect, 'function', 'the handler survives');
    }
  } finally {
    restoreSettings();
  }
});

test('content gating still applies regardless of order', () => {
  stubOrder(['copyLink', 'linkText']);
  try {
    const adapter = makeAdapter({ getText: () => '   ', getMedia: () => [] });
    // copyText (whitespace text) and image (no media) are skipped wherever
    // they sit; the rest keep their configured positions.
    assert.deepEqual(ids(buildMenuItems({ adapter, post: POST })), [
      'copyLink', 'linkText', 'linkOnly', 'screenshot',
      'settings', 'about',
    ]);
  } finally {
    restoreSettings();
  }
});

/** Settings with per-entry overrides, registered handlers and a fixed order. */
function stubOptions({ order, itemOptions, showHints = true }) {
  registerScreenshotActions({ screenshot: () => {}, image: () => {} });
  globalThis.localStorage = {
    getItem: (key) => (key === 'sst_settings_v1'
      ? JSON.stringify({
        share: {
          actions: {
            linkText: true, linkOnly: true, screenshot: true, image: true,
            copyLink: true, copyText: true, settings: true, about: true,
          },
          actionOrder: order,
          itemOptions,
          showHints,
        },
      })
      : null),
    setItem() {},
    removeItem() {},
  };
}

test('a custom title replaces the label and a custom description the hint', () => {
  stubOptions({
    order: ['linkText', 'image', 'settings'],
    itemOptions: {
      linkText: { title: 'Send to chat', hint: 'Opens Telegram in a new tab' },
      image: { title: 'Picture' },
    },
  });
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    const linkText = items.find((item) => item && item.id === 'linkText');
    assert.equal(linkText.label, 'Send to chat');
    assert.equal(linkText.hint, 'Opens Telegram in a new tab');
    assert.equal(linkText.hasHint, true);
    assert.equal(linkText.showHint, true);

    const image = items.find((item) => item && item.id === 'image');
    assert.equal(image.label, 'Picture');
    assert.equal(image.hint, t('menu.imageHint'), 'the built-in description stays');
  } finally {
    restoreSettings();
  }
});

test('a per-item description switch hides only that item’s hint', () => {
  stubOptions({
    order: ['linkText', 'screenshot', 'image', 'settings'],
    itemOptions: {
      linkText: { hint: 'Custom description', showHint: false },
      image: { showHint: false },
    },
  });
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    const linkText = items.find((item) => item && item.id === 'linkText');
    assert.equal('hint' in linkText, false, 'its own hint is hidden despite the custom text');
    assert.equal(linkText.showHint, false);
    assert.equal(linkText.hasHint, true, 'the entry still has a description to switch back on');

    const screenshot = items.find((item) => item && item.id === 'screenshot');
    assert.equal(screenshot.hint, t('menu.screenshotHint'), 'neighbours are untouched');

    const image = items.find((item) => item && item.id === 'image');
    assert.equal('hint' in image, false, 'a switched-off built-in hint is dropped');
  } finally {
    restoreSettings();
  }
});

test('the global switch overrides a per-item description', () => {
  stubOptions({
    order: ['screenshot', 'settings'],
    itemOptions: { screenshot: { hint: 'Custom' } },
    showHints: false,
  });
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    const screenshot = items.find((item) => item && item.id === 'screenshot');
    assert.equal('hint' in screenshot, false);
    assert.equal(screenshot.showHint, false);
    assert.equal(screenshot.label, t('menu.screenshot'), 'the title is unaffected');
  } finally {
    restoreSettings();
  }
});

test('a titled separator carries its title and survives collapsing as a divider', () => {
  stubOptions({
    order: ['linkText', 'separator-1', 'separator-2', 'separator', 'settings'],
    itemOptions: {
      'separator-1': { title: 'More' },
      'separator-2': { title: 'Even more' },
    },
  });
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    // Two adjacent titled dividers collapse to the first: a title may not be
    // stranded next to the rule of the divider that follows it.
    const afterLink = items[1];
    assert.equal(afterLink.separator, true);
    assert.equal(afterLink.label, 'More');
    assert.equal(items[2].id, 'settings');
  } finally {
    restoreSettings();
  }
});

test('a titled separator after the last item is dropped like any divider', () => {
  // Every action is present, so normalization appends nothing after the
  // divider and it really is trailing.
  stubOptions({
    order: [
      'linkText', 'linkOnly', 'screenshot', 'image',
      'copyLink', 'copyText', 'settings', 'about', 'separator-1',
    ],
    itemOptions: { 'separator-1': { title: 'Trailing' } },
  });
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    assert.equal(items.some((item) => item && item.separator === true), false);
    assert.equal(items.some((item) => item && item.label === 'Trailing'), false);
  } finally {
    restoreSettings();
  }
});

test('the sending actions carry a preview; copying and system items do not', () => {
  registerScreenshotActions({ screenshot: () => {}, image: () => {} });
  stubSettings();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    const byId = (id) => items.find((item) => item && item.id === id);
    for (const id of ['linkText', 'linkOnly', 'screenshot', 'image']) {
      assert.equal(typeof byId(id).preview, 'function', `${id} has a preview`);
    }
    for (const id of ['copyLink', 'copyText', 'settings', 'about']) {
      assert.equal('preview' in byId(id), false, `${id} has no preview`);
    }
  } finally {
    restoreSettings();
  }
});

test('the link-and-text preview opens the dialog with the templated text and card', async () => {
  stubSettings({ textTemplate: '{title}\n{text}' });
  const { document, cleanup } = installDom();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    const item = items.find((entry) => entry && entry.id === 'linkText');
    item.preview();

    const root = document.querySelector('.sst-shareview');
    assert.ok(root, 'the preview dialog opens');
    assert.equal(root.querySelector('.sst-chat__bubble--out').textContent, 'Hello title Hello world');
    const card = root.querySelector('.sst-shareview__card');
    assert.equal(card.querySelector('.sst-shareview__card-site').textContent, 'X (Twitter)');
    assert.equal(card.querySelector('.sst-shareview__card-title').textContent, 'Hello title');
    assert.equal(
      card.querySelector('.sst-shareview__card-url').textContent,
      'https://x.com/a/status/1',
    );
    assert.equal(root.querySelector('.sst-shareview__media'), null);
  } finally {
    const { closeSharePreview } = await import('../src/ui/sharePreview.js');
    closeSharePreview();
    cleanup();
    restoreSettings();
  }
});

test('the link-only preview shows the card and no message text', async () => {
  stubSettings();
  const { document, cleanup } = installDom();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    items.find((entry) => entry && entry.id === 'linkOnly').preview();

    const root = document.querySelector('.sst-shareview');
    assert.equal(root.querySelector('.sst-chat__bubble--out'), null);
    assert.ok(root.querySelector('.sst-shareview__card'));
  } finally {
    const { closeSharePreview } = await import('../src/ui/sharePreview.js');
    closeSharePreview();
    cleanup();
    restoreSettings();
  }
});

test('the screenshot preview renders the blob the preview handler resolves', async () => {
  const blob = new Blob(['png'], { type: 'image/png' });
  let received = null;
  registerScreenshotActions({
    screenshot: () => {},
    image: () => {},
    screenshotPreview: (ctx) => {
      received = ctx;
      return Promise.resolve(blob);
    },
  });
  stubSettings();
  const { window, document, cleanup } = installDom();
  const originalCreate = window.URL.createObjectURL;
  const originalRevoke = window.URL.revokeObjectURL;
  window.scrollTo = () => {};
  const created = [];
  window.URL.createObjectURL = (value) => {
    created.push(value);
    return 'blob:sst-action-preview';
  };
  window.URL.revokeObjectURL = () => {};
  const adapter = makeAdapter();

  try {
    const items = buildMenuItems({ adapter, post: POST });
    items.find((entry) => entry && entry.id === 'screenshot').preview();
    assert.equal(received.adapter, adapter, 'the preview factory receives the post context');

    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.deepEqual(created, [blob], 'the captured blob becomes an object URL');
    const image = document.querySelector('.sst-shareview__image');
    assert.ok(image, 'the screenshot is rendered in the dialog');
    assert.equal(image.getAttribute('src'), 'blob:sst-action-preview');
    assert.equal(image.getAttribute('alt'), t('preview.screenshotAlt'));
  } finally {
    const { closeSharePreview } = await import('../src/ui/sharePreview.js');
    closeSharePreview();
    if (originalCreate === undefined) delete window.URL.createObjectURL;
    else window.URL.createObjectURL = originalCreate;
    if (originalRevoke === undefined) delete window.URL.revokeObjectURL;
    else window.URL.revokeObjectURL = originalRevoke;
    cleanup();
    restoreSettings();
  }
});

test('the preview Send button runs the same action as the menu row', async () => {
  const calls = [];
  registerScreenshotActions({
    screenshot: (ctx) => {
      calls.push(ctx);
    },
    image: () => {},
  });
  stubSettings();
  const { window, document, cleanup } = installDom();
  const originalOpen = window.open;
  const tabs = [];
  window.open = () => {
    const tab = { location: { href: '' } };
    tabs.push(tab);
    return tab;
  };
  const adapter = makeAdapter();

  try {
    const items = buildMenuItems({ adapter, post: POST });

    items.find((entry) => entry && entry.id === 'linkText').preview();
    document.querySelector('.sst-shareview__send').click();
    assert.equal(tabs.length, 1, 'the link action opens Telegram from the dialog');
    assert.match(tabs[0].location.href, /^https:\/\/t\.me\/share\/url\?/);
    assert.equal(document.querySelector('.sst-shareview'), null, 'the dialog closes first');

    items.find((entry) => entry && entry.id === 'screenshot').preview();
    document.querySelector('.sst-shareview__send').click();
    assert.equal(calls.length, 1, 'the screenshot handler runs from the dialog');
    assert.equal(calls[0].adapter, adapter);
    assert.equal(calls[0].post, POST);
  } finally {
    const { closeSharePreview } = await import('../src/ui/sharePreview.js');
    closeSharePreview();
    window.open = originalOpen;
    cleanup();
    restoreSettings();
  }
});

test('choosing per-entry titles renames the preview dialog heading', async () => {
  stubOptions({
    order: ['linkText'],
    itemOptions: { linkText: { title: 'Send to chat' } },
  });
  const { document, cleanup } = installDom();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    const item = items.find((entry) => entry && entry.id === 'linkText');
    // The menu passes the row's visible (possibly renamed) label.
    item.preview(item.label);
    assert.equal(
      document.querySelector('.sst-shareview__dialog').getAttribute('aria-label'),
      'Send to chat',
    );
  } finally {
    const { closeSharePreview } = await import('../src/ui/sharePreview.js');
    closeSharePreview();
    cleanup();
    restoreSettings();
  }
});

test('a media preview without a registered factory still opens and explains', async () => {
  registerScreenshotActions({ screenshot: () => {}, image: () => {} });
  stubSettings();
  const { document, cleanup } = installDom();
  try {
    const items = buildMenuItems({ adapter: makeAdapter(), post: POST });
    items.find((entry) => entry && entry.id === 'image').preview();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const root = document.querySelector('.sst-shareview');
    assert.ok(root, 'the dialog still opens');
    assert.ok(root.querySelector('.sst-shareview__error'), 'the missing factory is explained');
  } finally {
    const { closeSharePreview } = await import('../src/ui/sharePreview.js');
    closeSharePreview();
    cleanup();
    restoreSettings();
  }
});
