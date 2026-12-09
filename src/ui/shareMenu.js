import { t } from '../i18n/index.js';
import { el } from '../utils/dom.js';
import { watchNavigation } from '../utils/navigation.js';
import { createIcon } from './icons.js';

/**
 * Share menu popover.
 *
 * openShareMenu({ anchor, items, onClose, theme = null })
 *
 * `items` is an ordered list of actions and separators:
 *   Array<{ id, label, icon?, hint?, onSelect, preview? } | { separator: true, label? } | null>
 * A separator entry renders a divider; with a `label` the title is printed
 * above the rule. A `null` entry is an untitled divider. Separators never lead
 * or trail the menu and collapse when two would touch. An action without a
 * label or an `onSelect` function is skipped entirely.
 *
 * An action with a `preview` function gets an eye button at the right of its
 * row, just before the digit keycap. The button opens whatever the function
 * shows (the payload preview, the captured image, …) and never runs the action
 * itself. ArrowRight moves focus from the row to its eye, ArrowLeft moves
 * back, and Enter on the eye opens the preview; a mouse click does the same
 * without selecting the action.
 *
 * `theme` is the resolved `theme` setting ('light' | 'dark' | null). A non-null
 * theme adds the matching `sst-theme-*` class; `null` lets the stylesheet
 * follow `prefers-color-scheme`.
 *
 * The menu is an application menu (role="menu"): opening focuses the first
 * item, ArrowDown/ArrowUp wrap, Home/End jump, Enter/Space activate, Escape
 * closes and restores focus to the anchor, Tab closes without stealing
 * focus back. An outside pointerdown, a page scroll, a resize or a
 * navigation closes it. One menu is open at a time.
 *
 * Every action row carries a number keycap and `aria-keyshortcuts`; pressing
 * that digit activates the row, so a keyboard user can pick an action without
 * counting arrow presses. Dividers are not numbered, and only the first nine
 * actions get a keycap.
 *
 * `placement: 'center'` ignores the anchor's geometry and centers the popover
 * in the viewport, for the keyboard-shortcut path on a single-post page.
 * `placement: 'post'` docks the popover beside the anchor (usually the active
 * post): to its right when there is room, otherwise to its left, and below it
 * when the post spans the viewport. The anchor is then a location, not a menu
 * button, so it gets no `aria-expanded`. `returnFocus` names the element that
 * gets focus back on Escape instead of the anchor.
 */

const MENU_CLASS = 'sst-menu';
const ITEM_CLASS = 'sst-menu__item';
const ICON_CLASS = 'sst-menu__icon';
const LABEL_CLASS = 'sst-menu__label';
const HINT_CLASS = 'sst-menu__hint';
const PREVIEW_CLASS = 'sst-menu__preview';
const SEPARATOR_CLASS = 'sst-menu__separator';
const KEY_CLASS = 'sst-menu__key';
const TRAILING_CLASS = 'sst-menu__trailing';
const ABOVE_CLASS = 'sst-menu--above';
const CENTER_CLASS = 'sst-menu--center';
const POST_CLASS = 'sst-menu--post';

/** Space kept between the menu and the viewport edge, in CSS pixels. */
const EDGE_MARGIN = 8;
/** Space kept between the anchor and the menu, in CSS pixels. */
const ANCHOR_GAP = 4;
/** Space kept between a post and the menu docked beside it. */
const POST_GAP = 12;

/**
 * Events that must not reach the page while the pointer is over our menu.
 * The menu is appended to `<body>`, so without this the page's delegated
 * handlers would see every click inside it.
 */
const STAMP_EVENTS = ['pointerdown', 'mousedown', 'click', 'touchstart', 'contextmenu'];

/** The one open menu, or null. */
let state = null;

/** Whether a share menu is currently open. */
export function isShareMenuOpen() {
  return state !== null;
}

