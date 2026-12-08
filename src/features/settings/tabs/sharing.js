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
 * dragging the handle; both paths move the row node and then rebuild the
 * draft order from the DOM, so the two cannot diverge. A drag sets the shared
 * flag in `reorderState.js` so the panel's Escape handler cancels the drag
 * instead of closing the dock, and registers a cancel handler so closing the
 * dock mid-drag releases the pointer listeners instead of leaving the flag
 * stuck. Escape restores the order the drag started from and announces every
 * completed move through a polite live region.
 */
import {
  SHARE_ACTION_ORDER_MAX,
  SHARE_ITEM_HINT_MAX,
  SHARE_ITEM_TITLE_MAX,
  SHARE_SEPARATOR_ID,
  SHARE_TEXT_TRIM_MAX,
  isSeparatorId,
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
  createTextInput,
} from '../controls.js';
import { getDraft } from '../panel.js';
import {
  isReorderDragging,
  setCancelReorder,
  setReorderDragging,
} from '../reorderState.js';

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
 * `reorderState.js` cannot import this tab (the tab imports the panel, and the
 * panel imports the state), so the state module asks this one to cancel on
 * teardown through this setter.
 */
setCancelReorder(closeActiveDrag);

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

/** The list element that holds the rows (the card itself before the wrapper existed). */
function rowContainer(card) {
  return card.querySelector('.sst-reorder__rows') || card;
}

/** The draggable rows of a card, in DOM order. */
function rowNodes(card) {
  return Array.from(card.querySelectorAll('.sst-reorder__row'));
}

/**
 * The order the card currently shows, one entry per row. Actions are unique;
 * only separators can repeat. Read from the DOM so the draft can never drift
 * from what the user sees, even when the draft arrived without an order.
 *
 * @param {HTMLElement} card
 * @returns {string[]}
 */
function rowOrder(card) {
  return rowNodes(card).map((row) => row.dataset.actionId);
}

/**
 * Make the draft show exactly what the card shows.
 *
 * @param {object} draft
 * @param {HTMLElement} card
 */
function syncDraftOrder(draft, card) {
  try {
    draft.share.actionOrder = rowOrder(card);
  } catch {
    /* a frozen or malformed draft must not throw out of a control */
  }
}

/** Duration of the row slide/settle animations, in milliseconds. */
const MOVE_DURATION = 200;
/** Distance from a scroll container's edge that starts auto-scrolling. */
const EDGE_SCROLL_PX = 36;
/** Pixels scrolled per auto-scroll frame, scaled by how deep the pointer is. */
const EDGE_SCROLL_STEP = 16;
/** How close the pointer must get before a reorder counts as a real drag. */
const DRAG_THRESHOLD_PX = 4;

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
 * @param {HTMLElement} card
 * @param {number} from
 * @param {number} to
 * @param {HTMLElement|null} [skip] the row following the pointer
 * @returns {boolean} whether the rows moved
 */
function moveRow(draft, card, from, to, skip = null) {
  const rows = rowNodes(card);
  const count = rows.length;
  if (!count) return false;
  if (from < 0 || from >= count || to < 0 || to >= count || from === to) return false;

  const moving = rows[from];
  const anchor = rows[to];
  if (!moving || !anchor) return false;

  const before = measureRows(card);
  if (from < to) anchor.after(moving);
  else anchor.before(moving);

  syncDraftOrder(draft, card);
  refreshRowStates(card);
  slideRows(before, skip);
  return true;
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
  const addButton = card.querySelector('.sst-reorder__add-btn');
  if (addButton) addButton.disabled = rows.length >= SHARE_ACTION_ORDER_MAX;
}

/** Mark a row with its current visibility. */
function refreshRowVisibility(row, checked) {
  row.classList.toggle('sst-reorder__row--hidden', !checked);
}

/** A polite, off-screen announcer for completed moves. */
function announce(card, message) {
  if (!card) return;
  let region = card.querySelector('.sst-reorder__announcer');
  if (!region) {
    try {
      region = el('div', 'sst-reorder__announcer');
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');
      card.appendChild(region);
    } catch {
      return;
    }
  }
  try {
    region.textContent = '';
    if (typeof message === 'string' && message !== '') region.textContent = message;
  } catch {
    /* the announcer is best-effort */
  }
}

