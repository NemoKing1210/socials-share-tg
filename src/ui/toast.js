import { TOAST_MAX_DURATION_MS, TOAST_POSITIONS } from '../core/constants.js';
import { getToastsSettings } from '../core/settings.js';
import { currentThemeClass } from '../core/theme.js';
import { t } from '../i18n/index.js';
import { el, toArray } from '../utils/dom.js';
import { TYPE_ICONS, createIcon } from './icons.js';

/**
 * Toast notifications.
 *
 * showToast({
 *   type: 'info' | 'success' | 'warning' | 'error',  // default 'info'
 *   icon,        // built-in key ('copy', 'telegram', …) or a raw SVG string
 *   title,       // bold headline
 *   message,     // secondary text (optional)
 *   duration,    // ms before auto-dismiss, 0 keeps it sticky (default: settings)
 *   key,         // dedup key: a visible toast with the same key is refreshed
 *   onClick,     // whole-toast click action (optional)
 *   actions,     // [{ label, tone: 'primary' | 'ghost' | 'danger', icon?, onClick }]
 * })
 * returns { id, dismiss, update({ title, message }) }.
 *
 * At most MAX_VISIBLE toasts stay on screen; older ones are dismissed
 * synchronously. Timers pause while hovered. Toasts never throw: a missing
 * body or a disabled setting yields a no-op handle.
 */

const MAX_VISIBLE = 3;
const DEFAULT_DURATION = 4000;
const EVICT_EVENT = 'sst-toast-evict';
const POSITION_CLASSES = TOAST_POSITIONS.map((position) => `sst-toasts--${position}`);
const TOAST_TYPES = ['info', 'success', 'warning', 'error'];

const FALLBACK_SETTINGS = Object.freeze({
  enabled: true,
  position: 'bottom-right',
  duration: DEFAULT_DURATION,
});

const ACTION_TONE_CLASSES = {
  primary: 'sst-toast__action sst-toast__action--primary',
  ghost: 'sst-toast__action sst-toast__action--ghost',
  danger: 'sst-toast__action sst-toast__action--danger',
};

let toastSeq = 0;
/** key -> live toast record, for dedup and eviction bookkeeping. */
const visible = new Map();

/**
 * Read the toast settings, never throwing and always returning a complete
 * record.
 *
 * @returns {{ enabled: boolean, position: string, duration: number }}
 */
function readToastSettings() {
  try {
    const settings = getToastsSettings();
    if (!settings || typeof settings !== 'object') return { ...FALLBACK_SETTINGS };
    const position = TOAST_POSITIONS.includes(settings.position)
      ? settings.position
      : FALLBACK_SETTINGS.position;
    const duration = Number.isFinite(settings.duration) && settings.duration >= 0
      ? Math.min(TOAST_MAX_DURATION_MS, Math.round(settings.duration))
      : FALLBACK_SETTINGS.duration;
    return {
      enabled: settings.enabled !== false,
      position,
      duration,
    };
  } catch {
    return { ...FALLBACK_SETTINGS };
  }
}

function noopHandle() {
  return {
    id: `sst-toast-off-${++toastSeq}`,
    dismiss() {},
    update() {},
  };
}

/**
 * Find or create the toast container and sync its position class with the
 * current setting. The position class is always present.
 *
 * @param {{ position: string }} settings
 * @returns {HTMLElement}
 */