/**
 * Open the share menu, replacing any menu already open.
 *
 * @param {object} options
 * @param {HTMLElement} options.anchor Element the menu is positioned against.
 * @param {Array<object|null>} [options.items] Menu entries and separators.
 * @param {Function} [options.onClose] Called once when this menu closes.
 * @param {'light'|'dark'|null} [options.theme] Resolved interface theme.
 * @param {'anchor'|'center'|'post'} [options.placement] Where the popover sits.
 * @param {HTMLElement|null} [options.returnFocus] Element that gets focus back
 *   on Escape; defaults to the anchor.
 * @returns {HTMLElement|null} The menu root, or null when there is no document.
 */
export function openShareMenu({
  anchor,
  items,
  onClose,
  theme = null,
  placement = 'anchor',
  returnFocus = undefined,
} = {}) {
  if (typeof document === 'undefined' || !document.body) return null;
  if (state) closeMenu();

  const { menu, records } = buildMenu(items);
  if (theme === 'dark') menu.classList.add('sst-theme-dark');
  else if (theme === 'light') menu.classList.add('sst-theme-light');
  // Inline, so a page rule cannot turn our popover into a static block.
  menu.style.position = 'fixed';

  const record = {
    menu,
    anchor: anchor ?? null,
    returnFocus: returnFocus ?? anchor ?? null,
    decorateAnchor: placement === 'anchor' ? (anchor ?? null) : null,
    records,
    activeIndex: 0,
    onClose: typeof onClose === 'function' ? onClose : null,
    releaseNavigation: null,
    handlers: {},
  };

  for (let index = 0; index < records.length; index += 1) {
    const entry = records[index];
    const previewNode = entry.node.querySelector(`.${PREVIEW_CLASS}`);
    if (previewNode) entry.previewNode = previewNode;
    entry.node.addEventListener('click', (event) => {
      // The eye has its own handler; a click on it must not run the action.
      if (previewNode && previewNode.contains(event.target)) return;
      selectItem(record, index, false);
    });
    if (previewNode) {
      previewNode.addEventListener('click', (event) => {
        try {
          event.preventDefault();
          event.stopPropagation();
        } catch {
          /* a synthetic event may refuse */
        }
        runPreview(record, index);
      });
    }
  }
  menu.addEventListener('focusin', (event) => {
    const index = records.findIndex((entry) => entry.node === event.target
      || entry.node.contains(event.target));
    if (index >= 0) record.activeIndex = index;
  });

  const stamp = (event) => {
    try {
      event.stopPropagation();
    } catch {
      /* a synthetic event may refuse */
    }
  };
  record.handlers.stamp = stamp;
  for (const type of STAMP_EVENTS) menu.addEventListener(type, stamp);

  record.handlers.keydown = (event) => onKeyDown(record, event);
  record.handlers.pointerdown = (event) => {
    if (!eventInsideMenu(event, menu)) closeMenu();
  };
  record.handlers.viewport = (event) => {
    // Scrolling inside a tall menu is its own business, not a page scroll.
    if (event && event.type === 'scroll' && eventInsideMenu(event, menu)) return;
    closeMenu();
  };

  document.body.appendChild(menu);
  state = record;
  if (placement === 'center') positionCentered(menu);
  else if (placement === 'post') positionBesidePost(menu, record.anchor);
  else positionMenu(menu, record.anchor);

  if (record.decorateAnchor && typeof record.decorateAnchor.setAttribute === 'function') {
    try {
      record.decorateAnchor.setAttribute('aria-expanded', 'true');
    } catch {
      /* a detached/hostile anchor must not break opening */
    }
  }

  document.addEventListener('keydown', record.handlers.keydown, true);
  document.addEventListener('pointerdown', record.handlers.pointerdown, {
    capture: true,
    passive: true,
  });

  const view = typeof window !== 'undefined' ? window : null;
  if (view) {
    view.addEventListener('scroll', record.handlers.viewport, { capture: true, passive: true });
    view.addEventListener('resize', record.handlers.viewport, { capture: true, passive: true });
  }

  try {
    record.releaseNavigation = watchNavigation(() => closeMenu());
  } catch {
    record.releaseNavigation = null;
  }

  focusItem(record, 0);
  return menu;
}

/** Close the open menu, if any. Safe to call when nothing is open. */
export function closeShareMenu() {
  closeMenu();
}

