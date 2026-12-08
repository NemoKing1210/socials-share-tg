import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { SHARE_SEPARATOR_ID } from '../src/core/constants.js';
import { getSettings } from '../src/core/settings.js';
import { t } from '../src/i18n/index.js';
import { getDraft } from '../src/features/settings/panel.js';
import { renderSharing } from '../src/features/settings/tabs/sharing.js';

let env = null;

function setup(seed) {
  const store = new Map();
  if (seed !== undefined) store.set('sst_settings_v1', JSON.stringify(seed));
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  delete globalThis.GM_info;
  env = installDom();
  return env;
}

function teardown() {
  try {
    if (env) {
      for (const button of env.document.querySelectorAll('.sst-toast__close')) button.click();
    }
  } finally {
    if (env) env.cleanup();
    env = null;
    delete globalThis.localStorage;
    delete globalThis.GM_info;
  }
}

function makeContainer() {
  const container = env.document.createElement('div');
  env.document.body.appendChild(container);
  return container;
}

function buttonByText(root, text) {
  return Array.from(root.querySelectorAll('button'))
    .find((button) => button.textContent.trim() === text);
}

function rowIds(container) {
  return Array.from(container.querySelectorAll('.sst-reorder__row'))
    .map((row) => row.dataset.actionId);
}

test('the menu card lists separators as their own rows', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());

    assert.deepEqual(rowIds(container), [
      'linkText', 'separator', 'settings',
      'linkOnly', 'screenshot', 'image', 'copyLink', 'copyText', 'about',
    ]);

    const separatorRow = container.querySelector('.sst-reorder__row--separator');
    assert.ok(separatorRow);
    assert.equal(separatorRow.querySelector('.sst-switch'), null, 'no visibility switch');
    assert.ok(
      separatorRow.querySelector('.sst-reorder__separator'),
      'a divider line stands in for the icon',
    );
    assert.equal(
      separatorRow.querySelector('.sst-reorder__label').textContent,
      t('share.separatorLabel'),
    );
    assert.ok(separatorRow.querySelector('.sst-reorder__remove'), 'a remove button');
    assert.ok(separatorRow.querySelector('.sst-reorder__move-up'), 'an up arrow');
    assert.ok(separatorRow.querySelector('.sst-reorder__move-down'), 'a down arrow');
  } finally {
    teardown();
  }
});

test('Add separator inserts a row above the last action and into the draft', () => {
  setup({ share: { actionOrder: ['linkText', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);

    const addButton = buttonByText(container, t('share.addSeparator'));
    assert.ok(addButton, 'the add control exists');

    // A new divider lands just above the last row, not after it: the menu
    // drops a divider that trails every item, so the end would be invisible.
    addButton.click();
    assert.deepEqual(rowIds(container).slice(-2), [SHARE_SEPARATOR_ID, 'about']);
    assert.equal(
      draft.share.actionOrder.at(-2),
      SHARE_SEPARATOR_ID,
      'the draft mirrors the DOM order',
    );

    // A second click stacks another divider above the first.
    addButton.click();
    assert.deepEqual(rowIds(container).slice(-3), [
      SHARE_SEPARATOR_ID, SHARE_SEPARATOR_ID, 'about',
    ]);
    assert.equal(
      draft.share.actionOrder.filter((id) => id === SHARE_SEPARATOR_ID).length,
      2,
    );
    assert.equal(
      getSettings().share.actionOrder.includes(SHARE_SEPARATOR_ID),
      false,
      'the draft must not persist',
    );
  } finally {
    teardown();
  }
});

test('removing a separator deletes the row and its draft entry', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);

    container.querySelector('.sst-reorder__row--separator')
      .querySelector('.sst-reorder__remove').click();

    assert.equal(container.querySelector('.sst-reorder__row--separator'), null);
    assert.deepEqual(draft.share.actionOrder.slice(0, 2), ['linkText', 'settings']);
    assert.equal(draft.share.actionOrder.includes(SHARE_SEPARATOR_ID), false);
    const rows = container.querySelectorAll('.sst-reorder__row');
    assert.equal(rows[0].querySelector('.sst-reorder__move-up').disabled, true);
  } finally {
    teardown();
  }
});

