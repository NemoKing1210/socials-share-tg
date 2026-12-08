/**
 * Sharing settings tab.
 *
 * Telegram target, the text template with a live preview, the post-text limit
 * and the reorderable menu-items card. `applyTemplate` comes from
 * `utils/text.js` so this tab never imports the share feature.
 *
 * The preview is a small Telegram chat mock: an incoming sample line and an
 * outgoing bubble that shows the rendered template. It is explicitly labelled
 * as a preview — it never pretends to be a real conversation.
 *
 * The card edits `draft.share.actions` (visibility) and
 * `draft.share.actionOrder` (order). Rows move with the arrow buttons or by
 * dragging the handle; both paths mutate the draft and move the row node in
 * place, so focus survives. A drag sets the shared flag in `reorderState.js`
 * so the panel's Escape handler cancels the drag instead of closing the dock.
 */
import {
  SHARE_ACTION_ORDER_MAX,
  SHARE_SEPARATOR_ID,
  SHARE_TEXT_TRIM_MAX,
} from '../../../core/constants.js';
import { t } from '../../../i18n/index.js';
import { applyTemplate } from '../../../utils/text.js';
import { el } from '../../../utils/dom.js';
import { ACTION_ICONS, telegramIcon } from '../../../ui/icons.js';
import {
  createField,
  createNumberInput,
  createRow,
  createSection,
  createSelect,
  createSwitchRow,
  createTextArea,
} from '../controls.js';
import { getDraft } from '../panel.js';
import { isReorderDragging, setReorderDragging } from '../reorderState.js';

export { isReorderDragging };

/** Representative post used by the template preview. */
export const SAMPLE_VARS = Object.freeze({
  text: 'Hello world',
  title: 'Title',
  author: 'Ann',
  handle: '@ann',
  site: 'X (Twitter)',
});

/** System items use the menu strings; actions use the settings strings. */
const SYSTEM_LABELS = Object.freeze({
  settings: 'menu.settings',
  about: 'menu.about',
});

/** The one active drag, or null. */
let drag = null;

/**
 * Build the Telegram-styled preview card.
 *
 * @param {string} template
 * @returns {{ chat: HTMLElement, preview: HTMLElement }}
 */
function createChatPreview(template) {
  const chat = el('div', 'sst-chat');

  const head = el('div', 'sst-chat__head');
  const mark = el('span', 'sst-chat__mark');
  mark.setAttribute('aria-hidden', 'true');
  const icon = telegramIcon();
  if (icon) {
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    mark.appendChild(icon);
  }
  head.appendChild(mark);
  head.appendChild(el('span', 'sst-chat__name', t('share.previewChat')));
  chat.appendChild(head);

  const stream = el('div', 'sst-chat__stream');
  const incoming = el('div', 'sst-chat__bubble sst-chat__bubble--in', t('share.previewSample'));
  incoming.setAttribute('aria-hidden', 'true');
  stream.appendChild(incoming);

  const preview = el('div', 'sst-chat__bubble sst-chat__bubble--out sst-share-preview');
  preview.dataset.sstSettingsOnly = 'true';
  preview.setAttribute('aria-live', 'polite');
  preview.textContent = applyTemplate(template, SAMPLE_VARS);
  stream.appendChild(preview);

  chat.appendChild(stream);
  return { chat, preview };
}

/**
 * The visible label for one menu item id.
 *
 * @param {string} id
 * @returns {string}
 */
function itemLabel(id) {
  return t(SYSTEM_LABELS[id] || `share.action.${id}`);
}

/**
 * A fresh icon node for one menu item id.
 *
 * @param {string} id
 * @returns {Element|null}
 */
function itemIcon(id) {
  const builder = ACTION_ICONS[id] || ACTION_ICONS.info;
  return typeof builder === 'function' ? builder() : null;
}

/** The draggable rows of a card, in DOM order. */
function rowNodes(card) {
  return Array.from(card.querySelectorAll('.sst-reorder__row'));
}