/**
 * Build the menu root and its action records, normalising separators and
 * skipping unusable actions.
 *
 * @param {Array<object|null>|undefined} items
 * @returns {{ menu: HTMLElement, records: Array<{ id: any, node: HTMLElement, onSelect: Function }> }}
 */
function buildMenu(items) {
  const menu = el('div', MENU_CLASS);
  menu.setAttribute('role', 'menu');
  const records = [];
  const list = Array.isArray(items) ? items : [];
  let lastWasSeparator = true;

  for (const item of list) {
    if (item == null || (typeof item === 'object' && item.separator === true)) {
      if (!lastWasSeparator && records.length) {
        menu.appendChild(buildSeparator(item));
        lastWasSeparator = true;
      }
      continue;
    }
    if (typeof item !== 'object') continue;
    const label = item.label == null ? '' : String(item.label);
    if (!label || typeof item.onSelect !== 'function') continue;

    // Only the first nine actions get a digit: the digit is a quick way to
    // pick an action, and 1–9 covers every built-in item.
    const keyNumber = records.length < 9 ? records.length + 1 : 0;
    const node = buildItem(item, records.length, keyNumber);
    menu.appendChild(node);
    records.push({
      id: item.id,
      node,
      keyNumber,
      onSelect: item.onSelect,
      preview: typeof item.preview === 'function' ? item.preview : null,
    });
    lastWasSeparator = false;
  }

  // An action after a separator may have been skipped, leaving it trailing.
  while (menu.lastChild && menu.lastChild.classList.contains(SEPARATOR_CLASS)) {
    menu.removeChild(menu.lastChild);
  }

  return { menu, records };
}

/**
 * Build a divider. A titled divider is a labelled group (the title above the
 * rule) that assistive technology announces; an untitled one is a plain
 * separator. The title is page-derived text and is set through `textContent`.
 *
 * @param {object|null|undefined} item the separator entry, possibly titled
 * @returns {HTMLElement}
 */
function buildSeparator(item) {
  const label = item && typeof item === 'object' && item.label != null
    ? String(item.label)
    : '';
  if (!label) {
    const separator = el('div', SEPARATOR_CLASS);
    separator.setAttribute('role', 'separator');
    return separator;
  }
  const group = el('div', `${SEPARATOR_CLASS} ${SEPARATOR_CLASS}--titled`);
  group.setAttribute('role', 'separator');
  group.setAttribute('aria-label', label);
  const title = el('span', 'sst-menu__separator-title');
  title.setAttribute('aria-hidden', 'true');
  title.textContent = label;
  group.appendChild(title);
  return group;
}

/**
 * Build one menu item. `label` and `hint` are page-derived text, so they are
 * always assigned through `textContent`; only known icon markup is inserted
 * as HTML.
 *
 * @param {object} item
 * @param {number} index
 * @param {number} [keyNumber] the digit shortcut, or 0 for none
 * @returns {HTMLElement}
 */
function buildItem(item, index, keyNumber = 0) {
  const node = el('div', ITEM_CLASS);
  node.setAttribute('role', 'menuitem');
  node.tabIndex = -1;
  node.dataset.sstMenuItem = String(item.id ?? index);
  if (keyNumber) node.setAttribute('aria-keyshortcuts', String(keyNumber));
  if (typeof item.preview === 'function') node.classList.add(`${ITEM_CLASS}--previewable`);

  const iconNode = iconElement(item.icon);
  if (iconNode) {
    const icon = el('span', ICON_CLASS);
    icon.setAttribute('aria-hidden', 'true');
    icon.appendChild(iconNode);
    node.appendChild(icon);
  }

  const label = el('span', LABEL_CLASS);
  label.textContent = item.label == null ? '' : String(item.label);
  node.appendChild(label);

  // The description may still exist but be switched off for this entry; the
  // item is then a single-line row with no hint slot.
  if (item.showHint !== false && item.hint !== undefined && item.hint !== null && item.hint !== '') {
    const hint = el('span', HINT_CLASS);
    hint.textContent = String(item.hint);
    node.appendChild(hint);
  }

  const preview = typeof item.preview === 'function' ? buildPreviewButton() : null;
  if (keyNumber || preview) {
    const trailing = el('span', TRAILING_CLASS);
    // The eye comes first so the digit keeps the far right edge, where the
    // keycaps line up down the menu.
    if (preview) trailing.appendChild(preview);
    if (keyNumber) trailing.appendChild(buildKeyBadge(keyNumber));
    node.appendChild(trailing);
  }

  return node;
}

