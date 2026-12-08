import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { SHARE_SEPARATOR_ID } from '../src/core/constants.js';
import { getSettings } from '../src/core/settings.js';
import { t } from '../src/i18n/index.js';
import { getDraft } from '../src/features/settings/panel.js';
import { isReorderDragging } from '../src/features/settings/reorderState.js';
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
    // Each new divider gets its own id so it can carry its own title.
    addButton.click();
    assert.deepEqual(rowIds(container).slice(-2), ['separator-1', 'about']);
    assert.equal(
      draft.share.actionOrder.at(-2),
      'separator-1',
      'the draft mirrors the DOM order',
    );

    // A second click stacks another divider above the first.
    addButton.click();
    assert.deepEqual(rowIds(container).slice(-3), [
      'separator-1', 'separator-2', 'about',
    ]);
    assert.equal(
      draft.share.actionOrder.filter((id) => id.startsWith('separator')).length,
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
      bubbles: true, buttons: 1, clientX: 10, clientY: 135,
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
      bubbles: true, buttons: 1, clientX: 10, clientY: 60,
    }));
    assert.ok(rows[0].classList.contains('sst-reorder__row--lifted'),
      'the row floats above the list while dragged');
    assert.ok(rows[0].style.getPropertyValue('--sst-lift-y') !== '');
    assert.equal(draft.share.actionOrder[0], 'separator', 'the move was applied');

    env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, buttons: 1, clientX: 10, clientY: 140,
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
      bubbles: true, buttons: 1, clientX: 10, clientY: y,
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
        bubbles: true, buttons: 1, clientX: 10, clientY: y,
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

test('a missing draft order is rebuilt from the DOM, never left stale', () => {
  // A record whose `actionOrder` is not an array still normalises to a full
  // order, but the card must not depend on that: moving and removing resync
  // the draft from the rows the user actually sees.
  setup();
  try {
    const draft = getDraft();
    delete draft.share.actionOrder;
    const container = makeContainer();
    renderSharing(container, draft);

    const rows = container.querySelectorAll('.sst-reorder__row');
    rows[1].querySelector('.sst-reorder__move-up').click();
    assert.deepEqual(
      draft.share.actionOrder.slice(0, 2),
      ['linkOnly', 'linkText'],
      'the draft now mirrors the DOM',
    );

    const separator = container.querySelector('.sst-reorder__row--separator');
    if (separator) separator.querySelector('.sst-reorder__remove').click();
    assert.ok(Array.isArray(draft.share.actionOrder));
  } finally {
    teardown();
  }
});

test('a lost pointerup stops the row following the pointer', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const first = container.querySelector('.sst-reorder__row');
    modelLayout(container, 56);

    const handle = first.querySelector('.sst-reorder__handle');
    handle.dispatchEvent(new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: 20,
    }));
    env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, buttons: 1, clientX: 10, clientY: 120,
    }));
    assert.ok(isReorderDragging(), 'the drag is live');
    const orderAfterFirstMove = draft.share.actionOrder.slice();

    // The pointer was released outside the window: no pointerup ever arrives.
    // A later move event with no buttons pressed must end the drag instead of
    // dragging the row around by a ghost pointer.
    env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
      bubbles: true, buttons: 0, clientX: 10, clientY: 20,
    }));

    assert.equal(isReorderDragging(), false, 'the drag released itself');
    assert.equal(first.classList.contains('sst-reorder__row--lifted'), false);
    assert.deepEqual(draft.share.actionOrder.slice(), orderAfterFirstMove,
      'the late event did not reorder anything');
  } finally {
    teardown();
  }
});

test('Escape cancels a drag and restores the starting order', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot', 'image'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const startOrder = draft.share.actionOrder.slice();
    const first = container.querySelector('.sst-reorder__row');
    modelLayout(container, 56);

    first.querySelector('.sst-reorder__handle').dispatchEvent(
      new env.window.PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: 10, clientY: 20,
      }),
    );
    for (const y of [80, 140]) {
      env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
        bubbles: true, buttons: 1, clientX: 10, clientY: y,
      }));
    }
    assert.notDeepEqual(draft.share.actionOrder.slice(0, 4), startOrder.slice(0, 4),
      'the row really moved before Escape');

    env.document.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }));

    assert.equal(isReorderDragging(), false);
    assert.deepEqual(draft.share.actionOrder.slice(0, 4), startOrder.slice(0, 4),
      'a cancelled drag undoes its moves');
    assert.deepEqual(rowIds(container).slice(0, 4), startOrder.slice(0, 4),
      'the rows are back in their original order');
  } finally {
    teardown();
  }
});