/** Duration of the row slide/settle animations, in milliseconds. */
const MOVE_DURATION = 200;
/** Distance from a scroll container's edge that starts auto-scrolling. */
const EDGE_SCROLL_PX = 36;
/** Pixels scrolled per pointer event while near an edge. */
const EDGE_SCROLL_STEP = 16;

/** Whether the OS asks for reduced motion, tolerating a missing matchMedia. */
function motionReduced() {
  try {
    const view = typeof window !== 'undefined' ? window : null;
    if (!view || typeof view.matchMedia !== 'function') return false;
    return view.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

/** The first ancestor that actually scrolls vertically, or null. */
function scrollableAncestor(node) {
  let current = node ? node.parentElement : null;
  while (current) {
    try {
      const style = getComputedStyle(current);
      const overflow = style ? style.overflowY : '';
      if ((overflow === 'auto' || overflow === 'scroll')
        && current.scrollHeight > current.clientHeight) return current;
    } catch {
      /* an unreadable ancestor is skipped */
    }
    current = current.parentElement;
  }
  return null;
}

/**
 * Record each row's top edge before a DOM move.
 *
 * @param {HTMLElement} card
 * @returns {Map<HTMLElement, number>}
 */
function measureRows(card) {
  const tops = new Map();
  for (const row of rowNodes(card)) {
    tops.set(row, layoutTop(row));
  }
  return tops;
}

/**
 * A row's transform-free top, or `null` when the engine has no layout.
 *
 * `offsetTop` is used deliberately: it ignores transforms, so the lifted row
 * and any row mid-slide still report the slot they really occupy. Measuring
 * `getBoundingClientRect()` here made both the hit test and the FLIP maths
 * read the dragged row's painted position.
 *
 * @param {HTMLElement} row
 * @returns {number|null}
 */
function layoutTop(row) {
  try {
    const value = row.offsetTop;
    if (Number.isFinite(value)) return value;
  } catch {
    /* fall through */
  }
  return null;
}

/** Cancel a running slide on a row, so the next one starts from the truth. */
function stopMoveAnimation(row) {
  try {
    if (typeof row.getAnimations !== 'function') return;
    for (const animation of row.getAnimations()) {
      if (animation && animation.__sstMove) animation.cancel();
    }
  } catch {
    /* ignore */
  }
}

/**
 * FLIP: slide every row that moved back from its old position. Layout has
 * already been updated, so the difference between the recorded top and the
 * current one is the distance to travel. `skip` is the lifted row, which
 * follows the pointer and must not be fought by an animation.
 *
 * @param {Map<HTMLElement, number>} before
 * @param {HTMLElement|null} skip
 */
function slideRows(before, skip) {
  if (!before || motionReduced()) return;
  for (const [row, oldTop] of before) {
    if (row === skip || !row.isConnected) continue;
    const current = layoutTop(row);
    if (current === null || oldTop === null) continue;
    const dy = oldTop - current;
    if (!Number.isFinite(dy) || Math.abs(dy) < 1) continue;
    stopMoveAnimation(row);
    try {
      if (typeof row.animate !== 'function') continue;
      const animation = row.animate(
        [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
        { duration: MOVE_DURATION, easing: 'cubic-bezier(.2, .8, .2, 1)' },
      );
      // Tagged so a fast second move cancels the first instead of stacking.
      if (animation) animation.__sstMove = true;
    } catch {
      /* an engine without a usable animation API just jumps */
    }
  }
}

/**
 * Move a row to a new index, in both the draft order and the DOM. Rows that
 * shift animate into place; the lifted row (while dragging) is skipped.
 *
 * @param {object} draft
 * @param {HTMLElement} card
 * @param {number} from
 * @param {number} to
 * @param {HTMLElement|null} [skip] the row following the pointer
 */
function moveRow(draft, card, from, to, skip = null) {
  const rows = rowNodes(card);
  const count = rows.length;
  if (!count) return;
  if (from < 0 || from >= count || to < 0 || to >= count || from === to) return;

  const moving = rows[from];
  const anchor = rows[to];
  if (!moving || !anchor) return;

  const before = measureRows(card);
  if (from < to) anchor.after(moving);
  else anchor.before(moving);

  const order = draft.share.actionOrder;
  if (Array.isArray(order) && order.length === count) {
    const [id] = order.splice(from, 1);
    order.splice(to, 0, id);
  }
  refreshRowStates(card);
  slideRows(before, skip);
}

/** Enable the first row's up arrow and the last row's down arrow only. */
function refreshRowStates(card) {
  const rows = rowNodes(card);
  rows.forEach((row, index) => {
    const up = row.querySelector('.sst-reorder__move-up');
    const down = row.querySelector('.sst-reorder__move-down');
    if (up) up.disabled = index === 0;
    if (down) down.disabled = index === rows.length - 1;
  });
}

/** Mark a row with its current visibility. */
function refreshRowVisibility(row, checked) {
  row.classList.toggle('sst-reorder__row--hidden', !checked);
}

/** End the active drag, releasing capture and listeners. Safe when idle. */
function endDrag() {
  const current = drag;
  if (!current) return;
  drag = null;
  setReorderDragging(false);

  try {
    document.removeEventListener('pointermove', current.onMove, true);
    document.removeEventListener('pointerup', current.onUp, true);
    document.removeEventListener('pointercancel', current.onUp, true);
    document.removeEventListener('keydown', current.onKey, true);
  } catch {
    /* the document may already be gone */
  }

  try {
    current.card.classList.remove('sst-reorder--dragging');
    if (current.handle && typeof current.handle.setAttribute === 'function') {
      current.handle.setAttribute('aria-grabbed', 'false');
    }
  } catch {
    /* a detached card is fine */
  }

  settleRow(current);

  try {
    const handle = current.handle;
    if (handle && typeof handle.releasePointerCapture === 'function'
      && current.pointerId !== undefined) {
      handle.releasePointerCapture(current.pointerId);
    }
  } catch {
    /* capture was never acquired */
  }
}

/**
 * Drop the lifted row back into the list. It animates from where the pointer
 * left it to its final slot instead of teleporting.
 *
 * @param {object} current
 */
function settleRow(current) {
  const row = current.row;
  if (!row || !row.classList.contains('sst-reorder__row--lifted')) return;

  let from = null;
  try {
    from = row.getBoundingClientRect().top;
  } catch {
    from = null;
  }

  try {
    row.classList.remove('sst-reorder__row--lifted');
    row.style.removeProperty('--sst-lift-y');
  } catch {
    /* a detached row is fine */
  }

  if (motionReduced() || from === null) return;
  let to = null;
  try {
    to = row.getBoundingClientRect().top;
  } catch {
    to = null;
  }
  if (to === null) return;
  const dy = from - to;
  if (!Number.isFinite(dy)) return;
  try {
    if (typeof row.animate !== 'function') return;
    row.animate(
      [
        { transform: `translateY(${dy}px) scale(1.015)` },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: MOVE_DURATION, easing: 'cubic-bezier(.2, .8, .2, 1)' },
    );
  } catch {
    /* an engine without a usable animation API just places the row */
  }
}

/**
 * Start the lift: mark the row as the floating one. The grab offset was
 * measured at pointerdown, so the row follows the pointer from the very first
 * move instead of lagging one event behind.
 *
 * @param {object} current
 */
function liftRow(current) {
  try {
    current.row.classList.add('sst-reorder__row--lifted');
  } catch {
    /* styling is best-effort */
  }
}

/**
 * Measure where inside the row the pointer grabbed it. Called at pointerdown,
 * while the row is still in its slot, so the row never jumps under the cursor.
 *
 * @param {HTMLElement} row
 * @param {number} clientY
 * @returns {number} pointer offset from the row's top, in CSS pixels
 */
function grabOffset(row, clientY) {
  if (!Number.isFinite(clientY)) return 0;
  try {
    const rect = row.getBoundingClientRect();
    const top = Number.isFinite(rect.top) ? rect.top : clientY;
    return clientY - top;
  } catch {
    return 0;
  }
}

/**
 * Move the lifted row so its grabbed point stays under the pointer. The row
 * keeps its layout slot (it is only transformed), so reordering the list needs
 * no placeholder: the slot travels with the row and the neighbours slide.
 *
 * @param {object} current
 * @param {number} clientY
 */
function followPointer(current, clientY) {
  if (!Number.isFinite(clientY)) return;
  let baseTop = null;
  try {
    // `getBoundingClientRect` includes the transform this code applied, so the
    // current delta is subtracted to recover the row's laid-out top.
    baseTop = current.row.getBoundingClientRect().top - (current.delta || 0);
  } catch {
    return;
  }
  const desiredTop = clientY - (current.pointerOffset || 0);
  const delta = desiredTop - baseTop;
  if (!Number.isFinite(delta)) return;
  current.delta = delta;
  try {
    current.row.style.setProperty('--sst-lift-y', `${delta}px`);
  } catch {
    /* ignore */
  }
}

/**
 * Scroll the nearest scrolling ancestor when the pointer nears an edge, so a
 * long list can be reordered without letting go.
 *
 * @param {object} current
 * @param {number} clientY
 * @param {Event} event the pointer event, cancelled? no — only position is used
 */
function autoScroll(current, clientY) {
  if (!Number.isFinite(clientY)) return;
  let scroller = current.scroller;
  if (scroller === undefined) {
    scroller = scrollableAncestor(current.card);
    current.scroller = scroller;
  }
  if (!scroller) return;
  try {
    const rect = scroller.getBoundingClientRect();
    if (clientY - rect.top < EDGE_SCROLL_PX) {
      scroller.scrollTop -= EDGE_SCROLL_STEP;
    } else if (rect.bottom - clientY < EDGE_SCROLL_PX) {
      scroller.scrollTop += EDGE_SCROLL_STEP;
    }
  } catch {
    /* a detached scroller is ignored */
  }
}

/**
 * Find the row the pointer is over, ignoring the row being dragged.
 *
 * The dragged row is excluded on purpose. It carries a transform, so its
 * painted box sits under the cursor and would always win the hit test, which
 * is what made a downward drag do nothing. Ignoring it means the answer is
 * always "which other row am I over", symmetric in both directions and free
 * of any offset maths. When the pointer is past every row the nearest one
 * wins; when it is over the dragged row's own slot the nearest *other* row
 * wins, which is where the row is about to land anyway.
 *
 * Rects may be zero or missing (jsdom, a detached card); nothing throws.
 *
 * @param {HTMLElement} card
 * @param {number} clientY
 * @param {HTMLElement|null} excluded the row following the pointer
 * @returns {number} row index, or -1
 */
function rowIndexAt(card, clientY, excluded = null) {
  const rows = rowNodes(card);
  let nearest = -1;
  let nearestDistance = Infinity;
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index] === excluded) continue;
    let rect = null;
    try {
      rect = rows[index].getBoundingClientRect();
    } catch {
      rect = null;
    }
    if (!rect) continue;
    const top = Number.isFinite(rect.top) ? rect.top : 0;
    const bottom = Number.isFinite(rect.bottom) ? rect.bottom : top;
    if (clientY >= top && clientY <= bottom) return index;
    const distance = Math.min(Math.abs(clientY - top), Math.abs(clientY - bottom));
    if (Number.isFinite(distance) && distance < nearestDistance) {
      nearestDistance = distance;
      nearest = index;
    }
  }
  return nearest;
}

