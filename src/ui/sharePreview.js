/**
 * "What will be sent" preview dialog.
 *
 * The share menu offers an eye button on the sending actions; it calls
 * `openSharePreview` with the exact content of an action: the message text,
 * the link card and, for the screenshot and image actions, the picture that
 * will be written to the clipboard.
 *
 * The dialog is a Telegram-style chat mock: the outgoing bubble shows the
 * templated text, the link preview card shows the URL, and a pending image
 * promise renders a spinner until the capture finishes. A failed capture is
 * explained inside the dialog instead of throwing.
 *
 * When the caller passes `onSend`, the footer also carries a primary Send
 * button: clicking it dismisses the dialog and runs the same action the menu
 * row would, so a preview can be turned into a share without reopening the
 * menu. The button is left out when there is no action to run, and a throwing
 * action is swallowed after the dialog has already closed.
 *
 * Like the screenshot fallback modal, the dialog owns focus (Tab/Shift+Tab
 * wrap), Escape, an outside pointerdown and the close buttons all dismiss it,
 * every dismissal revokes the object URL and releases the page scroll lock,
 * and focus returns to whatever was focused before opening. Opening a second
 * preview closes the first cleanly. Nothing here throws: a missing `<body>`
 * turns the call into a no-op.
 */
import { t } from '../i18n/index.js';
import { el, toArray } from '../utils/dom.js';
import { pageThemeClass } from '../utils/theme.js';
import { lockPageScroll, unlockPageScroll } from '../utils/scrollLock.js';
import { ACTION_ICONS, telegramIcon } from './icons.js';

/** Elements inside the dialog that participate in the focus trap. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** The live preview, or `null` when none is open. */
let state = null;

/** @returns {Document|null} `document`, or null outside a browser-like env */
function getDocument() {
  try {
    return typeof document === 'undefined' || !document ? null : document;
  } catch {
    return null;
  }
}

/** @returns {typeof URL|null} the window's URL API, else the global one */
function getUrlApi() {
  try {
    if (typeof window !== 'undefined' && window && window.URL) return window.URL;
  } catch {
    /* fall through */
  }
  try {
    return typeof URL !== 'undefined' ? URL : null;
  } catch {
    return null;
  }
}

/** Create an object URL, or `null` when the API is missing or refuses. */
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

/** Revoke an object URL once, swallowing host errors. */
function revokeObjectUrl(url) {
  const api = getUrlApi();
  if (!api || typeof api.revokeObjectURL !== 'function') return;
  try {
    api.revokeObjectURL(url);
  } catch {
    /* nothing else to do */
  }
}

/** Focus a node without letting a detached/hostile node throw. */
function focusSafely(node) {
  if (!node || typeof node.focus !== 'function') return;
  try {
    node.focus();
  } catch {
    /* focus is best-effort */
  }
}

/** The currently focusable elements inside the dialog, in DOM order. */
function focusableElements(dialog) {
  if (!dialog || typeof dialog.querySelectorAll !== 'function') return [];
  return toArray(dialog.querySelectorAll(FOCUSABLE_SELECTOR))
    .filter((node) => !node.disabled);
}

/** The link's display host, falling back to the raw URL. */
function linkHost(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname || url;
  } catch {
    return url;
  }
}

/**
 * Build the Telegram-style link card: the site name, the post title and the
 * URL under it. All text is assigned through `textContent`.
 *
 * @param {{ url?: string, site?: string, title?: string }} link
 * @returns {HTMLElement}
 */
function buildLinkCard(link) {
  const url = typeof link.url === 'string' ? link.url : '';
  const card = el('div', 'sst-shareview__card');

  const body = el('div', 'sst-shareview__card-body');
  const site = typeof link.site === 'string' && link.site !== ''
    ? link.site
    : linkHost(url);
  body.appendChild(el('span', 'sst-shareview__card-site', site));

  const title = typeof link.title === 'string' && link.title !== ''
    ? link.title
    : linkHost(url);
  body.appendChild(el('span', 'sst-shareview__card-title', title));

  if (url) body.appendChild(el('span', 'sst-shareview__card-url', url));
  card.appendChild(body);
  return card;
}

