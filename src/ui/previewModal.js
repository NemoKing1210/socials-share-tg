/**
 * Screenshot preview fallback modal.
 *
 * Shown when writing the captured image straight to the clipboard fails
 * (Task 16 calls it): the picture stays visible, the user can retry the copy
 * or download the file instead.
 *
 * `openPreviewModal({ blob, filename, onCopy })` builds a single modal rooted
 * at `.sst-preview` under `<body>`. The dialog owns focus (Tab/Shift+Tab
 * wrap), Escape, an outside pointerdown and the close button all dismiss it,
 * and every dismissal revokes the object URL, releases the page scroll lock
 * and restores focus to whichever element was focused before opening.
 *
 * Opening a second modal closes the first one cleanly. Nothing here throws:
 * a missing `<body>` turns `openPreviewModal` into a no-op, and a rejected
 * `onCopy` is reported as a toast while the modal stays open.
 */
import { t } from '../i18n/index.js';
import { el, toArray } from '../utils/dom.js';
import { currentThemeClass } from '../core/theme.js';
import { lockPageScroll, unlockPageScroll } from '../utils/scrollLock.js';
import { ACTION_ICONS } from './icons.js';
import { showToast } from './toast.js';

/** Elements inside the dialog that participate in the focus trap. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** Default download name when the caller does not supply one. */
const DEFAULT_FILENAME = 'screenshot.png';

/** The live modal, or `null` when none is open. */
let state = null;

/**
 * `document`, or `null` outside a browser-like environment.
 *
 * @returns {Document|null}
 */
function getDocument() {
  try {
    return typeof document === 'undefined' || !document ? null : document;
  } catch {
    return null;
  }
}

/**
 * The `URL` implementation to use, preferring the jsdom/browser window's own
 * `URL` so tests can stub it without touching Node's global.
 *
 * @returns {typeof URL|null}
 */
function getUrlApi() {
  try {
    if (typeof window !== 'undefined' && window && window.URL) return window.URL;
  } catch {
    /* fall through to the global */
  }
  try {
    return typeof URL !== 'undefined' ? URL : null;
  } catch {
    return null;
  }
}

/**
 * Create an object URL for the blob, or `null` when that is unavailable.
 *
 * @param {Blob|undefined} blob
 * @returns {string|null}
 */
function createObjectUrl(blob) {
  if (!blob) return null;
  const api = getUrlApi();
  if (!api || typeof api.createObjectURL !== 'function') return null;
  try {
    const url = api.createObjectURL(blob);
    return typeof url === 'string' && url ? url : null;
  } catch {
    return null;
  }
}

/**
 * Revoke an object URL once, swallowing host errors.
 *
 * @param {string} url
 */
function revokeObjectUrl(url) {
  const api = getUrlApi();
  if (!api || typeof api.revokeObjectURL !== 'function') return;
  try {
    api.revokeObjectURL(url);
  } catch {
    /* host rejected the revoke; nothing else to do */
  }
}

/**
 * Focus a node without letting a detached/hostile node throw.
 *
 * @param {Element|null} node
 */
function focusSafely(node) {
  if (!node || typeof node.focus !== 'function') return;
  try {
    node.focus();
  } catch {
    /* focus is best-effort */
  }
}

/**
 * The currently focusable elements inside the dialog, in DOM order.
 *
 * @param {HTMLElement|null} dialog
 * @returns {HTMLElement[]}
 */
function focusableElements(dialog) {
  if (!dialog || typeof dialog.querySelectorAll !== 'function') return [];
  return toArray(dialog.querySelectorAll(FOCUSABLE_SELECTOR))
    .filter((node) => !node.disabled);
}

/**
 * Toggle the Copy button's pending state.
 *
 * @param {HTMLButtonElement} button
 * @param {boolean} pending
 */
function setCopyPending(button, pending) {
  button.disabled = pending;
  button.setAttribute('aria-disabled', pending ? 'true' : 'false');
}

/**
 * Run `onCopy`, then either celebrate and close or report the failure and
 * keep the dialog available for another attempt.
 *
 * @param {object} session
 * @param {HTMLButtonElement} button
 * @param {Function|null} onCopy
 * @returns {Promise<void>}
 */
async function runCopy(session, button, onCopy) {
  if (session.closed || session.copying) return;
  session.copying = true;
  setCopyPending(button, true);

  let succeeded = true;
  try {
    if (typeof onCopy === 'function') await onCopy();
  } catch {
    succeeded = false;
  }

  // The modal may have been dismissed while the copy was in flight.
  if (session.closed) return;
  session.copying = false;

  if (succeeded) {
    try {
      showToast({ type: 'success', title: t('toast.screenshotCopied') });
    } catch {
      /* a toast failure must not keep the fallback open forever */
    }
    closePreviewModal();
    return;
  }

  setCopyPending(button, false);
  try {
    showToast({ type: 'error', title: t('toast.captureFailed') });
  } catch {
    /* the modal already explains what happened */
  }
}

/**
 * The document-level keyboard handler: Escape dismisses, Tab wraps focus.
 *
 * @param {KeyboardEvent} event
 */
