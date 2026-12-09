/**
 * Settings panel shell.
 *
 * Pages register themselves with `registerPage`; the shell owns the dock,
 * navigation, search filter, draft state and persistence. The draft is a deep
 * clone of the stored settings, so pages mutate it freely until Save.
 *
 * The panel docks to the right edge of the window and pushes the page aside by
 * its own width, so the page stays visible and scrollable while settings are
 * previewed against it. It is not modal: no scroll lock and no focus trap.
 */
import { createIcon } from '../../ui/icons.js';
import { emit } from '../../core/bus.js';
import { getDefaults } from '../../core/constants.js';
import { Codes, createLogger } from '../../core/logger/index.js';
import { getSettings, normalizeImportedSettings, saveSettings } from '../../core/settings.js';
import { currentThemeClass } from '../../core/theme.js';
import { t } from '../../i18n/index.js';
import { showToast } from '../../ui/toast.js';
import { el, toArray } from '../../utils/dom.js';
import { resolveTheme, themeClass } from '../../utils/theme.js';
import { confirmDialog } from './confirm.js';
import { createButton, shieldFieldControl } from './controls.js';
import { cancelReorder, isReorderDragging } from './reorderState.js';
import { DOCK_DEFAULT, DOCK_MAX, DOCK_MIN, DOCK_STEP, DOCK_STEP_LARGE, clampChosenWidth, clampDockWidth, dockOffset, isFullDock } from './dock.js';

const log = createLogger('settings-panel');

/** Events a successful save broadcasts, in a fixed order. */
const SETTINGS_EVENTS = [
  'settings:general',
  'settings:sites',
  'settings:button',
  'settings:sharing',
  'settings:screenshot',
  'settings:language',
  'settings:toasts',
];

/** Classes stamped on `<html>` while the dock is open. */
const DOCK_OPEN_CLASS = 'sst-dock-open';
const DOCK_FULL_CLASS = 'sst-dock-full';
/** Stamped on `<html>` while the rail's edge is being dragged. */
const DOCK_RESIZE_CLASS = 'sst-dock-resizing';

/**
 * Marks a row a tab hides conditionally. The search filter owns `hidden` on
 * every row, so conditional visibility is expressed with this attribute
 * instead and the filter keeps those rows out of results.
 */
export const CONDITIONAL_ROW_ATTR = 'data-sst-conditional-hidden';

/** Text containers the search highlights; controls and options stay untouched. */
const HIGHLIGHT_SELECTOR = [
  '.sst-row__title',
  '.sst-hint',
  '.sst-section__title',
  '.sst-section__hint',
  '.sst-reorder__label',
  '.sst-about__name',
  '.sst-about__tagline',
  '.sst-about__link',
  '.sst-panel__result-title',
].join(', ');

/** id -> normalised page descriptor, in registration order. */
const pages = new Map();

/** @type {object|null} */
let state = null;

/** Deep clone helper; structuredClone is available in every target runtime. */
function clone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

/**
 * Register (or replace) a settings page.
 *
 * @param {object} page
 * @param {string} page.id
 * @param {string} [page.group]
 * @param {string|Function} [page.icon] a glyph name or an `icons.js` builder
 * @param {string} [page.labelKey]
 * @param {string} [page.descKey]
 * @param {(container: HTMLElement, draft: object) => void} page.render
 */
export function registerPage(page) {
  try {
    if (!page || typeof page !== 'object') return;
    const { id, render } = page;
    if (typeof id !== 'string' || id === '') return;
    if (typeof render !== 'function') return;
    pages.set(id, {
      id,
      group: typeof page.group === 'string' ? page.group : '',
      groupKey: typeof page.groupKey === 'string' ? page.groupKey : '',
      icon: typeof page.icon === 'string' || typeof page.icon === 'function' ? page.icon : '',
      labelKey: typeof page.labelKey === 'string' ? page.labelKey : '',
      descKey: typeof page.descKey === 'string' ? page.descKey : '',
      render,
    });
  } catch {
    /* a malformed page must never break registration */
  }
}

/**
 * A deep clone of the currently stored settings, safe for pages to mutate.
 *
 * @returns {object}
 */
export function getDraft() {
  return clone(getSettings());
}

/**
 * Re-stamp the dock with the theme the draft currently selects, so changing
 * the theme row previews the result before Save. Safe to call when the panel
 * is closed.
 */