/**
 * Start dragging the row that owns `handle`.
 *
 * @param {PointerEvent} event
 * @param {{ draft: object, card: HTMLElement, row: HTMLElement, handle: HTMLElement, id: string }} source
 */
function startDrag(event, { draft, card, row, handle, id }) {
  if (drag) endDrag();
  if (event && typeof event.button === 'number' && event.button !== 0) return;
  if (event && typeof event.preventDefault === 'function') event.preventDefault();

  const current = {
    draft,
    card,
    row,
    handle,
    id,
    pointerId: event && event.pointerId !== undefined ? event.pointerId : undefined,
    pointerOffset: 0,
    delta: 0,
    scroller: undefined,
    onMove: null,
    onUp: null,
    onKey: null,
  };

  // Measured now, while the row is still in its slot: the grab point must not
  // depend on where the first pointermove lands.
  current.pointerOffset = grabOffset(row, event && Number(event.clientY));

  current.onMove = (moveEvent) => {
    if (drag !== current) return;
    // The dock may have closed (Save, Cancel, navigation): clean up rather
    // than mutating a draft whose row is no longer in the document.
    if (!current.card || !current.card.isConnected) {
      endDrag();
      return;
    }
    let clientY;
    try {
      clientY = Number(moveEvent.clientY);
    } catch {
      return;
    }
    if (!Number.isFinite(clientY)) return;

    if (!current.row.classList.contains('sst-reorder__row--lifted')) {
      liftRow(current);
    }
    followPointer(current, clientY);
    autoScroll(current, clientY);

    // Ask which other row the pointer is over, never the dragged one.
    const target = rowIndexAt(current.card, clientY, current.row);
    const rows = rowNodes(current.card);
    const from = rows.indexOf(current.row);
    if (target >= 0 && from >= 0 && target !== from) {
      moveRow(current.draft, current.card, from, target, current.row);
      // The row's layout slot just changed while its transform did not; the
      // lift is recomputed so it stays under the pointer instead of jumping by
      // the height of one slot.
      followPointer(current, clientY);
    }
  };

  current.onUp = () => endDrag();
  current.onKey = (keyEvent) => {
    if (drag !== current) return;
    if (!keyEvent || keyEvent.key !== 'Escape') return;
    try {
      keyEvent.preventDefault();
    } catch {
      /* a synthetic event may refuse */
    }
    try {
      keyEvent.stopPropagation();
    } catch {
      /* ignore */
    }
    endDrag();
  };

  drag = current;
  setReorderDragging(true);
  try {
    current.card.classList.add('sst-reorder--dragging');
    if (handle && typeof handle.setAttribute === 'function') {
      handle.setAttribute('aria-grabbed', 'true');
    }
  } catch {
    /* styling is best-effort */
  }
  try {
    if (handle && typeof handle.setPointerCapture === 'function'
      && current.pointerId !== undefined) {
      handle.setPointerCapture(current.pointerId);
    }
  } catch {
    /* document listeners carry the drag anyway */
  }

  try {
    document.addEventListener('pointermove', current.onMove, true);
    document.addEventListener('pointerup', current.onUp, true);
    document.addEventListener('pointercancel', current.onUp, true);
    document.addEventListener('keydown', current.onKey, true);
  } catch {
    /* the document may already be gone */
  }

  try {
    if (handle && typeof handle.focus === 'function') handle.focus({ preventScroll: true });
  } catch {
    /* focus is best-effort */
  }
}

