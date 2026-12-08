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

/**
 * Move a row to a new index, in both the draft order and the DOM.
 *
 * @param {object} draft
 * @param {HTMLElement} card
 * @param {number} from
 * @param {number} to
 */
function moveRow(draft, card, from, to) {
  const rows = rowNodes(card);
  const count = rows.length;
  if (!count) return;
  if (from < 0 || from >= count || to < 0 || to >= count || from === to) return;

  const moving = rows[from];
  const anchor = rows[to];
  if (!moving || !anchor) return;

  if (from < to) anchor.after(moving);
  else anchor.before(moving);

  const order = draft.share.actionOrder;
  if (Array.isArray(order) && order.length === count) {
    const [id] = order.splice(from, 1);
    order.splice(to, 0, id);
  }
  refreshRowStates(card);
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
  } catch {
    /* a detached card is fine */
  }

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
 * Find the row a pointer is over. Rects may be zero or missing (jsdom, a
 * detached card), in which case the nearest row wins; nothing throws.
 *
 * @param {HTMLElement} card
 * @param {number} clientY
 * @returns {number} row index, or -1
 */
function rowIndexAt(card, clientY) {
  const rows = rowNodes(card);
  let nearest = -1;
  let nearestDistance = Infinity;
  for (let index = 0; index < rows.length; index += 1) {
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
    onMove: null,
    onUp: null,
    onKey: null,
  };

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
    const target = rowIndexAt(current.card, clientY);
    const rows = rowNodes(current.card);
    const from = rows.indexOf(current.row);
    if (target >= 0 && from >= 0 && target !== from) {
      moveRow(current.draft, current.card, from, target);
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