/**
 * Render the pending image once its promise settles. A missing object-URL API
 * or a rejected capture becomes an explanation inside the dialog.
 *
 * @param {object} session
 * @param {Promise<Blob>} promise
 * @param {string} alt
 */
function renderImage(session, promise, alt) {
  Promise.resolve()
    .then(() => promise)
    .then((blob) => {
      if (session.closed) return;
      const url = createObjectUrl(blob);
      if (!url) throw new Error('no-object-url');
      session.objectUrl = url;
      const image = el('img', 'sst-shareview__image');
      image.setAttribute('alt', alt);
      image.setAttribute('src', url);
      if (session.loading && session.loading.parentNode) session.loading.remove();
      session.media.appendChild(image);
    })
    .catch(() => {
      if (session.closed) return;
      if (session.loading && session.loading.parentNode) session.loading.remove();
      const error = el('div', 'sst-shareview__error');
      const mark = el('span', 'sst-shareview__error-mark');
      mark.setAttribute('aria-hidden', 'true');
      mark.appendChild(ACTION_ICONS.info());
      error.appendChild(mark);
      error.appendChild(el('span', 'sst-shareview__error-title', t('preview.error')));
      error.appendChild(el('span', 'sst-shareview__error-hint', t('toast.captureFailedHint')));
      session.media.appendChild(error);
    });
}