/**
 * Build one menu row. A `separator` row carries no icon and no visibility
 * switch: it can only be moved or removed, which is all a divider needs.
 *
 * @param {object} options
 * @param {object} options.draft
 * @param {HTMLElement} options.card
 * @param {string} options.id an action id or `SHARE_SEPARATOR_ID`
 * @returns {HTMLElement}
 */
function createItemRow({ draft, card, id }) {
  const isSeparator = id === SHARE_SEPARATOR_ID;
  const label = isSeparator ? t('share.separatorLabel') : itemLabel(id);
  const row = el('div', isSeparator
    ? 'sst-reorder__row sst-reorder__row--separator'
    : 'sst-reorder__row');
  row.setAttribute('role', 'listitem');
  row.dataset.actionId = id;

  const handle = el('button', 'sst-reorder__handle');
  handle.type = 'button';
  handle.setAttribute('aria-label', t('share.dragHandle', { item: label }));
  // Screen readers announce the row as grabbed while it floats, and edge
  // auto-scrolling needs the document not to react to the press natively.
  handle.setAttribute('aria-grabbed', 'false');
  const grip = ACTION_ICONS.grip ? ACTION_ICONS.grip() : null;
  if (grip) handle.appendChild(grip);
  else handle.textContent = '⋮⋮';
  row.appendChild(handle);

  if (isSeparator) {
    // A real divider line in place of an icon, so the row looks like what it
    // inserts into the menu.
    const line = el('span', 'sst-reorder__separator');
    line.setAttribute('aria-hidden', 'true');
    row.appendChild(line);
    row.appendChild(el('span', 'sst-reorder__label', label));
  } else {
    const iconBox = el('span', 'sst-reorder__icon');
    iconBox.setAttribute('aria-hidden', 'true');
    const icon = itemIcon(id);
    if (icon) iconBox.appendChild(icon);
    row.appendChild(iconBox);

    row.appendChild(el('span', 'sst-reorder__label', label));

    const switchButton = el('button', 'sst-switch');
    switchButton.type = 'button';
    switchButton.setAttribute('role', 'switch');
    // The row is not a labelable control, so the switch carries its own name.
    switchButton.setAttribute('aria-label', label);
    const checked = draft.share.actions[id] !== false;
    switchButton.setAttribute('aria-checked', String(checked));
    refreshRowVisibility(row, checked);
    switchButton.addEventListener('click', () => {
      const next = switchButton.getAttribute('aria-checked') !== 'true';
      switchButton.setAttribute('aria-checked', String(next));
      draft.share.actions[id] = next;
      refreshRowVisibility(row, next);
    });
    row.appendChild(switchButton);
  }

  const up = el('button', 'sst-reorder__move-up');
  up.type = 'button';
  up.setAttribute('aria-label', t('share.moveUp', { item: label }));
  up.textContent = '↑';
  up.addEventListener('click', () => {
    const rows = rowNodes(card);
    moveRow(draft, card, rows.indexOf(row), rows.indexOf(row) - 1);
    up.focus();
  });
  row.appendChild(up);

  const down = el('button', 'sst-reorder__move-down');
  down.type = 'button';
  down.setAttribute('aria-label', t('share.moveDown', { item: label }));
  down.textContent = '↓';
  down.addEventListener('click', () => {
    const rows = rowNodes(card);
    moveRow(draft, card, rows.indexOf(row), rows.indexOf(row) + 1);
    down.focus();
  });
  row.appendChild(down);

  if (isSeparator) {
    const remove = el('button', 'sst-reorder__remove');
    remove.type = 'button';
    remove.setAttribute('aria-label', t('share.removeSeparator'));
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      const rows = rowNodes(card);
      const index = rows.indexOf(row);
      if (index >= 0) {
        rows.splice(index, 1);
        draft.share.actionOrder.splice(index, 1);
      }
      row.remove();
      refreshRowStates(card);
    });
    row.appendChild(remove);
  }

  handle.addEventListener('pointerdown', (event) => {
    startDrag(event, { draft, card, row, handle, id });
  });

  return row;
}