function handleKeyDown(event) {
  if (!state) return;
  const key = event && event.key;
  if (key === 'Escape' || key === 'Esc') {
    if (typeof event.preventDefault === 'function') event.preventDefault();
    closePreviewModal();
    return;
  }
  if (key !== 'Tab') return;

  const documentRef = getDocument();
  const dialog = state.dialog;
  const focusables = focusableElements(dialog);
  if (typeof event.preventDefault === 'function') event.preventDefault();

  if (!focusables.length) {
    focusSafely(dialog);
    return;
  }

  const active = documentRef ? documentRef.activeElement : null;
  const index = focusables.indexOf(active);
  let next;
  if (index === -1) {
    next = event.shiftKey ? focusables.length - 1 : 0;
  } else if (event.shiftKey) {
    next = (index - 1 + focusables.length) % focusables.length;
  } else {
    next = (index + 1) % focusables.length;
  }
  focusSafely(focusables[next]);
}

/**
 * Close the open preview modal. Idempotent: a second call does nothing.
 */
export function closePreviewModal() {
  const session = state;
  if (!session) return;
  state = null;
  session.closed = true;

  const documentRef = getDocument();
  if (documentRef && typeof documentRef.removeEventListener === 'function') {
    documentRef.removeEventListener('keydown', session.onKeyDown, true);
  }

  if (session.objectUrl) {
    const url = session.objectUrl;
    session.objectUrl = null;
    revokeObjectUrl(url);
  }

  if (session.locked) {
    session.locked = false;
    try {
      unlockPageScroll();
    } catch {
      /* unlocking is best-effort */
    }
  }

  try {
    if (session.root && session.root.parentNode) {
      session.root.parentNode.removeChild(session.root);
    }
  } catch {
    /* the host may have removed the tree already */
  }

  const previous = session.previouslyFocused;
  if (previous && typeof previous.focus === 'function') {
    try {
      if (previous.isConnected !== false) previous.focus();
    } catch {
      /* focus is best-effort */
    }
  }
}

/**
 * Whether a preview modal is currently open.
 *
 * @returns {boolean}
 */
export function isPreviewModalOpen() {
  return state !== null;
}

/**
 * Open the screenshot preview fallback modal.
 *
 * @param {object} [options]
 * @param {Blob} [options.blob] captured screenshot
 * @param {string} [options.filename] download name
 * @param {Function} [options.onCopy] retries the clipboard write; resolves on
 *   success, rejects on failure
 * @returns {void}
 */
export function openPreviewModal(options = {}) {
  const documentRef = getDocument();
  if (!documentRef || !documentRef.body) return;

  // Only one modal at a time: tear the previous one down cleanly first.
  closePreviewModal();

  const blob = options && options.blob;
  const filename = typeof options.filename === 'string' && options.filename
    ? options.filename
    : DEFAULT_FILENAME;
  const onCopy = options && typeof options.onCopy === 'function' ? options.onCopy : null;
  const previouslyFocused = documentRef.activeElement || null;
  const objectUrl = createObjectUrl(blob);

  const root = el('div', 'sst-preview');
  root.classList.add(currentThemeClass());

  const dialog = el('div', 'sst-preview__dialog');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', filename);
  dialog.setAttribute('tabindex', '-1');

  const closeButton = el('button', 'sst-preview__close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', t('common.close'));

  const image = el('img', 'sst-preview__image');
  image.setAttribute('alt', filename);
  if (objectUrl) image.setAttribute('src', objectUrl);

  const bar = el('div', 'sst-preview__bar');
  bar.appendChild(el('span', 'sst-preview__filename', filename));
  bar.appendChild(el('span', 'sst-preview__hint', t('toast.captureFailedHint')));

  const actions = el('div', 'sst-preview__actions');
  const copyButton = el('button', 'sst-preview__copy');
  copyButton.type = 'button';
  const copyIcon = el('span', 'sst-preview__icon');
  copyIcon.setAttribute('aria-hidden', 'true');
  copyIcon.appendChild(ACTION_ICONS.copy());
  copyButton.appendChild(copyIcon);
  copyButton.appendChild(documentRef.createTextNode(t('common.copy')));

  const link = documentRef.createElement('a');
  link.className = 'sst-preview__download';
  link.setAttribute('download', filename);
  if (objectUrl) link.setAttribute('href', objectUrl);
  link.textContent = t('common.download');

  actions.appendChild(copyButton);
  actions.appendChild(link);
  dialog.appendChild(closeButton);
  dialog.appendChild(image);
  dialog.appendChild(bar);
  dialog.appendChild(actions);
  root.appendChild(dialog);

  const session = {
    root,
    dialog,
    objectUrl,
    previouslyFocused,
    locked: false,
    closed: false,
    copying: false,
    onKeyDown: handleKeyDown,
  };
  state = session;

  closeButton.addEventListener('click', () => closePreviewModal());
  root.addEventListener('pointerdown', (event) => {
    if (event && event.target === root) closePreviewModal();
  });
  copyButton.addEventListener('click', () => {
    void runCopy(session, copyButton, onCopy);
  });

  documentRef.body.appendChild(root);

  try {
    lockPageScroll();
    session.locked = true;
  } catch {
    session.locked = false;
  }

  documentRef.addEventListener('keydown', handleKeyDown, true);

  const focusables = focusableElements(dialog);
  focusSafely(focusables[0] || dialog);
}