export function refreshSettingsTheme() {
  const current = state;
  if (!current) return;
  try {
    const preference = current.draft && current.draft.theme;
    current.dock.classList.remove('sst-theme-light', 'sst-theme-dark');
    current.dock.classList.add(themeClass(resolveTheme(preference)));
  } catch {
    /* a malformed draft must not break the open panel */
  }
}

/** @returns {boolean} */
export function isSettingsPanelOpen() {
  return state !== null;
}

/**
 * Re-run the active page's search filter. A page calls this when it changes
 * which of its own rows are conditionally visible, so a query already in the
 * search box is applied to the new state immediately.
 */
export function refreshSettingsSearch() {
  if (state) applySearch(state);
}

/** Close the panel without saving. Safe to call when it is already closed. */
export function closeSettingsPanel() {
  const current = state;
  if (!current) return;
  state = null;
  // A drag owns the pointer listeners; release them before the dock (and its
  // rows) leave the DOM so the shared flag never stays stuck on.
  cancelReorder();
  try {
    endResizeDrag(current);
    document.removeEventListener('keydown', current.onKeyDown, true);
    window.removeEventListener('resize', current.onResize);
  } catch {
    /* the document may already be gone */
  }
  try {
    current.dock.remove();
    clearDockGeometry();
    const previous = current.previousFocus;
    if (previous && previous.isConnected && typeof previous.focus === 'function') {
      previous.focus({ preventScroll: true });
    }
  } catch {
    /* teardown is best-effort */
  }
}

/**
 * The userscript version from the manager, or the development fallback.
 *
 * @returns {string}
 */
export function getScriptVersion() {
  try {
    const version = globalThis.GM_info?.script?.version;
    return typeof version === 'string' && version ? version : '0.1.0';
  } catch {
    return '0.1.0';
  }
}

/**
 * Persist an imported backup and notify listeners. The panel closes if open.
 *
 * @param {unknown} settings
 */
export function applyImportedSettings(settings) {
  try {
    const normalized = normalizeImportedSettings(settings);
    const saved = saveSettings(normalized);
    emitSettingsEvents(saved);
    closeSettingsPanel();
  } catch (error) {
    log.error(Codes.PANEL_SAVE, 'applying imported settings failed', error);
  }
}

/**
 * Build the dock and append it to the page. Any open panel is rebuilt.
 *
 * @param {string} [pageId]
 */