function ensureContainer(settings) {
  let container = document.querySelector('.sst-toasts');
  if (!container) {
    container = el('div', 'sst-toasts');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  for (const className of POSITION_CLASSES) container.classList.remove(className);
  container.classList.add(`sst-toasts--${settings.position}`);
  // Follow the `theme` setting; `auto` uses the operating system, not the site.
  const themeClass = currentThemeClass();
  container.classList.toggle('sst-theme-dark', themeClass === 'sst-theme-dark');
  container.classList.toggle('sst-theme-light', themeClass === 'sst-theme-light');
  return container;
}

/**
 * Dismiss enough of the oldest toasts to leave room for one more. The evict
 * event is handled synchronously by each toast, so the DOM is correct before
 * the new node is appended.
 *
 * @param {HTMLElement} container
 */
function evictOverflow(container) {
  const nodes = toArray(container.querySelectorAll('.sst-toast'));
  const overflow = nodes.length + 1 - MAX_VISIBLE;
  if (overflow <= 0) return;
  const event = new CustomEvent(EVICT_EVENT);
  for (let index = 0; index < overflow; index += 1) nodes[index].dispatchEvent(event);
}

/**
 * Resolve the icon for a toast: a built-in key, the `'telegram'` brand mark,
 * an already-built node, or the type fallback. Never parses a string as HTML,
 * so a page running Trusted Types cannot break (or be injected into through)
 * a toast.
 *
 * @param {unknown} icon
 * @param {string} type
 * @returns {Element|null}
 */
function resolveIcon(icon, type) {
  const fallback = TYPE_ICONS[type] ? type : 'info';
  return createIcon(icon, fallback);
}

function normalizeType(type) {
  return TOAST_TYPES.includes(type) ? type : 'info';
}

/** Localised accessible name for the close button, with an English fallback. */
function closeLabel() {
  try {
    return t('common.close') || 'Close';
  } catch {
    return 'Close';
  }
}

function resolveDuration(value, fallback) {
  const raw = value ?? fallback ?? DEFAULT_DURATION;
  const number = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(number) || number < 0) return DEFAULT_DURATION;
  return Math.min(TOAST_MAX_DURATION_MS, Math.round(number));
}

/**
 * Replace the action row's buttons with the supplied actions. Invalid entries
 * are skipped exactly as a fresh render does, and the row is attached to the
 * body only while it holds at least one button.
 *
 * @param {HTMLElement} actionRow
 * @param {HTMLElement} body
 * @param {Array<object>} actions
 * @param {Function|undefined} onAction
 */
function renderActions(actionRow, body, actions, onAction) {
  while (actionRow.firstChild) actionRow.removeChild(actionRow.firstChild);
  let hasActions = false;
  for (const action of actions) {
    if (!action || !action.label || typeof action.onClick !== 'function') continue;
    hasActions = true;
    const button = el('button', ACTION_TONE_CLASSES[action.tone] ?? ACTION_TONE_CLASSES.primary);
    button.type = 'button';
    if (action.icon) {
      const icon = createIcon(action.icon);
      if (icon) {
        const iconHolder = el('span', 'sst-toast__action-icon');
        iconHolder.setAttribute('aria-hidden', 'true');
        iconHolder.appendChild(icon);
        button.appendChild(iconHolder);
      }
    }
    button.appendChild(document.createTextNode(action.label));
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      try {
        action.onClick();
      } finally {
        if (onAction) onAction();
      }
    });
    actionRow.appendChild(button);
  }
  if (hasActions) {
    if (actionRow.parentNode !== body) body.appendChild(actionRow);
  } else if (actionRow.parentNode === body) {
    actionRow.remove();
  }
}

/**
 * Build the toast element tree.
 *
 * @param {object} options
 * @param {string} options.type
 * @param {string} options.icon
 * @param {string} options.title
 * @param {string} options.message
 * @param {number} options.duration
 * @param {Function|undefined} options.onClick
 * @param {Array<object>} options.actions
 * @param {Function|undefined} options.onAction
 * @returns {{ node: HTMLElement, titleNode: HTMLElement, messageNode: HTMLElement, body: HTMLElement, actionRow: HTMLElement, bar: HTMLElement|null }}
 */
function buildToast(options) {
  const {
    type,
    icon,
    title,
    message,
    duration,
    onClick,
    actions,
    onAction,
  } = options;

  const node = el('div', `sst-toast sst-toast--${type}`);
  node.setAttribute('role', 'status');
  if (onClick) {
    node.classList.add('sst-toast--clickable');
    node.addEventListener('click', (event) => {
      const target = event.target;
      if (target && typeof target.closest === 'function' && target.closest('button')) return;
      onClick();
    });
  }

  const iconHolder = el('span', `sst-toast__icon sst-toast__icon--${type}`);
  iconHolder.setAttribute('aria-hidden', 'true');
  if (icon) iconHolder.appendChild(icon);
  node.appendChild(iconHolder);

  const body = el('div', 'sst-toast__body');
  const titleNode = el('div', 'sst-toast__title', title);
  body.appendChild(titleNode);
  const messageNode = el('div', 'sst-toast__message', message);
  if (!message) messageNode.hidden = true;
  body.appendChild(messageNode);

  const actionRow = el('div', 'sst-toast__actions');
  renderActions(actionRow, body, actions, onAction);
  node.appendChild(body);

  const closeButton = el('button', 'sst-toast__close');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', closeLabel());
  const closeIcon = createIcon('close');
  if (closeIcon) {
    closeButton.appendChild(closeIcon);
  } else {
    closeButton.textContent = '×';
  }
  node.appendChild(closeButton);

  let bar = null;
  if (duration > 0) {
    const progress = el('div', 'sst-toast__progress');
    bar = el('span', '');
    bar.style.animationDuration = `${duration}ms`;
    progress.appendChild(bar);
    node.appendChild(progress);
  }

  return {
    node, titleNode, messageNode, body, actionRow, bar,
  };
}