/**
 * Build the reorderable card for every menu entry: actions, separators, and
 * the trailing "Add separator" control.
 *
 * @param {object} draft
 * @returns {HTMLElement}
 */
function createMenuItemsCard(draft) {
  const card = el('div', 'sst-reorder');
  card.setAttribute('role', 'list');

  const order = Array.isArray(draft.share.actionOrder)
    ? draft.share.actionOrder
    : Object.keys(draft.share.actions);
  for (const id of order) {
    card.appendChild(createItemRow({ draft, card, id }));
  }
  refreshRowStates(card);

  const addRow = el('div', 'sst-reorder__add');
  addRow.appendChild(el('span', 'sst-reorder__add-spacer'));
  const addButton = el('button', 'sst-btn sst-btn--ghost sst-reorder__add-btn');
  addButton.type = 'button';
  addButton.textContent = t('share.addSeparator');
  addButton.addEventListener('click', () => addSeparator({ draft, card }));
  addRow.appendChild(addButton);
  card.appendChild(addRow);

  return card;
}

/**
 * Insert a divider just above the last action, so a new separator is visible
 * in the menu straight away instead of trailing it (the menu drops a leading
 * or trailing divider). An empty card appends it.
 *
 * @param {{ draft: object, card: HTMLElement }} source
 */
