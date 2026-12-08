/**
 * Drag state shared between the Publishing tab and the settings panel.
 *
 * The tab owns the pointer listeners; the panel consults the flag so Escape
 * during a drag cancels the drag instead of closing the dock and discarding
 * the draft. This tiny module exists because tabs import `panel.js`; a direct
 * import the other way would close a cycle.
 */

let dragging = false;
/** Test-only no-op until the tab installs its cancel handler. */
let cancel = null;

/** @returns {boolean} whether a menu-item drag is in progress. */
export function isReorderDragging() {
  return dragging;
}

/**
 * Record the drag state. Non-booleans are ignored.
 *
 * @param {unknown} value
 */
export function setReorderDragging(value) {
  if (typeof value === 'boolean') dragging = value;
}

/**
 * Register the function that cancels an in-flight drag. The tab owns the
 * pointer listeners and calls this at module scope; non-functions clear it.
 * Importing in this direction would close a module cycle.
 *
 * @param {Function|null} fn
 */
export function setCancelReorder(fn) {
  cancel = typeof fn === 'function' ? fn : null;
}

/**
 * Cancel an in-flight drag. Called by the panel on teardown, so closing the
 * dock mid-drag releases the pointer listeners and the shared flag instead of
 * leaving them attached to a card that no longer exists.
 */
export function cancelReorder() {
  if (!cancel) return;
  try {
    cancel();
  } catch {
    /* the tab must not throw out of a teardown */
  }
}