test('a drag with no real movement does not reorder the list', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const rows = container.querySelectorAll('.sst-reorder__row');
    const first = rows[0];
    modelLayout(container, 56);
    const startOrder = draft.share.actionOrder.slice();

    first.querySelector('.sst-reorder__handle').dispatchEvent(
      new env.window.PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: 10, clientY: 20,
      }),
    );
    // Sub-threshold tremor around the press point.
    for (const y of [21, 20, 19, 20]) {
      env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
        bubbles: true, buttons: 1, clientX: 10, clientY: y,
      }));
    }
    env.document.dispatchEvent(new env.window.PointerEvent('pointerup', { bubbles: true }));

    assert.deepEqual(draft.share.actionOrder.slice(0, 3), startOrder.slice(0, 3),
      'a tremor is not a drag');
    assert.equal(first.classList.contains('sst-reorder__row--lifted'), false);
  } finally {
    teardown();
  }
});

test('closing the panel mid-drag releases the drag state', async () => {
  const { openSettingsPanel, closeSettingsPanel, isSettingsPanelOpen } = await import(
    '../src/features/settings/panel.js'
  );
  const { initSettingsFeature } = await import('../src/features/settings/index.js');
  setup();
  try {
    initSettingsFeature();
    openSettingsPanel('sharing');
    assert.equal(isSettingsPanelOpen(), true);
    const handle = env.document.querySelector('.sst-reorder__handle');
    handle.dispatchEvent(new env.window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 10, clientY: 20,
    }));
    assert.equal(isReorderDragging(), true);

    closeSettingsPanel();

    assert.equal(isReorderDragging(), false, 'the drag flag is not stuck on');
    assert.doesNotThrow(() => {
      env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
        bubbles: true, buttons: 1, clientX: 10, clientY: 90,
      }));
    });
  } finally {
    teardown();
  }
});

test('arrows keep focus on a control that can still act', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const first = container.querySelector('.sst-reorder__row');
    const down = first.querySelector('.sst-reorder__move-down');

    down.click();
    assert.equal(env.document.activeElement, down,
      'moving down keeps focus on the still-enabled arrow');

    // The same row is now in the middle; its down arrow is still enabled, so
    // focus never lands on a disabled control.
    const moved = container.querySelectorAll('.sst-reorder__row')[1];
    assert.equal(env.document.activeElement, moved.querySelector('.sst-reorder__move-down'));
    assert.equal(env.document.activeElement.disabled, false);
  } finally {
    teardown();
  }
});

test('removing a separator keeps focus inside the card', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const row = container.querySelector('.sst-reorder__row--separator');
    const remove = row.querySelector('.sst-reorder__remove');
    remove.focus();
    remove.click();
    assert.ok(container.contains(env.document.activeElement),
      'focus never falls back to the page body');
    assert.notEqual(env.document.activeElement, env.document.body);
  } finally {
    teardown();
  }
});

test('only rows are list items; the add control stays outside the list', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const card = container.querySelector('.sst-reorder');
    const list = card.querySelector('[role="list"]');
    assert.ok(list, 'the card contains a list');
    assert.equal(card.getAttribute('role'), null, 'the card itself is not the list');
    for (const child of list.children) {
      assert.equal(child.getAttribute('role'), 'listitem', 'every list child is a listitem');
    }
    assert.equal(list.contains(card.querySelector('.sst-reorder__add')), false,
      'the add row is not inside the list');
    assert.ok(card.querySelector('.sst-reorder__announcer'), 'a live region exists');
  } finally {
    teardown();
  }
});