/**
 * The small keycap that shows the row's digit shortcut. It is decorative: the
 * row itself carries `aria-keyshortcuts`, which assistive technology announces.
 *
 * @param {number} number
 * @returns {HTMLElement}
 */
function buildKeyBadge(number) {
  const badge = el('span', KEY_CLASS);
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = String(number);
  return badge;
}

/**
 * The trailing eye button that opens an item's "what will be sent" preview.
 * It is a real button so it takes focus and is announced on its own; the
 * tooltip and accessible name both say "Preview". The button is hidden by CSS
 * (and therefore out of the accessibility tree) until its row is hovered or
 * focused; it never enters the Tab order, because ArrowRight moves focus onto
 * it from its row.
 *
 * @returns {HTMLButtonElement}
 */
function buildPreviewButton() {
  const button = el('button', PREVIEW_CLASS);
  button.type = 'button';
  button.tabIndex = -1;
  const label = t('preview.open');
  button.setAttribute('aria-label', label);
  button.setAttribute('title', label);
  const icon = iconElement('eye');
  if (icon) button.appendChild(icon);
  return button;
}

/**
 * Resolve an item icon to a fresh node. Anything unrecognised (including page
 * text) yields `null` and is not rendered: strings are never parsed as HTML.
 *
 * @param {unknown} icon
 * @returns {Element|null}
 */
function iconElement(icon) {
  if (icon === undefined || icon === null || icon === '') return null;
  return createIcon(icon);
}

/**
 * Dispatch a key while the menu is open.
 *
 * Registered on `document` in the capture phase so the menu, not the page,
 * owns navigation keys while it is visible.
 *
 * @param {object} record
 * @param {KeyboardEvent} event
 */
function onKeyDown(record, event) {
  if (state !== record) return;
  const key = event.key;

  if (key === 'Tab') {
    // Let the browser move focus itself; only the menu goes away.
    closeMenu();
    return;
  }
  if (key === 'Escape') {
    consume(event);
    closeMenu({ restoreFocus: true });
    return;
  }

  const count = record.records.length;
  if (!count) return;

  // A bare digit picks the matching action. A modified digit belongs to the
  // page or the browser (Ctrl+1 switches tabs), so it is left alone.
  if (/^[1-9]$/.test(key) && !event.ctrlKey && !event.altKey && !event.metaKey) {
    const index = record.records.findIndex((entry) => entry.keyNumber === Number(key));
    if (index >= 0) {
      consume(event);
      selectItem(record, index, true);
    }
    return;
  }

  // An eye is a button inside a row; arrows move between the row and its eye
  // instead of jumping to another action.
  const previewNode = previewOf(record, activeIndex(record));
  const focused = document.activeElement;
  const eyeFocused = previewNode && focused === previewNode;
  const rowFocused = !eyeFocused
    && previewNode
    && focused === record.records[activeIndex(record)].node;

  if (key === 'ArrowRight' && rowFocused) {
    consume(event);
    focusSafely(previewNode);
    return;
  }
  if (key === 'ArrowLeft' && eyeFocused) {
    consume(event);
    focusSafely(record.records[activeIndex(record)].node);
    return;
  }
  if ((key === 'Enter' || key === ' ') && eyeFocused) {
    consume(event);
    runPreview(record, activeIndex(record));
    return;
  }

  if (key === 'ArrowDown') {
    consume(event);
    focusItem(record, record.activeIndex + 1);
  } else if (key === 'ArrowUp') {
    consume(event);
    focusItem(record, record.activeIndex - 1);
  } else if (key === 'Home') {
    consume(event);
    focusItem(record, 0);
  } else if (key === 'End') {
    consume(event);
    focusItem(record, count - 1);
  } else if (key === 'Enter' || key === ' ' || key === 'Spacebar' || key === 'Space') {
    consume(event);
    selectItem(record, activeIndex(record), true);
  }
}