test('arrows move a separator in the draft and the DOM like any item', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);

    const separatorRow = container.querySelector('.sst-reorder__row--separator');
    separatorRow.querySelector('.sst-reorder__move-up').click();
    assert.deepEqual(rowIds(container).slice(0, 3), ['separator', 'linkText', 'settings']);
    assert.deepEqual(
      draft.share.actionOrder.slice(0, 3),
      ['separator', 'linkText', 'settings'],
    );

    separatorRow.querySelector('.sst-reorder__move-down').click();
    assert.deepEqual(
      draft.share.actionOrder.slice(0, 3),
      ['linkText', 'separator', 'settings'],
    );
    assert.deepEqual(rowIds(container).slice(0, 3), ['linkText', 'separator', 'settings']);
  } finally {
    teardown();
  }
});

test('a pointer drag moves a separator between actions', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings', 'about'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const rows = container.querySelectorAll('.sst-reorder__row');
    const separatorRow = rows[1];
    const targetRow = rows[3];
    const fakeRect = (top, height) => () => ({
      top, bottom: top + height, height, left: 0, right: 300, width: 300,
    });
    separatorRow.getBoundingClientRect = fakeRect(40, 40);
    targetRow.getBoundingClientRect = fakeRect(120, 40);

    separatorRow.querySelector('.sst-reorder__handle').dispatchEvent(
      new env.window.PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: 10, clientY: 55,
      }),
    );
    env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, clientX: 10, clientY: 135,
    }));
    env.document.dispatchEvent(new env.window.PointerEvent('pointerup', { bubbles: true }));

    assert.deepEqual(
      draft.share.actionOrder.slice(0, 4),
      ['linkText', 'settings', 'about', SHARE_SEPARATOR_ID],
    );
  } finally {
    teardown();
  }
});

test('the separator row exposes accessible names', () => {
  setup({ share: { actionOrder: ['separator', 'linkText'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const row = container.querySelector('.sst-reorder__row--separator');
    const label = t('share.separatorLabel');
    assert.equal(
      row.querySelector('.sst-reorder__remove').getAttribute('aria-label'),
      t('share.removeSeparator'),
    );
    assert.equal(
      row.querySelector('.sst-reorder__move-up').getAttribute('aria-label'),
      t('share.moveUp', { item: label }),
    );
    assert.equal(
      row.querySelector('.sst-reorder__move-down').getAttribute('aria-label'),
      t('share.moveDown', { item: label }),
    );
    assert.equal(
      row.querySelector('.sst-reorder__handle').getAttribute('aria-label'),
      t('share.dragHandle', { item: label }),
    );
  } finally {
    teardown();
  }
});

test('a drag lifts the row, follows the pointer and settles it on drop', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const rows = container.querySelectorAll('.sst-reorder__row');
    rows[0].getBoundingClientRect = () => ({
      top: 0, bottom: 56, height: 56, left: 0, right: 300, width: 300,
    });
    rows[1].getBoundingClientRect = () => ({
      top: 56, bottom: 112, height: 56, left: 0, right: 300, width: 300,
    });
    rows[2].getBoundingClientRect = () => ({
      top: 112, bottom: 168, height: 56, left: 0, right: 300, width: 300,
    });

    const handle = rows[0].querySelector('.sst-reorder__handle');
    assert.equal(handle.getAttribute('aria-grabbed'), 'false');
    handle.dispatchEvent(new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: 20,
    }));
    assert.equal(handle.getAttribute('aria-grabbed'), 'true');

    env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, clientX: 10, clientY: 60,
    }));
    assert.ok(rows[0].classList.contains('sst-reorder__row--lifted'),
      'the row floats above the list while dragged');
    assert.ok(rows[0].style.getPropertyValue('--sst-lift-y') !== '');
    assert.equal(draft.share.actionOrder[0], 'separator', 'the move was applied');

    env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, clientX: 10, clientY: 140,
    }));
    env.document.dispatchEvent(new env.window.PointerEvent('pointerup', { bubbles: true }));

    assert.equal(rows[0].classList.contains('sst-reorder__row--lifted'), false,
      'the row rejoins the list on drop');
    assert.equal(rows[0].style.getPropertyValue('--sst-lift-y'), '');
    assert.equal(handle.getAttribute('aria-grabbed'), 'false');
  } finally {
    teardown();
  }
});

