/**
 * Clipboard helpers for the copy-first screenshot flow.
 *
 * Image writes need the async Clipboard API plus `ClipboardItem`; when it is
 * missing callers fall back to the preview modal instead. Text writes fall
 * back to the legacy `execCommand('copy')` path and restore focus afterwards.
 */

function getWindow() {
  return typeof window !== 'undefined' ? window : globalThis;
}

function getDocument() {
  const win = getWindow();
  if (win && win.document) return win.document;
  if (typeof document !== 'undefined') return document;
  return null;
}

function getNavigator() {
  const win = getWindow();
  if (win && win.navigator) return win.navigator;
  if (typeof navigator !== 'undefined') return navigator;
  return null;
}

function getClipboard() {
  const navigatorRef = getNavigator();
  const clipboard = navigatorRef && navigatorRef.clipboard;
  return clipboard || null;
}

function getClipboardItem() {
  const win = getWindow();
  return typeof win.ClipboardItem === 'function' ? win.ClipboardItem : null;
}

/** Whether the page is a secure context (required by the async Clipboard API). */
export function isSecure() {
  try {
    const win = getWindow();
    if (win && win.isSecureContext) return true;
    return !!win && !!win.location && win.location.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Whether image clipboard writes are usable in this environment. */
export function canWriteImages() {
  if (!isSecure()) return false;
  if (!getClipboardItem()) return false;
  const clipboard = getClipboard();
  return !!clipboard && typeof clipboard.write === 'function';
}

/**
 * Copy a PNG to the clipboard.
 *
 * @param {Blob | Promise<Blob>} blobOrPromise
 * @returns {Promise<void>}
 */
export async function writePng(blobOrPromise) {
  const ClipboardItemCtor = getClipboardItem();
  const clipboard = getClipboard();
  if (!ClipboardItemCtor || !clipboard || typeof clipboard.write !== 'function') {
    throw new Error('clipboard-images-unsupported');
  }
  const item = new ClipboardItemCtor({ 'image/png': blobOrPromise });
  await clipboard.write([item]);
}

/**
 * Copy plain text to the clipboard, falling back to a hidden textarea.
 *
 * @param {string} text
 * @returns {Promise<void>}
 */
export async function writeText(text) {
  const clipboard = getClipboard();
  if (clipboard && typeof clipboard.writeText === 'function') {
    await clipboard.writeText(text);
    return;
  }

  const documentRef = getDocument();
  if (!documentRef || typeof documentRef.execCommand !== 'function') {
    throw new Error('clipboard-text-unsupported');
  }

  const previous = documentRef.activeElement;
  const textarea = documentRef.createElement('textarea');
  textarea.value = String(text);
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  (documentRef.body || documentRef.documentElement).appendChild(textarea);

  try {
    if (typeof textarea.focus === 'function') textarea.focus();
    textarea.select();
    if (typeof textarea.setSelectionRange === 'function') {
      textarea.setSelectionRange(0, textarea.value.length);
    }
    let copied = false;
    try {
      copied = !!documentRef.execCommand('copy');
    } catch {
      copied = false;
    }
    if (!copied) throw new Error('clipboard-text-unsupported');
  } finally {
    textarea.remove();
    if (previous && typeof previous.focus === 'function') previous.focus();
  }
}
