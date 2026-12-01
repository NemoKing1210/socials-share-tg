/**
 * Save text to a file from the page.
 *
 * A Blob URL plus a temporary `<a download>` is the only download mechanism
 * that works in both userscript managers and plain pages without a
 * manager-specific API, so this module owns that small dance and nothing else.
 * Every failure is swallowed: downloads are a convenience, never a reason to
 * break a settings action.
 */

/**
 * Trigger a browser download for `text`.
 *
 * @param {unknown} text content written as UTF-8
 * @param {string} [filename]
 * @returns {boolean} whether a download was triggered
 */
export function downloadText(text, filename = 'download.txt') {
  try {
    const documentRef = globalThis.document;
    const BlobCtor = globalThis.Blob || globalThis.window?.Blob;
    const URLRef = globalThis.URL || globalThis.window?.URL;
    if (!documentRef || !documentRef.body) return false;
    if (typeof BlobCtor !== 'function') return false;
    if (!URLRef || typeof URLRef.createObjectURL !== 'function') return false;

    const blob = new BlobCtor([String(text ?? '')], { type: 'application/json' });
    const url = URLRef.createObjectURL(blob);
    const link = documentRef.createElement('a');
    link.href = url;
    link.download = String(filename ?? '');
    link.rel = 'noopener';
    link.style.display = 'none';
    documentRef.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
    }
    if (typeof URLRef.revokeObjectURL === 'function') URLRef.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