test('a completed move is announced politely', () => {
  setup({ share: { actionOrder: ['linkText', 'linkOnly', 'screenshot'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const row = container.querySelectorAll('.sst-reorder__row')[1];
    row.querySelector('.sst-reorder__move-up').click();
    const announcer = container.querySelector('.sst-reorder__announcer');
    assert.equal(announcer.getAttribute('aria-live'), 'polite');
    // Normalisation appends the actions the seed omitted, so the card lists
    // every known item.
    const count = String(container.querySelectorAll('.sst-reorder__row').length);
    assert.equal(
      announcer.textContent,
      t('share.moved', { item: t('share.action.linkOnly'), position: '1', count }),
    );
  } finally {
    teardown();
  }
});

test('the add-separator control disables at the order limit', async () => {
  const { SHARE_ACTION_ORDER_MAX } = await import('../src/core/constants.js');
  const order = [];
  while (order.length < SHARE_ACTION_ORDER_MAX) order.push(SHARE_SEPARATOR_ID);
  setup({ share: { actionOrder: order } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const addButton = container.querySelector('.sst-reorder__add-btn');
    assert.equal(addButton.disabled, true, 'no more entries can be added');
  } finally {
    teardown();
  }
});

test('Escape restores several separators to their own positions', () => {
  setup({
    share: {
      actionOrder: [
        'linkText', 'separator', 'linkOnly', 'separator', 'screenshot', 'separator', 'settings',
      ],
    },
  });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const startOrder = draft.share.actionOrder.slice();
    const rows = container.querySelectorAll('.sst-reorder__row');
    const dragged = rows[1];
    modelLayout(container, 56);

    dragged.querySelector('.sst-reorder__handle').dispatchEvent(
      new env.window.PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: 10, clientY: 76,
      }),
    );
    for (const y of [140, 200]) {
      env.document.dispatchEvent(new env.window.PointerEvent('pointermove', {
        bubbles: true, buttons: 1, clientX: 10, clientY: y,
      }));
    }
    env.document.dispatchEvent(new env.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }));

    assert.deepEqual(rowIds(container), startOrder,
      'each separator returns to its own slot, not all to the last one');
    assert.deepEqual(draft.share.actionOrder, startOrder);
  } finally {
    teardown();
  }
});

function typeInto(input, value) {
  input.value = value;
  input.dispatchEvent(new env.window.Event('input', { bubbles: true }));
}

function rowByAction(root, id) {
  return root.querySelector(`.sst-reorder__row[data-action-id="${id}"]`);
}

function openDetails(row) {
  row.querySelector('.sst-reorder__details-toggle').click();
  return row.querySelector('.sst-reorder__details');
}

test('each row expands into its own details panel', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const row = rowByAction(container, 'linkText');
    const toggle = row.querySelector('.sst-reorder__details-toggle');
    const details = row.querySelector('.sst-reorder__details');
    assert.ok(toggle, 'the details toggle exists');
    assert.ok(details, 'the panel exists');
    assert.equal(details.hidden, true, 'the panel starts closed');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggle.getAttribute('aria-controls'), details.id);

    toggle.click();
    assert.equal(details.hidden, false);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');

    toggle.click();
    assert.equal(details.hidden, true);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  } finally {
    teardown();
  }
});

test('every row, dividers included, has its own details panel', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const container = makeContainer();
    renderSharing(container, getDraft());
    const rows = container.querySelectorAll('.sst-reorder__row');
    const ids = [];
    for (const row of rows) {
      const toggle = row.querySelector('.sst-reorder__details-toggle');
      const details = row.querySelector('.sst-reorder__details');
      assert.ok(toggle, `${row.dataset.actionId} has a toggle`);
      assert.ok(details, `${row.dataset.actionId} has a panel`);
      ids.push(details.id);
    }
    assert.equal(new Set(ids).size, ids.length, 'panel ids are unique');
  } finally {
    teardown();
  }
});