/** The eye button of a record's row, or `null`. */
function previewOf(record, index) {
  const entry = record.records[index];
  return entry && entry.previewNode ? entry.previewNode : null;
}

/** Focus a node without letting a detached node throw. */
function focusSafely(node) {
  if (!node || typeof node.focus !== 'function') return;
  try {
    node.focus();
  } catch {
    /* focus is best-effort */
  }
}

/**
 * The focused entry's index, falling back to the roving index when focus was
 * lost or never took (jsdom and odd hosts). Focus inside an entry's eye
 * button belongs to that entry.
 *
 * @param {object} record
 * @returns {number}
 */
function activeIndex(record) {
  let index = -1;
  try {
    const focused = document.activeElement;
    if (focused) {
      index = record.records.findIndex((entry) => entry.node === focused
        || entry.node.contains(focused));
    }
  } catch {
    /* fall through */
  }
  if (index >= 0) return index;
  const fallback = record.activeIndex;
  return fallback >= 0 && fallback < record.records.length ? fallback : 0;
}

/**
 * Move roving focus to an item, wrapping around either end.
 *
 * @param {object} record
 * @param {number} index
 */
function focusItem(record, index) {
  const count = record.records.length;
  if (!count) return;
  const normalized = ((Math.trunc(index) % count) + count) % count;
  record.activeIndex = normalized;
  try {
    record.records[normalized].node.focus();
  } catch {
    /* focus can fail on a detached node */
  }
}

/**
 * Close, then run an item's handler. Closing first means a handler that
 * opens another menu (or a modal) is not immediately torn down.
 *
 * @param {object} record
 * @param {number} index
 * @param {boolean} restoreFocus
 */
function selectItem(record, index, restoreFocus) {
  if (state !== record) return;
  const entry = record.records[index];
  if (!entry) return;
  closeMenu({ restoreFocus });
  entry.onSelect();
}

/**
 * Close, then run an item's preview. The preview gets its own overlay, so the
 * menu is torn down first and focus is not pulled back to the anchor.
 *
 * @param {object} record
 * @param {number} index
 */
function runPreview(record, index) {
  if (state !== record) return;
  const entry = record.records[index];
  if (!entry || typeof entry.preview !== 'function') return;
  const labelNode = entry.node.querySelector(`.${LABEL_CLASS}`);
  const label = labelNode && typeof labelNode.textContent === 'string'
    ? labelNode.textContent
    : '';
  closeMenu();
  // Focus returns to the anchor (or the requested element) so the dialog,
  // which remembers the focused element, hands focus back when it closes.
  focusSafely(record.returnFocus);
  try {
    entry.preview(label);
  } catch {
    /* a broken preview must not take the page down */
  }
}

/**
 * Tear the menu down, removing every document/window listener. Idempotent:
 * it clears the module state before doing anything that can re-enter.
 *
 * @param {{ restoreFocus?: boolean }} [options]
 */
function closeMenu({ restoreFocus = false } = {}) {
  if (!state) return;
  const record = state;
  state = null;

  try {
    document.removeEventListener('keydown', record.handlers.keydown, true);
    document.removeEventListener('pointerdown', record.handlers.pointerdown, true);
  } catch {
    /* the document may already be gone */
  }

  try {
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', record.handlers.viewport, true);
      window.removeEventListener('resize', record.handlers.viewport, true);
    }
  } catch {
    /* the window may already be gone */
  }

  for (const type of STAMP_EVENTS) record.menu.removeEventListener(type, record.handlers.stamp);

  if (typeof record.releaseNavigation === 'function') {
    try {
      record.releaseNavigation();
    } catch {
      /* one bad unsubscribe never blocks cleanup */
    }
  }

  try {
    record.menu.remove();
  } catch {
    /* already detached */
  }

  if (record.decorateAnchor && typeof record.decorateAnchor.setAttribute === 'function') {
    try {
      record.decorateAnchor.setAttribute('aria-expanded', 'false');
    } catch {
      /* ignore */
    }
  }

  if (restoreFocus && record.returnFocus && typeof record.returnFocus.focus === 'function') {
    try {
      record.returnFocus.focus();
    } catch {
      /* ignore */
    }
  }

  if (record.onClose) {
    try {
      record.onClose();
    } catch {
      /* a closing callback must not break teardown */
    }
  }
}