export function openSettingsPanel(pageId) {
  if (typeof document === 'undefined' || !document.body) return;
  closeSettingsPanel();

  const draft = getDraft();
  const previousFocus = document.activeElement;

  // The dock root is a positioning frame only; the rail inside it is the
  // complementary landmark. A `div` is used rather than `<aside>` because some
  // host pages restyle or repurpose semantic landmarks.
  const dock = el('div', 'sst-dock');
  dock.classList.add(currentThemeClass());

  const panel = el('section', 'sst-panel');
  panel.setAttribute('role', 'complementary');
  panel.setAttribute('aria-label', t('settings.title'));
  panel.tabIndex = -1;

  const resizer = el('div', 'sst-panel__resizer');
  resizer.tabIndex = 0;
  resizer.setAttribute('role', 'separator');
  resizer.setAttribute('aria-orientation', 'vertical');
  resizer.setAttribute('aria-label', t('settings.resize'));
  resizer.setAttribute('aria-valuemin', String(DOCK_MIN));
  resizer.setAttribute('aria-valuemax', String(DOCK_MAX));
  panel.appendChild(resizer);

  dock.appendChild(panel);

  const header = el('header', 'sst-panel__header');
  const title = el('h2', 'sst-panel__title', t('settings.title'));
  header.appendChild(title);

  const closeButton = el('button', 'sst-panel__close');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', t('settings.close'));
  closeButton.appendChild(createIcon('close', 'error') ?? document.createTextNode('×'));
  closeButton.addEventListener('click', closeSettingsPanel);
  header.appendChild(closeButton);

  const search = el('input', 'sst-panel__search');
  search.type = 'search';
  search.placeholder = t('settings.search');
  search.setAttribute('aria-label', t('settings.search'));
  shieldFieldControl(search);

  // The magnifier is decorative; the field carries the accessible name.
  const searchWrap = el('div', 'sst-panel__search-wrap');
  const searchIcon = createIcon('search');
  if (searchIcon) {
    searchIcon.classList.add('sst-panel__search-icon');
    searchIcon.setAttribute('aria-hidden', 'true');
    searchWrap.appendChild(searchIcon);
  }
  searchWrap.appendChild(search);
  header.appendChild(searchWrap);
  panel.appendChild(header);

  const main = el('div', 'sst-panel__main');
  panel.appendChild(main);

  const nav = el('nav', 'sst-panel__nav');
  nav.setAttribute('aria-label', t('settings.title'));
  main.appendChild(nav);

  const body = el('div', 'sst-panel__body');
  body.tabIndex = -1;
  main.appendChild(body);

  const footer = el('footer', 'sst-panel__footer');
  footer.append(
    createButton({ label: t('settings.save'), tone: 'primary', onClick: savePanel }),
    createButton({ label: t('settings.reset'), tone: 'danger', onClick: handleReset }),
    createButton({ label: t('settings.cancel'), tone: 'ghost', onClick: closeSettingsPanel }),
  );
  panel.appendChild(footer);

  const requested = typeof pageId === 'string' && pages.has(pageId)
    ? pageId
    : firstPageId();

  const current = {
    dock,
    panel,
    resizer,
    nav,
    body,
    search,
    draft,
    previousFocus,
    activePageId: requested,
    emptyEl: null,
    summaryEl: null,
    /** True while the body shows results from every tab instead of one page. */
    searching: false,
    /** Suppresses the filter while pages are being rebuilt. */
    rendering: false,
    onKeyDown: null,
    onResize: null,
    width: clampChosenWidth(draft.panel?.width),
    full: false,
    dragging: false,
    onResizerKeyDown: null,
    onResizerPointerDown: null,
    onDragMove: null,
    onDragEnd: null,
    dragClientX: null,
  };
  current.onKeyDown = (event) => handleKeyDown(current, event);
  current.onResize = () => syncDockGeometry(current);
  current.onResizerKeyDown = (event) => handleResizerKeyDown(current, event);
  current.onResizerPointerDown = (event) => startResizeDrag(current, event);
  current.onDragMove = (event) => handleDragMove(current, event);
  current.onDragEnd = () => endResizeDrag(current);
  state = current;

  resizer.addEventListener('keydown', current.onResizerKeyDown);
  resizer.addEventListener('pointerdown', current.onResizerPointerDown);
  resizer.addEventListener('dblclick', () => setDockWidth(current, DOCK_DEFAULT));

  search.addEventListener('input', () => {
    if (state !== current) return;
    // Entering or leaving search swaps the whole body: one tab when idle, every
    // tab grouped into results while a query is present.
    if (Boolean(searchQuery(current)) !== current.searching) renderActivePage(current);
    else applySearch(current);
  });
  document.addEventListener('keydown', current.onKeyDown, true);
  window.addEventListener('resize', current.onResize);

  buildNav(current);
  renderActivePage(current);

  document.body.appendChild(dock);
  syncDockGeometry(current);
  document.documentElement.classList.add(DOCK_OPEN_CLASS);

  try {
    panel.focus({ preventScroll: true });
  } catch {
    /* focus is best-effort */
  }
}

/** Current layout viewport width, or `null` when it cannot be read. */
function layoutWidth() {
  try {
    return window.innerWidth;
  } catch {
    return null;
  }
}

/**
 * Recompute the full-rail state for the current window. The chosen width is
 * left alone: only rendering caps it, so a window resize never rewrites the
 * stored preference.
 *
 * @param {object} current
 */
function syncDockGeometry(current) {
  if (state !== current) return;
  current.full = isFullDock(layoutWidth());
  applyDockGeometry(current);
}

/** @param {object} current */
function applyDockGeometry(current) {
  const viewport = layoutWidth();
  const root = document.documentElement;
  const rendered = current.full ? 0 : dockOffset(current.width, viewport);

  if (current.full) root.style.removeProperty('--sst-dock-width');
  else root.style.setProperty('--sst-dock-width', `${clampDockWidth(current.width, viewport)}px`);
  root.style.setProperty('--sst-dock-offset', `${rendered}px`);
  current.dock.classList.toggle('sst-dock--full', current.full);
  root.classList.toggle(DOCK_FULL_CLASS, current.full);
  if (current.resizer) {
    current.resizer.hidden = current.full;
    current.resizer.setAttribute('aria-valuenow', String(current.width));
    current.resizer.setAttribute(
      'aria-valuetext',
      `${clampDockWidth(current.width, viewport)} px`,
    );
  }
}