test('a still pointer does not lift or animate anything', () => {
  setup({ share: { actionOrder: ['linkText', 'settings'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const row = container.querySelector('.sst-reorder__row');
    let animated = 0;
    row.animate = () => { animated += 1; return { cancel() {} }; };

    row.querySelector('.sst-reorder__handle').dispatchEvent(
      new env.window.PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: 10, clientY: 20,
      }),
    );
    env.document.dispatchEvent(new env.window.PointerEvent('pointerup', { bubbles: true }));

    assert.equal(animated, 0, 'no lift, no settle animation');
    assert.equal(row.classList.contains('sst-reorder__row--lifted'), false);
  } finally {
    teardown();
  }
});

/**
 * jsdom has no layout and `getBoundingClientRect` ignores CSS transforms, so a
 * plain stub cannot reproduce the bug where the dragged row found *itself*
 * under the pointer. These tests model the transform explicitly: each row's
 * painted top is its laid-out slot plus the lift it currently carries, which
 * is exactly what a real engine reports.
 */
function modelLayout(card, slotHeight) {
  // Slots are read from the card's *current* children: after a swap the rows
  // really have moved, and a stale list would report old positions.
  const slotOf = (row) => Array.prototype.indexOf.call(
    card.querySelectorAll('.sst-reorder__row'),
    row,
  );
  const paintedTop = (row) => {
    const lift = row.classList.contains('sst-reorder__row--lifted')
      ? Number.parseFloat(row.style.getPropertyValue('--sst-lift-y')) || 0
      : 0;
    return slotOf(row) * slotHeight + lift;
  };
  for (const row of card.querySelectorAll('.sst-reorder__row')) {
    row.getBoundingClientRect = () => {
      const top = paintedTop(row);
      return { top, bottom: top + slotHeight, height: slotHeight, left: 0, right: 300, width: 300 };
    };
  }
}

function dragTo(row, points) {
  row.querySelector('.sst-reorder__handle').dispatchEvent(
    new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: points[0],
    }),
  );
  for (const y of points.slice(1)) {
    env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, clientX: 10, clientY: y,
    }));
  }
  env.document.dispatchEvent(new env.window.PointerEvent('pointerup', { bubbles: true }));
}

test('a drag downwards moves the row, not just upwards', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot', 'image'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const rows = container.querySelectorAll('.sst-reorder__row');
    const first = rows[0];
    modelLayout(container, 56);

    // Grab the first row near its top and move in small steps, the way a real
    // pointer does. A single big jump hides the bug: the hit test has to stop
    // finding the dragged row itself under the pointer at every step.
    dragTo(first, [20, 40, 60, 80, 100, 120, 140, 160, 180, 200]);

    assert.deepEqual(draft.share.actionOrder.slice(0, 4), [
      'linkOnly', 'screenshot', 'image', 'linkText',
    ]);
    assert.equal(
      Array.prototype.indexOf.call(
        container.querySelectorAll('.sst-reorder__row'),
        first,
      ),
      3,
      'the dragged row ends up last',
    );
  } finally {
    teardown();
  }
});

test('dragging down and back up returns the row to its slot', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot', 'image'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const rows = container.querySelectorAll('.sst-reorder__row');
    modelLayout(container, 56);

    // Down past two rows, then all the way back above the first slot.
    dragTo(rows[0], [20, 140, 200, 140, 24]);

    assert.equal(draft.share.actionOrder[0], 'linkText', 'back at the top');
    assert.deepEqual(draft.share.actionOrder.slice(0, 4), [
      'linkText', 'linkOnly', 'screenshot', 'image',
    ]);
  } finally {
    teardown();
  }
});

test('the dragged row stays under the pointer while slots swap beneath it', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const rows = container.querySelectorAll('.sst-reorder__row');
    const first = rows[0];
    modelLayout(container, 56);

    const handle = first.querySelector('.sst-reorder__handle');
    handle.dispatchEvent(new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: 20,
    }));
    for (const y of [80, 140]) {
      env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
        bubbles: true, clientX: 10, clientY: y,
      }));
      // Painted top must track the pointer's grabbed point (20px into the row).
      const painted = first.getBoundingClientRect().top;
      assert.ok(
        Math.abs(painted - (y - 20)) < 1,
        `row follows the pointer at y=${y}: painted ${painted}`,
      );
    }
    env.document.dispatchEvent(new env.window.PointerEvent('pointerup', { bubbles: true }));
  } finally {
    teardown();
  }
});