/**
 * Whether an event's dispatch path runs through the menu.
 *
 * @param {Event} event
 * @param {HTMLElement} menu
 * @returns {boolean}
 */
function eventInsideMenu(event, menu) {
  let path = [];
  try {
    if (typeof event.composedPath === 'function') path = event.composedPath();
  } catch {
    path = [];
  }
  if (!Array.isArray(path) || !path.length) {
    try {
      path = event.target ? [event.target] : [];
    } catch {
      path = [];
    }
  }
  for (const node of path) {
    if (!node || typeof node !== 'object') continue;
    if (node === menu) return true;
    try {
      if (node.nodeType && typeof menu.contains === 'function' && menu.contains(node)) return true;
    } catch {
      /* non-Node entries (Window) have no nodeType and are skipped */
    }
  }
  return false;
}

/**
 * Center the menu in the viewport. Used by the keyboard-shortcut path, where
 * there is no button to hang the popover under. Measurements are optional
 * (jsdom reports zeros), so a zero-sized menu still lands at the center.
 *
 * @param {HTMLElement} menu
 */
function positionCentered(menu) {
  menu.classList.add(CENTER_CLASS);
  menu.classList.remove(ABOVE_CLASS);
  menu.style.bottom = '';

  const view = typeof window !== 'undefined' ? window : null;
  const viewportWidth = positiveOrZero(view ? view.innerWidth : 0);
  const viewportHeight = positiveOrZero(view ? view.innerHeight : 0);
  const width = measure(menu, 'offsetWidth', 'width');
  const height = measure(menu, 'offsetHeight', 'height');

  const left = viewportWidth > 0
    ? Math.max(EDGE_MARGIN, (viewportWidth - width) / 2)
    : EDGE_MARGIN;
  const top = viewportHeight > 0
    ? Math.max(EDGE_MARGIN, (viewportHeight - height) / 2)
    : EDGE_MARGIN;
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

/**
 * Dock the menu beside a post: right of it when there is room, otherwise to
 * its left, and below it when the post spans the viewport. Vertically it
 * follows the post's top, clamped so the menu never leaves the screen. Every
 * measurement is optional (jsdom reports zeros), so all values are guarded.
 *
 * @param {HTMLElement} menu
 * @param {HTMLElement|null} post
 */
function positionBesidePost(menu, post) {
  menu.classList.add(POST_CLASS);
  menu.classList.remove(ABOVE_CLASS, CENTER_CLASS);
  menu.style.bottom = '';

  const rect = readRect(post);
  const top = finiteOr(rect.top, 0);
  const left = finiteOr(rect.left, 0);
  const right = finiteOr(rect.right, left + Math.max(0, finiteOr(rect.width, 0)));
  const bottom = finiteOr(rect.bottom, top + Math.max(0, finiteOr(rect.height, 0)));

  const view = typeof window !== 'undefined' ? window : null;
  const viewportWidth = positiveOrZero(view ? view.innerWidth : 0);
  const viewportHeight = positiveOrZero(view ? view.innerHeight : 0);
  const width = measure(menu, 'offsetWidth', 'width');
  const height = measure(menu, 'offsetHeight', 'height');

  const rightX = right + POST_GAP;
  const leftX = left - POST_GAP - width;
  const fitsRight = viewportWidth > 0 && rightX + width <= viewportWidth - EDGE_MARGIN;
  const fitsLeft = leftX >= EDGE_MARGIN;
  const beside = fitsRight || fitsLeft;

  let x;
  if (fitsRight) {
    x = rightX;
  } else if (fitsLeft) {
    x = leftX;
  } else if (viewportWidth > 0) {
    const maxX = Math.max(EDGE_MARGIN, viewportWidth - width - EDGE_MARGIN);
    x = Math.min(Math.max(left, EDGE_MARGIN), maxX);
  } else {
    x = Math.max(left, EDGE_MARGIN);
  }
  menu.style.left = `${x}px`;

  let y;
  if (beside) {
    y = top;
    if (viewportHeight > 0) y = Math.min(y, viewportHeight - height - EDGE_MARGIN);
  } else {
    const below = bottom + POST_GAP;
    const above = top - POST_GAP - height;
    if (viewportHeight > 0 && below + height <= viewportHeight - EDGE_MARGIN) y = below;
    else if (above >= EDGE_MARGIN) y = above;
    else y = viewportHeight > 0 ? viewportHeight - height - EDGE_MARGIN : EDGE_MARGIN;
  }
  y = Math.max(EDGE_MARGIN, y);
  menu.style.top = `${y}px`;
}

/**
 * Position the menu against the anchor: below by default, above when it
 * cannot fit below and there is more room above, clamped to the viewport.
 * Every measurement is optional (jsdom reports zeros), so all values are
 * guarded.
 *
 * @param {HTMLElement} menu
 * @param {HTMLElement|null} anchor
 */
function positionMenu(menu, anchor) {
  const rect = readRect(anchor);
  const top = finiteOr(rect.top, 0);
  const left = finiteOr(rect.left, 0);
  const bottom = finiteOr(rect.bottom, top + Math.max(0, finiteOr(rect.height, 0)));

  const view = typeof window !== 'undefined' ? window : null;
  const viewportWidth = positiveOrZero(view ? view.innerWidth : 0);
  const viewportHeight = positiveOrZero(view ? view.innerHeight : 0);
  const width = measure(menu, 'offsetWidth', 'width');
  const height = measure(menu, 'offsetHeight', 'height');

  let x = left;
  if (viewportWidth > 0) {
    const maxX = Math.max(EDGE_MARGIN, viewportWidth - width - EDGE_MARGIN);
    x = Math.min(Math.max(x, EDGE_MARGIN), maxX);
  } else {
    x = Math.max(x, EDGE_MARGIN);
  }
  menu.style.left = `${x}px`;

  const spaceBelow = viewportHeight > 0 ? viewportHeight - bottom : 0;
  const spaceAbove = top;
  const flip = viewportHeight > 0
    && height > 0
    && height + ANCHOR_GAP > spaceBelow
    && spaceAbove > spaceBelow;

  if (flip) {
    menu.classList.add(ABOVE_CLASS);
    menu.style.top = '';
    menu.style.bottom = `${Math.max(EDGE_MARGIN, viewportHeight - top + ANCHOR_GAP)}px`;
  } else {
    menu.classList.remove(ABOVE_CLASS);
    menu.style.bottom = '';
    menu.style.top = `${bottom + ANCHOR_GAP}px`;
  }
}

/** Anchor rect, or an empty object when the anchor cannot provide one. */
function readRect(anchor) {
  try {
    if (!anchor || typeof anchor.getBoundingClientRect !== 'function') return {};
    const rect = anchor.getBoundingClientRect();
    return rect && typeof rect === 'object' ? rect : {};
  } catch {
    return {};
  }
}

/** A finite number, else the fallback. */
function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

/** A finite, non-negative number, else 0. */
function positiveOrZero(value) {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * A menu dimension: `offsetHeight`/`offsetWidth` when the engine reports
 * layout, otherwise the bounding rect, otherwise 0.
 */
function measure(menu, offsetProperty, rectProperty) {
  const offset = menu[offsetProperty];
  if (Number.isFinite(offset) && offset > 0) return offset;
  try {
    const rect = menu.getBoundingClientRect();
    const value = rect ? rect[rectProperty] : 0;
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

/** preventDefault + stopPropagation, tolerating synthetic events. */
function consume(event) {
  try {
    event.preventDefault();
  } catch {
    /* ignore */
  }
  try {
    event.stopPropagation();
  } catch {
    /* ignore */
  }
}