/**
 * Adopt a new chosen width: clamp it, write it to the draft, re-render and
 * keep any open width field in sync.
 *
 * @param {object} current
 * @param {unknown} value
 */
function setDockWidth(current, value) {
  if (state !== current) return;
  const next = clampChosenWidth(value);
  current.width = next;
  try {
    if (!current.draft.panel || typeof current.draft.panel !== 'object') current.draft.panel = {};
    current.draft.panel.width = next;
  } catch {
    /* a frozen draft must not break resizing */
  }
  applyDockGeometry(current);
  for (const input of current.panel.querySelectorAll('[data-sst-panel-width]')) {
    input.value = String(next);
  }
}

/**
 * Apply a width to the open dock. A closed dock ignores it: the next open
 * reads the stored value.
 *
 * @param {unknown} value
 */
export function applyDockWidth(value) {
  const current = state;
  if (!current) return;
  setDockWidth(current, value);
}

/**
 * The viewport width a pointer position implies for the rail.
 *
 * @param {object} current
 * @param {number} clientX
 * @returns {number}
 */
function widthFromPointer(current, clientX) {
  const viewport = layoutWidth();
  if (viewport === null) return current.width;
  return viewport - Number(clientX);
}

/**
 * Begin a pointer drag on the rail edge. Pointer capture is attempted but
 * never required: the listeners that do the work live on `document`.
 *
 * @param {object} current
 * @param {PointerEvent} event
 */
function startResizeDrag(current, event) {
  if (state !== current) return;
  try {
    if (event && event.button !== undefined && event.button !== 0) return;
    if (typeof event.preventDefault === 'function') event.preventDefault();
  } catch {
    /* a hostile event object is ignored */
  }

  current.dragging = true;
  try {
    document.documentElement.classList.add(DOCK_RESIZE_CLASS);
  } catch {
    /* styling is best-effort */
  }
  try {
    if (current.resizer && typeof current.resizer.setPointerCapture === 'function') {
      current.resizer.setPointerCapture(event.pointerId);
    }
  } catch {
    /* document-level listeners carry the drag anyway */
  }

  try {
    document.addEventListener('pointermove', current.onDragMove);
    document.addEventListener('pointerup', current.onDragEnd);
    document.addEventListener('pointercancel', current.onDragEnd);
  } catch {
    /* the document may already be gone */
  }
}

/** @param {object} current @param {PointerEvent} event */
function handleDragMove(current, event) {
  if (state !== current || !current.dragging) return;
  try {
    const x = Number(event.clientX);
    if (!Number.isFinite(x)) return;
    setDockWidth(current, widthFromPointer(current, x));
  } catch {
    /* one bad move never ends the drag */
  }
}

/** @param {object} current */
function endResizeDrag(current) {
  if (!current.dragging) return;
  current.dragging = false;
  try {
    document.removeEventListener('pointermove', current.onDragMove);
    document.removeEventListener('pointerup', current.onDragEnd);
    document.removeEventListener('pointercancel', current.onDragEnd);
    document.documentElement.classList.remove(DOCK_RESIZE_CLASS);
  } catch {
    /* teardown is best-effort */
  }
  try {
    if (current.resizer && typeof current.resizer.releasePointerCapture === 'function') {
      current.resizer.releasePointerCapture();
    }
  } catch {
    /* capture was never acquired */
  }
}

/**
 * Arrow keys nudge the width, Home/End jump to the bounds, Enter resets.
 *
 * @param {object} current
 * @param {KeyboardEvent} event
 */
function handleResizerKeyDown(current, event) {
  if (state !== current) return;
  const step = event.shiftKey ? DOCK_STEP_LARGE : DOCK_STEP;
  let next = null;

  switch (event.key) {
    case 'ArrowLeft':
      next = current.width + step;
      break;
    case 'ArrowRight':
      next = current.width - step;
      break;
    case 'Home':
      next = DOCK_MIN;
      break;
    case 'End':
      next = DOCK_MAX;
      break;
    case 'Enter':
    case ' ':
      next = DOCK_DEFAULT;
      break;
    default:
      return;
  }

  try {
    if (typeof event.preventDefault === 'function') event.preventDefault();
  } catch {
    /* a hostile event object is ignored */
  }
  setDockWidth(current, next);
}