export function showToast(options = {}) {
  const settings = readToastSettings();
  if (settings.enabled === false) return noopHandle();
  if (typeof document === 'undefined' || !document.body) return noopHandle();

  const container = ensureContainer(settings);
  const key = typeof options.key === 'string' && options.key ? options.key : null;

  if (key) {
    const existing = visible.get(key);
    if (existing && (!existing.node.isConnected || existing.node.ownerDocument !== document)) {
      visible.delete(key);
    } else if (existing) {
      existing.update({ title: options.title, message: options.message });
      existing.setActions(options.actions);
      existing.touch();
      return existing.handle;
    }
  }

  evictOverflow(container);

  const type = normalizeType(options.type);
  const duration = resolveDuration(options.duration, settings.duration);
  const icon = resolveIcon(options.icon, type);
  const id = `sst-toast-${++toastSeq}`;

  const {
    node,
    titleNode,
    messageNode,
    body,
    actionRow,
    bar,
  } = buildToast({
    type,
    icon,
    title: options.title ?? '',
    message: options.message ?? '',
    duration,
    onClick: typeof options.onClick === 'function' ? options.onClick : undefined,
    actions: Array.isArray(options.actions) ? options.actions : [],
    onAction: dismiss,
  });
  node.dataset.sstToast = id;

  let timer = null;
  let remaining = duration;
  let startedAt = 0;
  let dismissed = false;

  const handle = {
    id,
    dismiss() {
      dismiss();
    },
    update(patch = {}) {
      if (patch.title !== undefined) titleNode.textContent = patch.title;
      if (patch.message !== undefined) {
        messageNode.textContent = patch.message;
        messageNode.hidden = !patch.message;
      }
    },
  };

  function restartProgress() {
    if (!bar) return;
    bar.style.animation = 'none';
    // Force a reflow so the animation restarts from zero.
    void bar.offsetWidth;
    bar.style.animation = '';
    bar.style.animationDuration = `${duration}ms`;
  }

  function arm() {
    if (duration <= 0 || dismissed) return;
    startedAt = Date.now();
    timer = setTimeout(() => dismiss(), remaining);
  }

  function touch() {
    if (duration <= 0 || dismissed) return;
    clearTimeout(timer);
    remaining = duration;
    restartProgress();
    arm();
  }

  function setActions(nextActions) {
    renderActions(actionRow, body, Array.isArray(nextActions) ? nextActions : [], dismiss);
  }

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(timer);
    timer = null;
    if (key) {
      const record = visible.get(key);
      if (record && record.handle === handle) visible.delete(key);
    }
    node.remove();
  }

  node.querySelector('.sst-toast__close').addEventListener('click', (event) => {
    event.stopPropagation();
    dismiss();
  });
  node.addEventListener(EVICT_EVENT, () => dismiss());

  if (duration > 0) {
    node.addEventListener('mouseenter', () => {
      if (dismissed) return;
      clearTimeout(timer);
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
      if (bar) bar.style.animationPlayState = 'paused';
    });
    node.addEventListener('mouseleave', () => {
      if (dismissed) return;
      if (bar) bar.style.animationPlayState = 'running';
      arm();
    });
  }

  container.appendChild(node);
  if (key) {
    visible.set(key, {
      node,
      handle,
      update: handle.update,
      setActions,
      touch,
      dismiss,
    });
  }
  arm();
  return handle;
}
