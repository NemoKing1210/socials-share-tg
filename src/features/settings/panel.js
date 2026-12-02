/**
 * Settings panel shell.
 *
 * Pages register themselves with `registerPage`; the shell owns the dialog,
 * navigation, search filter, draft state and persistence. The draft is a deep
 * clone of the stored settings, so pages mutate it freely until Save.
 */
import { createIcon } from '../../ui/icons.js';
import { emit } from '../../core/bus.js';
import { getDefaults } from '../../core/constants.js';
import { Codes, createLogger } from '../../core/logger/index.js';
import { getSettings, normalizeImportedSettings, saveSettings } from '../../core/settings.js';
import { t } from '../../i18n/index.js';
import { showToast } from '../../ui/toast.js';
import { el, toArray } from '../../utils/dom.js';
import { lockPageScroll, unlockPageScroll } from '../../utils/scrollLock.js';
import { confirmDialog } from './confirm.js';
import { createButton } from './controls.js';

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

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'a[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** id -> normalised page descriptor, in registration order. */
const pages = new Map();

let panelSeq = 0;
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

/** @returns {boolean} */
export function isSettingsPanelOpen() {
  return state !== null;
}

/** Close the panel without saving. Safe to call when it is already closed. */
export function closeSettingsPanel() {
  const current = state;
  if (!current) return;
  state = null;
  try {
    document.removeEventListener('keydown', current.onKeyDown, true);
  } catch {
    /* the document may already be gone */
  }
  try {
    current.overlay.remove();
    unlockPageScroll();
    const previous = current.previousFocus;
    if (previous && previous.isConnected && typeof previous.focus === 'function') {
      previous.focus();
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
 * Build the dialog and append it to the page. Any open panel is rebuilt.
 *
 * @param {string} [pageId]
 */
export function openSettingsPanel(pageId) {
  if (typeof document === 'undefined' || !document.body) return;
  closeSettingsPanel();

  const draft = getDraft();
  const previousFocus = document.activeElement;
  const overlay = el('div', 'sst-panel');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.tabIndex = -1;

  const dialog = el('div', 'sst-panel__dialog');
  overlay.appendChild(dialog);

  const header = el('header', 'sst-panel__header');
  const titleId = `sst-panel-title-${++panelSeq}`;
  const title = el('h2', 'sst-panel__title', t('settings.title'));
  title.id = titleId;
  overlay.setAttribute('aria-labelledby', titleId);
  header.appendChild(title);

  const search = el('input', 'sst-panel__search');
  search.type = 'search';
  search.placeholder = t('settings.search');
  search.setAttribute('aria-label', t('settings.search'));
  header.appendChild(search);
  dialog.appendChild(header);

  const nav = el('nav', 'sst-panel__nav');
  nav.setAttribute('aria-label', t('settings.title'));
  dialog.appendChild(nav);

  const body = el('div', 'sst-panel__body');
  dialog.appendChild(body);

  const footer = el('footer', 'sst-panel__footer');
  footer.append(
    createButton({ label: t('settings.save'), tone: 'primary', onClick: savePanel }),
    createButton({ label: t('settings.cancel'), tone: 'ghost', onClick: closeSettingsPanel }),
    createButton({ label: t('settings.reset'), tone: 'danger', onClick: handleReset }),
  );
  dialog.appendChild(footer);

  const requested = typeof pageId === 'string' && pages.has(pageId)
    ? pageId
    : firstPageId();

  const current = {
    overlay,
    dialog,
    nav,
    body,
    search,
    draft,
    previousFocus,
    activePageId: requested,
    emptyEl: null,
    onKeyDown: null,
  };
  current.onKeyDown = (event) => handleKeyDown(current, event);
  state = current;

  search.addEventListener('input', () => {
    if (state === current) applySearch(current);
  });
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeSettingsPanel();
  });
  document.addEventListener('keydown', current.onKeyDown, true);

  buildNav(current);
  renderActivePage(current);

  document.body.appendChild(overlay);
  lockPageScroll();
  try {
    overlay.focus();
  } catch {
    /* focus is best-effort */
  }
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
    if (!grouped.has(page.group)) grouped.set(page.group, []);
    grouped.get(page.group).push(page);
  }

  for (const [group, groupPages] of grouped) {
    if (group) nav.appendChild(el('div', 'sst-panel__group-title', group));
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
  updateActiveNav(current);
  renderActivePage(current);
}

/**
 * Render the active page into the body.
 *
 * @param {object} current
 */
function renderActivePage(current) {
  current.body.replaceChildren();
  current.emptyEl = null;

  const page = current.activePageId ? pages.get(current.activePageId) : null;
  if (!page) {
    showEmpty(current);
    return;
  }

  try {
    page.render(current.body, current.draft);
  } catch (error) {
    log.error(Codes.PANEL_SAVE, 'settings page render failed', { page: page.id, error });
  }
  applySearch(current);
}

/**
 * Filter rows, fields and sections by the search query.
 *
 * @param {object} current
 */
function applySearch(current) {
  const page = current.activePageId ? pages.get(current.activePageId) : null;
  if (!page) {
    showEmpty(current);
    return;
  }

  const query = current.search.value.trim().toLowerCase();
  const entries = toArray(
    current.body.querySelectorAll('.sst-row, .sst-field, .sst-section'),
  );

  if (!query) {
    for (const entry of entries) entry.hidden = false;
    hideEmpty(current);
    return;
  }

  let matches = 0;
  for (const entry of entries) {
    const match = (entry.textContent || '').toLowerCase().includes(query);
    entry.hidden = !match;
    if (match) matches += 1;
  }

  if (matches > 0) hideEmpty(current);
  else showEmpty(current);
}

/** @param {object} current */
function showEmpty(current) {
  if (!current.emptyEl) {
    current.emptyEl = el('div', 'sst-panel__empty', t('settings.searchEmpty'));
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
 * Escape closes, Tab is trapped inside the dialog. While a confirm dialog is
 * open it owns the keyboard.
 *
 * @param {object} current
 * @param {KeyboardEvent} event
 */
function handleKeyDown(current, event) {
  if (state !== current) return;
  try {
    if (document.querySelector('.sst-confirm')) return;
  } catch {
    /* fall through */
  }

  if (event.key === 'Escape') {
    event.preventDefault();
    closeSettingsPanel();
    return;
  }
  if (event.key !== 'Tab') return;

  const focusable = toArray(current.overlay.querySelectorAll(FOCUSABLE_SELECTOR))
    .filter((node) => !node.closest('[hidden]'));
  if (focusable.length === 0) {
    event.preventDefault();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  // The overlay itself is focusable (`tabindex="-1"`) but is not part of the
  // cycle, so it counts as "outside" and Tab always lands on a real control.
  const index = focusable.indexOf(active);

  // Move focus explicitly instead of relying on the host's native tab order:
  // the cycle then wraps in both directions and can never leave the dialog.
  event.preventDefault();
  let next;
  if (index === -1) {
    next = event.shiftKey ? last : first;
  } else if (event.shiftKey) {
    next = focusable[(index - 1 + focusable.length) % focusable.length];
  } else {
    next = focusable[(index + 1) % focusable.length];
  }
  next.focus();
}

/** Save the draft, broadcast the change and close. */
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