/** Remove the page-shift styles and classes the dock added. */
function clearDockGeometry() {
  try {
    const root = document.documentElement;
    root.classList.remove(DOCK_OPEN_CLASS, DOCK_FULL_CLASS);
    root.style.removeProperty('--sst-dock-width');
    root.style.removeProperty('--sst-dock-offset');
  } catch {
    /* teardown is best-effort */
  }
}

/**
 * The visible label for a nav group: a literal `group` wins, then the
 * localized `groupKey`, then nothing.
 *
 * @param {object} page
 * @returns {string}
 */
function groupText(page) {
  if (page.group) return page.group;
  return page.groupKey ? t(page.groupKey) : '';
}

/** @returns {string|null} */
function firstPageId() {
  for (const id of pages.keys()) return id;
  return null;
}

/**
 * Rebuild the navigation, grouping pages by their `group` in registration
 * order (a group is placed where its first page was registered).
 *
 * @param {object} current
 */
function buildNav(current) {
  const nav = current.nav;
  nav.replaceChildren();

  const grouped = new Map();
  for (const page of pages.values()) {
    const key = page.group || page.groupKey;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(page);
  }

  for (const [group, groupPages] of grouped) {
    if (group) nav.appendChild(el('div', 'sst-panel__group-title', groupText(groupPages[0])));
    for (const page of groupPages) {
      const item = el('button', 'sst-panel__nav-item');
      item.type = 'button';
      item.dataset.pageId = page.id;
      if (page.icon) {
        const icon = el('span', 'sst-panel__nav-icon');
        icon.setAttribute('aria-hidden', 'true');
        const built = createIcon(page.icon);
        if (built) icon.appendChild(built);
        item.appendChild(icon);
      }
      item.appendChild(el('span', 'sst-panel__nav-label', page.labelKey ? t(page.labelKey) : page.id));
      if (page.descKey) item.title = t(page.descKey);
      item.addEventListener('click', () => selectPage(current, page.id));
      nav.appendChild(item);
    }
  }

  updateActiveNav(current);
}

/**
 * @param {object} current
 */