/** Cancel a running auto-scroll loop. */
function stopAutoScroll(current) {
  if (!current) return;
  const view = typeof window !== 'undefined' ? window : null;
  if (current.scrollFrame !== null && view && typeof view.cancelAnimationFrame === 'function') {
    try {
      view.cancelAnimationFrame(current.scrollFrame);
    } catch {
      /* ignore */
    }
  }
  current.scrollFrame = null;
}

/**
 * Run the edge auto-scroll on every animation frame while the drag lives.
 * A pointer event only refreshes the target speed; once the pointer rests at
 * an edge the list keeps scrolling, and the speed grows with how far past the
 * edge zone it sits. Without `requestAnimationFrame` the next pointer event
 * still scrolls once, so the feature degrades instead of breaking.
 *
 * @param {object} current
 */
function startAutoScroll(current) {
  const view = typeof window !== 'undefined' ? window : null;
  current.scrollRaf = Boolean(view && typeof view.requestAnimationFrame === 'function');
  if (!current.scrollRaf) return;
  if (current.scrollFrame !== null) return;
  const tick = () => {
    current.scrollFrame = null;
    if (drag !== current) return;
    try {
      if (current.scroller && current.clientY !== null) {
        stepAutoScroll(current.scroller, current.clientY);
      }
    } catch {
      /* a detached scroller is ignored */
    }
    if (drag === current) {
      try {
        current.scrollFrame = view.requestAnimationFrame(tick);
      } catch {
        current.scrollFrame = null;
      }
    }
  };
  try {
    current.scrollFrame = view.requestAnimationFrame(tick);
  } catch {
    current.scrollFrame = null;
  }
}

/**
 * End the active drag, releasing capture and listeners. Safe when idle.
 * `restore` puts the list back in the order the drag started from (Escape).
 *
 * @param {boolean} [restore]
 */