function addSeparator({ draft, card }) {
  const order = draft.share.actionOrder;
  if (!Array.isArray(order)) return;
  if (order.length >= SHARE_ACTION_ORDER_MAX) return;

  const rows = rowNodes(card);
  let anchorIndex = rows.length;
  while (anchorIndex > 0 && rows[anchorIndex - 1].dataset.actionId === SHARE_SEPARATOR_ID) {
    anchorIndex -= 1;
  }
  anchorIndex = Math.max(0, anchorIndex - 1);

  const row = createItemRow({ draft, card, id: SHARE_SEPARATOR_ID });
  const anchorRow = rows[anchorIndex];
  if (anchorRow && anchorRow.dataset.actionId !== SHARE_SEPARATOR_ID) {
    anchorRow.before(row);
  } else {
    card.insertBefore(row, card.firstChild);
    anchorIndex = 0;
  }
  order.splice(anchorIndex, 0, SHARE_SEPARATOR_ID);
  refreshRowStates(card);
}

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderSharing(container, draft = getDraft()) {
  const section = createSection({});
  container.appendChild(section);

  section.appendChild(createRow({
    label: t('share.target'),
    hint: t('share.targetDesc'),
    control: createSelect({
      options: [
        { value: 'web', label: t('share.targetWeb') },
        { value: 'desktop', label: t('share.targetDesktop') },
      ],
      value: draft.share.target,
      label: t('share.target'),
      onChange: (value) => {
        draft.share.target = value;
      },
    }),
  }));

  const { chat, preview } = createChatPreview(draft.share.textTemplate);

  section.appendChild(createField({
    label: t('share.template'),
    hint: `${t('share.templateDesc')} ${t('share.templateHint')}`,
    control: createTextArea({
      value: draft.share.textTemplate,
      label: t('share.template'),
      onChange: (value) => {
        draft.share.textTemplate = value;
        preview.textContent = applyTemplate(value, SAMPLE_VARS);
      },
    }),
  }));

  section.appendChild(createField({
    label: t('share.preview'),
    control: chat,
  }));

  section.appendChild(createRow({
    label: t('share.trim'),
    hint: t('share.trimDesc'),
    control: createNumberInput({
      value: draft.share.textTrim,
      min: 0,
      max: SHARE_TEXT_TRIM_MAX,
      label: t('share.trim'),
      onChange: (value) => {
        draft.share.textTrim = value;
      },
    }),
  }));

  const actions = createSection({
    title: t('share.actions'),
    hint: t('share.actionsDesc'),
    nested: true,
  });
  section.appendChild(actions);
  actions.appendChild(createSwitchRow({
    checked: draft.share.showHints !== false,
    label: t('share.showHints'),
    hint: t('share.showHintsDesc'),
    onChange: (value) => {
      draft.share.showHints = value;
    },
  }));
  actions.appendChild(createMenuItemsCard(draft));
}