function updateActiveNav(current) {
  for (const item of toArray(current.nav.querySelectorAll('.sst-panel__nav-item'))) {
    const active = item.dataset.pageId === current.activePageId;
    item.classList.toggle('sst-panel__nav-item--active', active);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
}

/**
 * @param {object} current
 * @param {string} id
 */
function selectPage(current, id) {
  if (state !== current || !pages.has(id)) return;
  current.activePageId = id;
  // Picking a tab is a destination, not a filter: leave the cross-tab results
  // and clear the field so what is shown and what is typed always agree.
  if (current.search.value) current.search.value = '';
  updateActiveNav(current);
  renderActivePage(current);
}

/**
 * The trim/lower-cased query currently in the search field.
 *
 * @param {object} current
 * @returns {string}
 */
function searchQuery(current) {
  return (current.search.value || '').trim().toLowerCase();
}

/**
 * The text a page can be found by: its tab label, description and id.
 *
 * @param {object} page
 * @returns {string}
 */
function pageSearchText(page) {
  const label = page.labelKey ? t(page.labelKey) : page.id;
  const desc = page.descKey ? t(page.descKey) : '';
  return `${label} ${desc} ${groupText(page)} ${page.id}`.toLowerCase();
}

/** Rows and fields within a scope. */
function entriesIn(scope) {
  return toArray(scope.querySelectorAll('.sst-row, .sst-field'));
}

/** Cards within a scope. */
function sectionsIn(scope) {
  return toArray(scope.querySelectorAll('.sst-section'));
}

/**
 * Whether the query names the page itself. A page match shows every row in
 * that page: searching "Screenshot" should hand over the whole tab, not the
 * few rows that happen to contain the word.
 *
 * @param {object} current
 * @param {HTMLElement} group a result group, or the panel body in page mode
 * @param {string} query
 * @returns {boolean}
 */
function matchesPage(current, group, query) {
  if (!query) return false;
  if (current.searching) return (group.dataset.searchText || '').includes(query);
  const page = current.activePageId ? pages.get(current.activePageId) : null;
  return page ? pageSearchText(page).includes(query) : false;
}

/**
 * The text of a card's own header, ignoring its rows and nested cards.
 *
 * @param {HTMLElement} section
 * @returns {string}
 */
function sectionHeaderText(section) {
  const parts = [];
  for (const child of toArray(section.children)) {
    if (child.classList.contains('sst-section__title')
      || child.classList.contains('sst-section__hint')) {
      parts.push(child.textContent || '');
    }
  }
  return parts.join(' ').toLowerCase();
}

/**
 * Whether an entry lives inside a card whose header matched the query.
 *
 * @param {HTMLElement} entry
 * @param {Set<HTMLElement>} sections
 * @returns {boolean}
 */
function withinMatchedSection(entry, sections) {
  let node = entry.parentElement;
  while (node) {
    if (sections.has(node)) return true;
    node = node.parentElement;
  }
  return false;
}

/**
 * Render the active view. With a query in the field the body becomes a
 * cross-tab result list: every page is rendered in registration order under
 * its tab header, so matches stay editable in place. With an empty field only
 * the active page is rendered.
 *
 * @param {object} current
 */
function renderActivePage(current) {
  // Re-rendering drops the rows a drag was holding; cancel it first.
  cancelReorder();
  current.body.replaceChildren();
  current.emptyEl = null;
  current.summaryEl = null;
  current.searching = Boolean(searchQuery(current));
  current.panel.classList.toggle('sst-panel--search', current.searching);

  // Page renderers may call `refreshSettingsSearch` (the colour row does);
  // the filter must not run against a half-built body.
  current.rendering = true;
  try {
    if (current.searching) renderSearchResults(current);
    else renderActivePageOnly(current);
  } finally {
    current.rendering = false;
  }
  applySearch(current);
}

/**
 * Render one page with its head into the body.
 *
 * @param {object} current
 */
function renderActivePageOnly(current) {
  const page = current.activePageId ? pages.get(current.activePageId) : null;
  if (!page) {
    showEmpty(current);
    return;
  }

  const head = el('header', 'sst-panel__page-head');
  head.appendChild(el('h3', 'sst-panel__page-title', page.labelKey ? t(page.labelKey) : page.id));
  if (page.descKey) head.appendChild(el('p', 'sst-panel__page-desc', t(page.descKey)));
  current.body.appendChild(head);

  try {
    page.render(current.body, current.draft);
  } catch (error) {
    log.error(Codes.PANEL_SAVE, 'settings page render failed', { page: page.id, error });
  }
}

/**
 * Render every page as a result group, in registration order. Each group
 * carries its tab header (icon, label and a live match count); the filter
 * hides groups that have no matches.
 *
 * @param {object} current
 */
function renderSearchResults(current) {
  const summary = el('p', 'sst-panel__search-summary');
  summary.setAttribute('role', 'status');
  summary.setAttribute('aria-live', 'polite');
  summary.hidden = true;
  current.body.appendChild(summary);
  current.summaryEl = summary;

  for (const page of pages.values()) {
    const group = el('section', 'sst-panel__result-group');
    group.dataset.pageId = page.id;
    group.dataset.searchText = pageSearchText(page);

    const head = el('header', 'sst-panel__result-head');
    const icon = createIcon(page.icon);
    if (icon) {
      const box = el('span', 'sst-panel__result-icon');
      box.setAttribute('aria-hidden', 'true');
      box.appendChild(icon);
      head.appendChild(box);
    }
    head.appendChild(el('h3', 'sst-panel__result-title', page.labelKey ? t(page.labelKey) : page.id));
    const count = el('span', 'sst-panel__result-count');
    count.hidden = true;
    head.appendChild(count);
    group.appendChild(head);

    try {
      page.render(group, current.draft);
    } catch (error) {
      log.error(Codes.PANEL_SAVE, 'settings page render failed', { page: page.id, error });
    }

    current.body.appendChild(group);
  }
}

/**
 * Filter every row, field and card by the query. In search mode the scope is
 * each page group; otherwise it is the active page. A matching card header
 * keeps that whole card, and a matching page keeps every row in the page.
 *
 * @param {object} current
 */
function applySearch(current) {
  if (state !== current || current.rendering) return;

  const query = searchQuery(current);
  clearHighlights(current.body);

  if (!current.searching && !current.activePageId) {
    hideSummary(current);
    showEmpty(current);
    return;
  }

  const groups = current.searching
    ? toArray(current.body.querySelectorAll('.sst-panel__result-group'))
    : [current.body];

  let total = 0;
  for (const group of groups) {
    const pageMatch = matchesPage(current, group, query);
    const sections = sectionsIn(group);

    // A header match keeps its card: searching "Actions" reveals the action
    // rows instead of only the heading that contains the word.
    const headerMatches = new Set();
    if (query) {
      for (const section of sections) {
        if (sectionHeaderText(section).includes(query)) headerMatches.add(section);
      }
    }

    let visibleEntries = 0;
    for (const entry of entriesIn(group)) {
      // A conditionally hidden row (the colour row before "Custom" is picked)
      // is not a search result either, so it stays out of the count.
      const conditional = entry.hasAttribute(CONDITIONAL_ROW_ATTR);
      const match = !query
        || pageMatch
        || (entry.textContent || '').toLowerCase().includes(query)
        || withinMatchedSection(entry, headerMatches);
      entry.hidden = conditional || !match;
      if (match && !conditional) {
        visibleEntries += 1;
        if (query) highlightMatches(entry, query);
      }
    }

    let standaloneMatches = 0;
    for (const section of sections) {
      const own = entriesIn(section);
      if (own.length > 0) {
        section.hidden = !own.some((entry) => !entry.hidden);
        if (query && headerMatches.has(section)) highlightSectionHeader(section, query);
        continue;
      }
      // A card with no rows of its own (a heading plus prose) is matched on
      // its own text instead.
      const match = !query
        || pageMatch
        || (section.textContent || '').toLowerCase().includes(query);
      section.hidden = !match;
      if (match && query) {
        standaloneMatches += 1;
        highlightMatches(section, query);
      }
    }

    const groupTotal = visibleEntries + standaloneMatches;
    total += groupTotal;

    if (current.searching) {
      group.hidden = Boolean(query) && groupTotal === 0;
      updateGroupCount(group, groupTotal);
      if (pageMatch && query) {
        highlightMatches(group.querySelector('.sst-panel__result-title'), query);
      }
    }
  }

  if (total > 0) {
    hideEmpty(current);
    updateSummary(current, total);
  } else if (query) {
    hideSummary(current);
    showEmpty(current);
  } else {
    // A page that renders no rows is still a page, not a failed search.
    hideEmpty(current);
    hideSummary(current);
  }
}

/**
 * Highlight the query inside a card's own header only.
 *
 * @param {HTMLElement} section
 * @param {string} query
 */
function highlightSectionHeader(section, query) {
  for (const child of toArray(section.children)) {
    if (child.classList.contains('sst-section__title')
      || child.classList.contains('sst-section__hint')) {
      highlightMatches(child, query);
    }
  }
}

/**
 * Show the number of matches on one page group, or hide the badge at zero.
 *
 * @param {HTMLElement} group
 * @param {number} count
 */
function updateGroupCount(group, count) {
  const badge = group.querySelector('.sst-panel__result-count');
  if (!badge) return;
  badge.hidden = count === 0;
  badge.textContent = String(count);
  const label = t('settings.searchMatches', { count: String(count) });
  badge.setAttribute('aria-label', label);
  badge.setAttribute('title', label);
}

/**
 * @param {object} current
 * @param {number} total
 */
function updateSummary(current, total) {
  if (!current.summaryEl) return;
  current.summaryEl.hidden = false;
  current.summaryEl.textContent = t('settings.searchMatches', { count: String(total) });
}

/** @param {object} current */
function hideSummary(current) {
  if (!current.summaryEl) return;
  current.summaryEl.hidden = true;
}

/**
 * Wrap every occurrence of the query in the visible text containers with a
 * `<mark>`. Controls, options and the live chat bubble are never walked, so
 * highlighting cannot damage a control.
 *
 * @param {Element|null} root
 * @param {string} query lower-cased, non-empty
 */
function highlightMatches(root, query) {
  if (!root || !query) return;
  if (typeof root.matches === 'function' && root.matches(HIGHLIGHT_SELECTOR)) {
    markText(root, query);
  }
  for (const node of toArray(root.querySelectorAll(HIGHLIGHT_SELECTOR))) {
    markText(node, query);
  }
}

/**
 * Replace the matching slices of a text subtree with `<mark>` nodes.
 *
 * @param {Node} node
 * @param {string} query
 */
function markText(node, query) {
  if (!node) return;
  if (node.nodeType === 3) {
    const text = node.nodeValue || '';
    const lower = text.toLowerCase();
    let at = lower.indexOf(query);
    if (at < 0) return;
    const fragment = document.createDocumentFragment();
    let from = 0;
    while (at >= 0) {
      if (at > from) fragment.appendChild(document.createTextNode(text.slice(from, at)));
      const hit = el('mark', 'sst-search-hit');
      hit.textContent = text.slice(at, at + query.length);
      fragment.appendChild(hit);
      from = at + query.length;
      at = lower.indexOf(query, from);
    }
    if (from < text.length) fragment.appendChild(document.createTextNode(text.slice(from)));
    node.parentNode.replaceChild(fragment, node);
    return;
  }
  if (node.nodeType !== 1) return;
  const tag = node.tagName;
  if (tag === 'MARK' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') return;
  for (const child of Array.from(node.childNodes)) markText(child, query);
}

/**
 * Unwrap every highlight so the next query measures the plain text.
 *
 * @param {Element|null} root
 */
function clearHighlights(root) {
  if (!root) return;
  for (const mark of toArray(root.querySelectorAll('mark.sst-search-hit'))) {
    const parent = mark.parentNode;
    if (!parent) continue;
    parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
    parent.normalize();
  }
}

/** @param {object} current */
function showEmpty(current) {
  if (!current.emptyEl) {
    const box = el('div', 'sst-panel__empty');
    const icon = createIcon('search');
    if (icon) {
      const holder = el('span', 'sst-panel__empty-icon');
      holder.setAttribute('aria-hidden', 'true');
      holder.appendChild(icon);
      box.appendChild(holder);
    }
    box.appendChild(el('p', 'sst-panel__empty-title', t('settings.searchEmpty')));
    if (current.searching) {
      box.appendChild(el('p', 'sst-panel__empty-hint', t('settings.searchEmptyHint')));
    }
    current.emptyEl = box;
  }
  if (!current.emptyEl.isConnected) current.body.appendChild(current.emptyEl);
}

/** @param {object} current */
function hideEmpty(current) {
  if (!current.emptyEl) return;
  current.emptyEl.remove();
  current.emptyEl = null;
}

/**
 * The dock is not modal: Tab moves through the page and the rail naturally.
 * Escape clears a non-empty search first, then closes the dock; a confirm
 * dialog that is open owns the keyboard.
 *
 * @param {object} current
 * @param {KeyboardEvent} event
 */
function handleKeyDown(current, event) {
  if (state !== current) return;
  // A menu-item drag owns Escape while it runs: cancel the drag, keep the
  // dock and its draft.
  if (event.key === 'Escape' && isReorderDragging()) return;
  try {
    if (document.querySelector('.sst-confirm')) return;
  } catch {
    /* fall through */
  }

  if (event.key !== 'Escape') return;
  event.preventDefault();
  if (current.search.value) {
    current.search.value = '';
    renderActivePage(current);
    try {
      current.search.focus();
    } catch {
      /* focus is best-effort */
    }
    return;
  }
  closeSettingsPanel();
}

/**
 * Save the draft, broadcast the change and close. Closing keeps the familiar
 * "save and get back to the page" flow; the live preview in the General tab
 * already shows the result before the save, so there is no need to keep the
 * dock open to inspect it.
 */
function savePanel() {
  const current = state;
  if (!current) return;
  let saved;
  try {
    saved = saveSettings(current.draft);
  } catch (error) {
    log.error(Codes.PANEL_SAVE, 'saving settings failed', error);
    return;
  }
  emitSettingsEvents(saved);
  closeSettingsPanel();
  showToast({ type: 'success', title: t('toast.saved') });
}

/** Refill the draft from defaults after confirmation and re-render. */
async function handleReset() {
  const current = state;
  if (!current) return;
  const defaults = clone(getDefaults());
  const confirmed = await confirmDialog({
    title: t('settings.confirmReset'),
    message: t('settings.confirmResetDesc'),
    confirmLabel: t('settings.reset'),
  });
  if (!confirmed || state !== current) return;
  current.draft = defaults;
  setDockWidth(current, current.draft.panel.width);
  renderActivePage(current);
}

/**
 * @param {object} settings a complete, normalised settings record
 */
function emitSettingsEvents(settings) {
  const payloads = {
    'settings:general': { enabled: settings.enabled },
    'settings:sites': settings.sites,
    'settings:button': settings.button,
    'settings:sharing': settings.share,
    'settings:screenshot': settings.screenshot,
    'settings:language': settings.language,
    'settings:toasts': settings.toasts,
  };
  for (const event of SETTINGS_EVENTS) emit(event, payloads[event]);
}