function endDrag(restore = false) {
  const current = drag;
  if (!current) return;
  drag = null;
  setReorderDragging(false);
  stopAutoScroll(current);

  try {
    document.removeEventListener('pointermove', current.onMove, true);
    document.removeEventListener('pointerup', current.onUp, true);
    document.removeEventListener('pointercancel', current.onUp, true);
    document.removeEventListener('lostpointercapture', current.onUp, true);
    document.removeEventListener('keydown', current.onKey, true);
    document.removeEventListener('selectstart', current.onSelectStart, true);
  } catch {
    /* the document may already be gone */
  }

  try {
    if (restore) restoreRows(current);
  } catch {
    /* a detached card is fine */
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

/** Cancel an active drag; called when the dock closes or a page re-renders. */
function closeActiveDrag() {
  if (drag) endDrag();
}

/**
 * Put the card's rows back into `order` (an id list), then resync the draft.
 * Used by Escape: a cancelled drag must not leave the menu reordered.
 *
 * @param {object} current
 */
function restoreRows(current) {
  const { card } = current;
  if (!card || !Array.isArray(current.startOrder)) return;
  const rows = rowNodes(card);
  // Match positionally, not by a map of ids: only actions are unique, and a
  // map would collapse several separators onto the last one.
  const wanted = [];
  const used = new Set();
  for (const id of current.startOrder) {
    const row = rows.find((candidate) => !used.has(candidate)
      && candidate.dataset.actionId === id);
    if (!row) continue;
    used.add(row);
    wanted.push(row);
  }
  // A row added or removed since the drag started keeps its place at the end.
  for (const row of rows) {
    if (!used.has(row)) wanted.push(row);
  }
  const before = measureRows(card);
  const list = rowContainer(card);
  for (const row of wanted) list.appendChild(row);
  syncDraftOrder(current.draft, card);
  refreshRowStates(card);
  slideRows(before, current.row);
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
 * Scroll a scroller by one step when the pointer is inside its edge zone. The
 * step grows as the pointer pushes past the zone, so the list accelerates
 * instead of crawling at one fixed speed.
 *
 * @param {HTMLElement} scroller
 * @param {number} clientY
 * @returns {boolean} whether the scroller moved
 */
function stepAutoScroll(scroller, clientY) {
  if (!scroller || !Number.isFinite(clientY)) return false;
  let rect = null;
  try {
    rect = scroller.getBoundingClientRect();
  } catch {
    return false;
  }
  const top = Number.isFinite(rect.top) ? rect.top : 0;
  const bottom = Number.isFinite(rect.bottom) ? rect.bottom : top;
  const edge = Math.min(EDGE_SCROLL_PX, Math.max(0, (bottom - top) / 3));
  const before = Number(scroller.scrollTop) || 0;

  let depth = 0;
  if (edge > 0) {
    if (clientY < top + edge) depth = (top + edge - clientY) / edge;
    else if (clientY > bottom - edge) depth = (clientY - (bottom - edge)) / edge;
  }
  if (!(depth > 0)) return false;

  const step = Math.ceil(EDGE_SCROLL_STEP * Math.min(2, depth));
  try {
    if (clientY < top + edge) scroller.scrollTop = before - step;
    else scroller.scrollTop = before + step;
  } catch {
    return false;
  }
  return scroller.scrollTop !== before;
}

/**
 * Find the row the pointer is over, ignoring the row being dragged.
 *
 * The dragged row is excluded on purpose. It carries a transform, so its
 * painted box sits under the cursor and would always win the hit test, which
 * is what made a downward drag do nothing. Ignoring it means the answer is
 * always "which other row am I over", symmetric in both directions and free
 * of any offset maths.
 *
 * When the pointer is past every row the nearest one wins; when it is over the
 * dragged row's own slot the nearest *other* row wins, which is where the row
 * is about to land anyway. Rectangles may be zero or missing (jsdom, a
 * detached card); nothing throws.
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
    let height = Number.isFinite(rect.height) ? rect.height : 0;
    if (height <= 0) {
      try {
        height = Number(rows[index].offsetHeight) || 0;
      } catch {
        height = 0;
      }
    }
    const bottom = top + height;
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
 * @param {{ draft: object, card: HTMLElement, row: HTMLElement, handle: HTMLElement }} source
 */
function startDrag(event, { draft, card, row, handle }) {
  if (drag) endDrag();
  if (event && typeof event.button === 'number' && event.button !== 0) return;
  if (event && typeof event.preventDefault === 'function') event.preventDefault();

  const startY = Number(event && event.clientY);
  const current = {
    draft,
    card,
    row,
    handle,
    pointerId: event && event.pointerId !== undefined ? event.pointerId : undefined,
    pointerOffset: Number.isFinite(startY) ? grabOffset(row, startY) : 0,
    startY: Number.isFinite(startY) ? startY : null,
    startOrder: rowOrder(card),
    clientY: Number.isFinite(startY) ? startY : null,
    delta: 0,
    scroller: undefined,
    scrollFrame: null,
    scrollRaf: false,
    onMove: null,
    onUp: null,
    onKey: null,
    onSelectStart: null,
  };

  current.onMove = (moveEvent) => {
    if (drag !== current) return;
    // The dock may have closed (Save, Cancel, navigation): clean up rather
    // than mutating a draft whose row is no longer in the document.
    if (!current.card || !current.card.isConnected) {
      endDrag();
      return;
    }
    // A lost pointerup (released outside the window, capture dropped) leaves
    // `buttons` at 0; a row must never keep following a pointer that is up.
    // Synthetic events may omit the field, and a real move is never assumed
    // to be a release.
    const buttons = moveEvent ? moveEvent.buttons : undefined;
    if (buttons === 0) {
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

    // A one-pixel tremor must not reorder the menu. The lift only starts once
    // the pointer has genuinely travelled from the press point.
    if (!current.row.classList.contains('sst-reorder__row--lifted')) {
      if (current.startY !== null && Math.abs(clientY - current.startY) < DRAG_THRESHOLD_PX) {
        current.clientY = clientY;
        return;
      }
      liftRow(current);
      if (current.scroller === undefined) current.scroller = scrollableAncestor(current.card);
      startAutoScroll(current);
    }

    current.clientY = clientY;
    followPointer(current, clientY);
    // Without requestAnimationFrame, a pointer event is the only opportunity
    // to scroll; with it, the frame loop keeps scrolling while the pointer
    // simply rests at an edge.
    if (!current.scrollRaf) stepAutoScroll(current.scroller, clientY);

    // Ask which other row the pointer is over, never the dragged one.
    const target = rowIndexAt(current.card, clientY, current.row);
    const rows = rowNodes(current.card);
    const from = rows.indexOf(current.row);
    if (target >= 0 && from >= 0 && target !== from) {
      const moved = moveRow(current.draft, current.card, from, target, current.row);
      if (moved) announceMove(current.card, current.row);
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
    endDrag(true);
  };
  current.onSelectStart = (selectEvent) => {
    if (drag !== current) return;
    if (selectEvent && typeof selectEvent.preventDefault === 'function') {
      selectEvent.preventDefault();
    }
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
    document.addEventListener('lostpointercapture', current.onUp, true);
    document.addEventListener('selectstart', current.onSelectStart, true);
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
 * Build one menu row. A divider row carries no icon and no visibility
 * switch: it can be moved, removed, given a title and expanded into its
 * details. Every other row carries a switch and can be expanded to change its
 * title and description and to toggle its own description.
 *
 * The row is a `listitem` whose wrapper holds the summary line and a details
 * panel that is revealed on demand.
 *
 * @param {object} options
 * @param {object} options.draft
 * @param {HTMLElement} options.card
 * @param {string} options.id an action id or a divider id
 * @returns {HTMLElement}
 */
function createItemRow({ draft, card, id }) {
  const isSeparator = isSeparatorId(id);
  const baseLabel = isSeparator ? t('share.separatorLabel') : itemLabel(id);
  // A saved override is shown straight away: the card always reflects the
  // draft, not only after its details panel has been opened once.
  const label = displayTitle(draft, id, baseLabel);
  const row = el('div', 'sst-reorder__row sst-reorder__row--entry');
  if (isSeparator) row.classList.add('sst-reorder__row--separator');
  if (label !== baseLabel) row.classList.add('sst-reorder__row--custom');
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

  const summary = el('div', 'sst-reorder__summary');
  summary.appendChild(handle);

  if (isSeparator) {
    // A real divider line in place of an icon, so the row looks like what it
    // inserts into the menu.
    const line = el('span', 'sst-reorder__separator');
    line.setAttribute('aria-hidden', 'true');
    summary.appendChild(line);
    summary.appendChild(el('span', 'sst-reorder__label', label));
  } else {
    const iconBox = el('span', 'sst-reorder__icon');
    iconBox.setAttribute('aria-hidden', 'true');
    const icon = itemIcon(id);
    if (icon) iconBox.appendChild(icon);
    summary.appendChild(iconBox);

    summary.appendChild(el('span', 'sst-reorder__label', label));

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
    summary.appendChild(switchButton);
  }

  const up = el('button', 'sst-reorder__move-up');
  up.type = 'button';
  up.setAttribute('aria-label', t('share.moveUp', { item: label }));
  up.textContent = '↑';
  up.addEventListener('click', () => stepRow({ draft, card, row, button: up, delta: -1 }));
  summary.appendChild(up);

  const down = el('button', 'sst-reorder__move-down');
  down.type = 'button';
  down.setAttribute('aria-label', t('share.moveDown', { item: label }));
  down.textContent = '↓';
  down.addEventListener('click', () => stepRow({ draft, card, row, button: down, delta: 1 }));
  summary.appendChild(down);

  if (isSeparator) {
    const remove = el('button', 'sst-reorder__remove');
    remove.type = 'button';
    remove.setAttribute('aria-label', t('share.removeSeparator'));
    remove.textContent = '×';
    remove.addEventListener('click', () => removeSeparatorRow({ draft, card, row }));
    summary.appendChild(remove);
  }

  // Every entry can be expanded into its own options: a title for both kinds,
  // a description and a per-entry description switch for actions.
  const detailsId = `sst-reorder-details-${++rowSeq}`;
  const toggle = el('button', 'sst-reorder__details-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', detailsId);
  toggle.setAttribute('aria-label', t('share.itemDetails', { item: label }));
  const chevron = ACTION_ICONS.chevron ? ACTION_ICONS.chevron() : null;
  if (chevron) toggle.appendChild(chevron);
  else toggle.textContent = '⌄';
  summary.appendChild(toggle);
  row.appendChild(summary);

  const details = createItemDetails({ draft, id, row, detailsId });
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    details.hidden = open;
    if (!open) {
      try {
        const first = details.querySelector('input, textarea');
        if (first) first.focus({ preventScroll: true });
      } catch {
        /* focus is best-effort */
      }
    } else {
      try {
        toggle.focus({ preventScroll: true });
      } catch {
        /* focus is best-effort */
      }
    }
  });
  row.appendChild(details);

  handle.addEventListener('pointerdown', (event) => {
    startDrag(event, { draft, card, row, handle });
  });

  return row;
}

/** Monotonic id source for the per-row details panels. */
let rowSeq = 0;

/**
 * The current override object for an entry, or `null` when it has none.
 * Reading never creates an entry: a row the user never opened must not leave
 * an empty object behind in the draft.
 *
 * @param {object} draft
 * @param {string} id
 * @returns {object|null}
 */
function readItemOptions(draft, id) {
  const map = draft && draft.share ? draft.share.itemOptions : null;
  const options = map && typeof map === 'object' ? map[id] : null;
  return options && typeof options === 'object' ? options : null;
}

/**
 * Write one override field for an entry, removing the field (and the entry
 * itself) when the value is empty. Entries always round-trip through the same
 * normalisation the store applies, so an empty object never persists.
 *
 * @param {object} draft
 * @param {string} id
 * @param {string} key
 * @param {unknown} value
 */
function writeItemOption(draft, id, key, value) {
  try {
    if (!draft.share.itemOptions || typeof draft.share.itemOptions !== 'object') {
      draft.share.itemOptions = {};
    }
    const map = draft.share.itemOptions;
    let options = map[id];
    if (!options || typeof options !== 'object') {
      options = {};
      map[id] = options;
    }
    if (value === undefined || value === null || value === '') delete options[key];
    else options[key] = value;
    if (Object.keys(options).length === 0) delete map[id];
  } catch {
    /* a frozen draft is left untouched */
  }
}

/** Drop an entry's options after it is removed. */
function clearItemOptions(draft, id) {
  try {
    if (draft.share.itemOptions && typeof draft.share.itemOptions === 'object') {
      delete draft.share.itemOptions[id];
    }
  } catch {
    /* a frozen draft is left untouched */
  }
}

/**
 * The title a menu entry shows: the custom override or the built-in label.
 *
 * @param {object} draft
 * @param {string} id
 * @param {string} fallback
 * @returns {string}
 */
function displayTitle(draft, id, fallback) {
  const options = readItemOptions(draft, id);
  return options && typeof options.title === 'string' && options.title
    ? options.title
    : fallback;
}

/**
 * Build the collapsible options panel for one row.
 *
 * @param {{ draft: object, id: string, row: HTMLElement, detailsId: string }} source
 * @returns {HTMLElement}
 */
function createItemDetails({ draft, id, row, detailsId }) {
  const isSeparator = isSeparatorId(id);
  const details = el('div', 'sst-reorder__details');
  details.id = detailsId;
  details.hidden = true;

  const baseLabel = isSeparator ? t('share.separatorLabel') : itemLabel(id);
  const options = () => readItemOptions(draft, id) || {};
  const summaryLabel = row.querySelector('.sst-reorder__summary .sst-reorder__label');
  const applyTitle = () => {
    if (summaryLabel) summaryLabel.textContent = displayTitle(draft, id, baseLabel);
    row.classList.toggle('sst-reorder__row--custom', Boolean(options().title));
  };

  const titleField = el('label', 'sst-reorder__details-field');
  titleField.appendChild(el('span', 'sst-reorder__details-title', t('share.itemTitle')));
  const titleInput = createTextInput({
    value: options().title || '',
    label: t('share.itemTitleFor', { item: baseLabel }),
    placeholder: baseLabel,
    maxLength: SHARE_ITEM_TITLE_MAX,
    onChange: (value) => {
      const next = value.trim();
      writeItemOption(draft, id, 'title', next || undefined);
      applyTitle();
    },
  });
  titleField.appendChild(titleInput);
  details.appendChild(titleField);

  if (isSeparator) {
    details.appendChild(el('p', 'sst-reorder__details-note', t('share.separatorTitleDesc')));
    return details;
  }

  const hintField = el('label', 'sst-reorder__details-field');
  hintField.appendChild(el('span', 'sst-reorder__details-title', t('share.itemHint')));
  const hintInput = createTextArea({
    value: options().hint || '',
    label: t('share.itemHintFor', { item: baseLabel }),
    placeholder: t('share.itemHintPlaceholder'),
    maxLength: SHARE_ITEM_HINT_MAX,
    rows: 2,
    onChange: (value) => {
      const next = value.trim();
      writeItemOption(draft, id, 'hint', next || undefined);
      refreshHintToggle();
    },
  });
  hintField.appendChild(hintInput);
  details.appendChild(hintField);

  // The per-entry switch only makes sense when there is a description to
  // show: the built-in one or a custom one.
  const builtIn = id === 'screenshot' || id === 'image';
  const hintSwitch = createSwitchRow({
    checked: options().showHint !== false,
    label: t('share.itemShowHint'),
    hint: t('share.itemShowHintDesc'),
    onChange: (value) => {
      writeItemOption(draft, id, 'showHint', value ? undefined : false);
    },
  });
  hintSwitch.classList.add('sst-reorder__details-switch');
  details.appendChild(hintSwitch);

  function refreshHintToggle() {
    const available = builtIn || Boolean(options().hint);
    hintSwitch.hidden = !available;
    if (!available) {
      const button = hintSwitch.querySelector('.sst-switch');
      if (button) button.setAttribute('aria-checked', 'true');
    }
  }
  refreshHintToggle();

  return details;
}

/**
 * The visible label of a row, for announcements.
 */
function rowLabel(row) {
  const label = row ? row.querySelector('.sst-reorder__summary .sst-reorder__label') : null;
  return label && typeof label.textContent === 'string'
    ? label.textContent
    : '';
}

/**
 * Announce a row's new 1-based position after a move. Separator rows are told
 * apart (they share one label), so the message is unambiguous.
 *
 * @param {HTMLElement} card
 * @param {HTMLElement} row
 */
function announceMove(card, row) {
  const rows = rowNodes(card);
  const position = rows.indexOf(row) + 1;
  if (position < 1) return;
  announce(card, t('share.moved', {
    item: rowLabel(row),
    position: String(position),
    count: String(rows.length),
  }));
}

/**
 * Move a row one slot with an arrow button and keep focus on a control that
 * can still act: the same arrow if it is still enabled, otherwise the opposite
 * arrow (a row that reached an edge keeps a usable neighbour), and finally the
 * grip if the list has a single row.
 *
 * @param {{ draft: object, card: HTMLElement, row: HTMLElement, button: HTMLElement, delta: number }} source
 */
function stepRow({ draft, card, row, button, delta }) {
  const rows = rowNodes(card);
  const from = rows.indexOf(row);
  const moved = moveRow(draft, card, from, from + delta);
  if (!moved) return;
  announceMove(card, row);
  let target = button;
  if (!target || target.disabled) {
    target = row.querySelector('.sst-reorder__move-up');
    if (target && target.disabled) target = row.querySelector('.sst-reorder__move-down');
  }
  if (!target || target.disabled) target = row.querySelector('.sst-reorder__handle');
  try {
    if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
  } catch {
    /* focus is best-effort */
  }
}

/**
 * Delete a separator row and its draft entry, then keep focus inside the card
 * on the row that took its place (or on the add control when none is left).
 *
 * @param {{ draft: object, card: HTMLElement, row: HTMLElement }} source
 */
function removeSeparatorRow({ draft, card, row }) {
  const rows = rowNodes(card);
  const index = rows.indexOf(row);
  if (index < 0) return;
  const id = row.dataset.actionId;
  row.remove();
  clearItemOptions(draft, id);
  syncDraftOrder(draft, card);
  refreshRowStates(card);
  announce(card, t('share.separatorRemoved'));

  const remaining = rowNodes(card);
  const next = remaining[Math.min(index, remaining.length - 1)] || null;
  let target = next ? next.querySelector('.sst-reorder__handle') : null;
  if (!target) target = card.querySelector('.sst-reorder__add-btn');
  try {
    if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
  } catch {
    /* focus is best-effort */
  }
}

/**
 * Build the reorderable card for every menu entry: actions, separators, and
 * the trailing "Add separator" control.
 *
 * Only the rows are a `list`; the add control is a plain sibling, so the list
 * never contains an element that is not a listitem. Each row is a listitem and
 * its position is announced through a polite live region while it moves.
 *
 * @param {object} draft
 * @returns {HTMLElement}
 */
function createMenuItemsCard(draft) {
  const card = el('div', 'sst-reorder');
  const list = el('div', 'sst-reorder__rows');
  list.setAttribute('role', 'list');
  card.appendChild(list);

  // Created before any content arrives: a region added at the same moment as
  // the text it carries is often not announced.
  const announcer = el('div', 'sst-reorder__announcer');
  announcer.setAttribute('aria-live', 'polite');
  announcer.setAttribute('aria-atomic', 'true');
  card.appendChild(announcer);

  const order = Array.isArray(draft.share.actionOrder)
    ? draft.share.actionOrder
    : Object.keys(draft.share.actions || {});
  for (const id of order) list.appendChild(createItemRow({ draft, card, id }));
  refreshRowStates(card);

  const addRow = el('div', 'sst-reorder__add');
  addRow.appendChild(el('span', 'sst-reorder__add-spacer'));
  const addButton = el('button', 'sst-btn sst-btn--ghost sst-reorder__add-btn');
  addButton.type = 'button';
  addButton.textContent = t('share.addSeparator');
  addButton.setAttribute('aria-label', t('share.addSeparator'));
  addButton.addEventListener('click', () => addSeparator({ draft, card }));
  addRow.appendChild(addButton);
  card.appendChild(addRow);
  addButton.disabled = rowOrder(card).length >= SHARE_ACTION_ORDER_MAX;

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
  const rows = rowNodes(card);
  if (rows.length >= SHARE_ACTION_ORDER_MAX) return;

  // The insert point is the last non-separator row: find it by scanning from
  // the end instead of trimming a copy of the list first.
  let anchor = null;
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    if (!isSeparatorId(rows[index].dataset.actionId)) {
      anchor = rows[index];
      break;
    }
  }

  // Each new divider gets its own id, so it can carry its own title; the
  // legacy bare `separator` token stays reserved for the default order.
  const id = nextSeparatorId(rows);
  const row = createItemRow({ draft, card, id });
  const list = rowContainer(card);
  // Insert *above* the last action, not after it: a divider between the last
  // two entries is visible, while one below the last entry is collapsed away
  // by the menu.
  if (anchor) anchor.before(row);
  else list.insertBefore(row, list.firstChild);

  syncDraftOrder(draft, card);
  refreshRowStates(card);
  announce(card, t('share.separatorAdded'));
  const addButton = card.querySelector('.sst-reorder__add-btn');
  if (addButton) addButton.focus({ preventScroll: true });
}

/**
 * The next free generated divider id (`separator-1`, `separator-2`, …) for the
 * rows on screen.
 *
 * @param {HTMLElement[]} rows
 * @returns {string}
 */
function nextSeparatorId(rows) {
  const used = new Set(rows.map((row) => row.dataset.actionId));
  let index = 1;
  while (used.has(`${SHARE_SEPARATOR_ID}-${index}`)) index += 1;
  return `${SHARE_SEPARATOR_ID}-${index}`;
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
