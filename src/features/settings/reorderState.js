/**
 * Drag state shared between the Publishing tab and the settings panel.
 *
 * The tab owns the pointer listeners; the panel consults the flag so Escape
 * during a drag cancels the drag instead of closing the dock and discarding
 * the draft. This tiny module exists because tabs import `panel.js`; a direct
 * import the other way would close a cycle.
 */

let dragging = false;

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