test('a custom title is stored in the draft and shown on the row', () => {
  setup({ share: { actionOrder: ['linkText'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const row = rowByAction(container, 'linkText');
    const details = openDetails(row);
    const input = details.querySelector('input.sst-input');
    typeInto(input, 'Send to chat');

    assert.equal(draft.share.itemOptions.linkText.title, 'Send to chat');
    assert.equal(
      row.querySelector('.sst-reorder__summary .sst-reorder__label').textContent,
      'Send to chat',
    );
    assert.ok(row.classList.contains('sst-reorder__row--custom'));

    // Clearing the field removes the override and brings the built-in label
    // back, so an entry can never be left titled with an empty string.
    typeInto(input, '   ');
    assert.equal('linkText' in draft.share.itemOptions, false, 'no empty object lingers');
    assert.equal(
      row.querySelector('.sst-reorder__summary .sst-reorder__label').textContent,
      t('share.action.linkText'),
    );
    assert.equal(row.classList.contains('sst-reorder__row--custom'), false);
  } finally {
    teardown();
  }
});

test('a custom description and the per-item switch reach the draft', () => {
  setup({ share: { actionOrder: ['linkText', 'screenshot'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const row = rowByAction(container, 'linkText');
    const details = openDetails(row);

    // An entry without a built-in description only offers the switch once it
    // has a description of its own.
    const hintSwitch = details.querySelector('.sst-reorder__details-switch');
    assert.equal(hintSwitch.hidden, true);

    const area = details.querySelector('textarea');
    typeInto(area, 'Opens a chat');
    assert.equal(draft.share.itemOptions.linkText.hint, 'Opens a chat');
    assert.equal(hintSwitch.hidden, false);

    hintSwitch.querySelector('.sst-switch').click();
    assert.equal(draft.share.itemOptions.linkText.showHint, false);

    hintSwitch.querySelector('.sst-switch').click();
    assert.equal('showHint' in draft.share.itemOptions.linkText, false,
      'switching back on removes the override');

    typeInto(area, '');
    assert.equal('linkText' in draft.share.itemOptions, false,
      'clearing the description drops the empty entry');
  } finally {
    teardown();
  }
});

test('the per-item switch offers itself for built-in descriptions', () => {
  setup({ share: { actionOrder: ['screenshot'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const row = rowByAction(container, 'screenshot');
    const details = openDetails(row);
    const hintSwitch = details.querySelector('.sst-reorder__details-switch');
    assert.equal(hintSwitch.hidden, false);
    hintSwitch.querySelector('.sst-switch').click();
    assert.equal(draft.share.itemOptions.screenshot.showHint, false);
  } finally {
    teardown();
  }
});

test('a divider can be given a title and has no description field', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const row = rowByAction(container, 'separator');
    const details = openDetails(row);
    assert.equal(details.querySelector('textarea'), null, 'a divider has no description');

    const input = details.querySelector('input.sst-input');
    typeInto(input, 'More');
    assert.equal(draft.share.itemOptions.separator.title, 'More');
    assert.equal(
      row.querySelector('.sst-reorder__summary .sst-reorder__label').textContent,
      'More',
    );
  } finally {
    teardown();
  }
});

test('a new divider gets a unique id and its own options slot', () => {
  setup({ share: { actionOrder: ['linkText', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const addButton = buttonByText(container, t('share.addSeparator'));
    addButton.click();
    addButton.click();

    const ids = rowIds(container).filter((id) => id.startsWith('separator'));
    assert.deepEqual(ids, ['separator-1', 'separator-2'], 'each divider has its own id');

    // Titling one divider leaves the other untouched.
    const first = rowByAction(container, 'separator-1');
    const details = openDetails(first);
    typeInto(details.querySelector('input'), 'Top');
    assert.equal(draft.share.itemOptions['separator-1'].title, 'Top');
    assert.equal('separator-2' in draft.share.itemOptions, false);
  } finally {
    teardown();
  }
});

test('removing a divider drops its options with it', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const row = rowByAction(container, 'separator');
    const details = openDetails(row);
    typeInto(details.querySelector('input'), 'More');
    assert.equal(draft.share.itemOptions.separator.title, 'More');

    row.querySelector('.sst-reorder__remove').click();
    assert.equal('separator' in draft.share.itemOptions, false);
  } finally {
    teardown();
  }
});

test('per-item options survive a re-render from the same draft', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const draft = getDraft();
    const container = makeContainer();
    renderSharing(container, draft);
    const row = rowByAction(container, 'linkText');
    const details = openDetails(row);
    typeInto(details.querySelector('input'), 'Send to chat');
    typeInto(details.querySelector('textarea'), 'Opens Telegram');

    const again = makeContainer();
    renderSharing(again, draft);
    const reloaded = rowByAction(again, 'linkText');
    assert.equal(
      reloaded.querySelector('.sst-reorder__summary .sst-reorder__label').textContent,
      'Send to chat',
    );
    const reloadedDetails = reloaded.querySelector('.sst-reorder__details');
    assert.equal(reloadedDetails.querySelector('input').value, 'Send to chat');
    assert.equal(reloadedDetails.querySelector('textarea').value, 'Opens Telegram');
    assert.ok(reloaded.classList.contains('sst-reorder__row--custom'));
  } finally {
    teardown();
  }
});

test('an untouched row leaves no empty options entry in the draft', () => {
  setup({ share: { actionOrder: ['linkText', 'separator', 'settings'] } });
  try {
    const draft = getDraft();
    draft.share.itemOptions = {};
    const container = makeContainer();
    renderSharing(container, draft);
    assert.deepEqual(draft.share.itemOptions, {}, 'building rows never invents entries');
  } finally {
    teardown();
  }
});