/** Build the dialog, returning the session and its parts. */
function buildDialog(options) {
  const documentRef = getDocument();
  const title = typeof options.title === 'string' && options.title !== ''
    ? options.title
    : t('preview.title');
  const text = typeof options.text === 'string' ? options.text : '';
  const link = options.link && typeof options.link === 'object' ? options.link : null;
  const image = options.image && typeof options.image.then === 'function' ? options.image : null;
  const alt = typeof options.alt === 'string' && options.alt !== '' ? options.alt : title;
  const onSend = typeof options.onSend === 'function' ? options.onSend : null;

  const root = el('div', 'sst-shareview');
  const dialog = el('div', 'sst-shareview__dialog');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', title);
  dialog.setAttribute('tabindex', '-1');

  const closeButton = el('button', 'sst-shareview__close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', t('common.close'));

  const head = el('div', 'sst-shareview__head');
  const mark = el('span', 'sst-shareview__mark');
  mark.setAttribute('aria-hidden', 'true');
  mark.appendChild(ACTION_ICONS.eye());  head.appendChild(mark);
  head.appendChild(el('span', 'sst-shareview__heading', title));
  head.appendChild(closeButton);

  const body = el('div', 'sst-shareview__body');

  // The chat mock only exists when there is a message to show. The image
  // actions show the picture alone, so a bubble stream would be misleading.
  if (text !== '' || link) {
    const chat = el('div', 'sst-chat');
    const chatHead = el('div', 'sst-chat__head');
    const chatMark = el('span', 'sst-chat__mark');
    chatMark.setAttribute('aria-hidden', 'true');
    try {
      const icon = telegramIcon();
      icon.setAttribute('width', '18');
      icon.setAttribute('height', '18');
      chatMark.appendChild(icon);
    } catch {
      /* the header text alone still explains the card */
    }
    chatHead.appendChild(chatMark);
    chatHead.appendChild(el('span', 'sst-chat__name', t('share.previewChat')));
    chat.appendChild(chatHead);

    const stream = el('div', 'sst-chat__stream');
    if (text !== '') {
      const bubble = el('div', 'sst-chat__bubble sst-chat__bubble--out', text);
      stream.appendChild(bubble);
    }
    if (link && (link.url || link.title || link.site)) {
      stream.appendChild(buildLinkCard(link));
    }
    chat.appendChild(stream);
    body.appendChild(chat);
  } else if (!image && !link) {
    body.appendChild(el('p', 'sst-shareview__empty', t('preview.empty')));
  }

  let media = null;
  let loading = null;
  if (image) {
    media = el('div', 'sst-shareview__media');
    loading = el('div', 'sst-shareview__loading');
    const spinner = el('span', 'sst-shareview__spinner');
    spinner.setAttribute('aria-hidden', 'true');
    loading.appendChild(spinner);
    loading.appendChild(el('span', 'sst-shareview__loading-text', t('preview.loading')));
    media.appendChild(loading);
    body.appendChild(media);
  }

  const foot = el('div', 'sst-shareview__foot');
  foot.appendChild(el('span', 'sst-shareview__note', t('preview.note')));
  const footActions = el('div', 'sst-shareview__actions');
  const doneButton = el(
    'button',
    onSend ? 'sst-shareview__done sst-shareview__done--quiet' : 'sst-shareview__done',
    t('common.close'),
  );
  doneButton.type = 'button';
  footActions.appendChild(doneButton);

  let sendButton = null;
  if (onSend) {
    sendButton = el('button', 'sst-shareview__send', t('preview.send'));
    sendButton.type = 'button';
    footActions.appendChild(sendButton);
  }
  foot.appendChild(footActions);

  dialog.appendChild(head);
  dialog.appendChild(body);
  dialog.appendChild(foot);
  root.appendChild(dialog);

  return { root, dialog, closeButton, doneButton, sendButton, image, media, loading, alt };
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
    closeSharePreview();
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
 * Close the open preview. Idempotent: a second call does nothing.
 */
export function closeSharePreview() {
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

/** @returns {boolean} whether a share preview is currently open */
export function isSharePreviewOpen() {
  return state !== null;
}

/**
 * Open the "what will be sent" preview dialog.
 *
 * @param {object} [options]
 * @param {string} [options.title] dialog heading and accessible name
 * @param {string} [options.text] outgoing message text, already templated
 * @param {{ url?: string, site?: string, title?: string }|null} [options.link]
 *   the Telegram link-preview card
 * @param {Promise<Blob>|null} [options.image] resolves to the picture that
 *   will be sent (screenshot or first post image)
 * @param {string} [options.alt] image alternative text
 * @param {'light'|'dark'|null} [options.theme] host site theme
 * @param {Function} [options.onSend] runs the action the preview describes;
 *   adds the footer's Send button. Called once, after the dialog closes.
 * @returns {void}
 */
export function openSharePreview(options = {}) {
  const documentRef = getDocument();
  if (!documentRef || !documentRef.body) return;

  closeSharePreview();

  const opts = options && typeof options === 'object' ? options : {};
  const previouslyFocused = documentRef.activeElement || null;
  const parts = buildDialog(opts);

  const theme = opts.theme;
  if (theme === 'dark') parts.root.classList.add('sst-theme-dark');
  else if (theme === 'light') parts.root.classList.add('sst-theme-light');
  else parts.root.classList.add(pageThemeClass());

  const session = {
    root: parts.root,
    dialog: parts.dialog,
    media: parts.media,
    loading: parts.loading,
    objectUrl: null,
    previouslyFocused,
    locked: false,
    closed: false,
    onKeyDown: handleKeyDown,
  };
  state = session;

  parts.closeButton.addEventListener('click', () => closeSharePreview());
  parts.doneButton.addEventListener('click', () => closeSharePreview());
  if (parts.sendButton) {
    parts.sendButton.addEventListener('click', () => {
      if (session.closed) return;
      const onSend = opts.onSend;
      // Close first so the action owns the screen (and a new tab or a toast
      // is not hidden behind the overlay) and the object URL is released.
      closeSharePreview();
      try {
        const result = onSend();
        if (result && typeof result.catch === 'function') result.catch(() => {});
      } catch {
        /* the action layer reports its own failures */
      }
    });
  }
  parts.root.addEventListener('pointerdown', (event) => {
    if (event && event.target === parts.root) closeSharePreview();
  });

  documentRef.body.appendChild(parts.root);

  try {
    lockPageScroll();
    session.locked = true;
  } catch {
    session.locked = false;
  }

  documentRef.addEventListener('keydown', handleKeyDown, true);

  if (parts.image) renderImage(session, parts.image, parts.alt);

  const focusables = focusableElements(parts.dialog);
  focusSafely(focusables[0] || parts.dialog);
}
