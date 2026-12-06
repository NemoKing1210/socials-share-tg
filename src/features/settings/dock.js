/**
 * Geometry of the docked settings rail. The panel docks to the right edge and
 * pushes the page aside by exactly its own width, so the page is never
 * covered and page scroll stays live. Everything is kept free of the DOM so
 * the numbers can be unit-tested.
 *
 * Two widths exist on purpose:
 *
 * - the *chosen* width is what the user picked and what settings store;
 * - the *rendered* width is the chosen width capped so the page keeps a
 *   usable remainder of the window.
 *
 * A window resize therefore never rewrites the stored preference.
 */
import {
  PANEL_WIDTH_DEFAULT,
  PANEL_WIDTH_MAX,
  PANEL_WIDTH_MIN,
} from '../../core/constants.js';

/** A rail narrower than this is unusable; wider than `DOCK_MAX` wastes the page. */
export const DOCK_MIN = PANEL_WIDTH_MIN;
export const DOCK_MAX = PANEL_WIDTH_MAX;
/** Width used when no width has been remembered yet. */
export const DOCK_DEFAULT = PANEL_WIDTH_DEFAULT;
/** Below this window width the rail fills the window instead of docking. */
export const DOCK_FULL = 900;
/** Keyboard resize increments, in CSS pixels. */
export const DOCK_STEP = 24;
export const DOCK_STEP_LARGE = 96;
/** The rail never takes more than this share of the window. */
const DOCK_SHARE = 0.65;

/** Normalise a viewport reading to a positive number, or `null`. */
function viewportWidth(viewport) {
  const value = Number(viewport);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Fit a chosen width into the allowed range, ignoring the window. Settings
 * store this value: the viewport cap is a rendering concern.
 *
 * @param {unknown} width
 * @returns {number}
 */
export function clampChosenWidth(width) {
  const value = Number(width);
  const wanted = Number.isFinite(value) && width !== null && width !== ''
    ? value
    : DOCK_DEFAULT;
  return Math.round(Math.min(DOCK_MAX, Math.max(DOCK_MIN, wanted)));
}

/**
 * Fit a width into the window: never narrower than `DOCK_MIN`, never wider
 * than `DOCK_MAX`, and never more than 65% of the window so the page keeps a
 * usable remainder. A non-numeric value falls back to `DOCK_DEFAULT`.
 *
 * @param {unknown} width
 * @param {number} viewport
 * @returns {number}
 */
export function clampDockWidth(width, viewport) {
  const windowWidth = viewportWidth(viewport) ?? 1920;
  const max = Math.max(
    DOCK_MIN,
    Math.min(DOCK_MAX, Math.round(windowWidth * DOCK_SHARE)),
  );
  return Math.round(Math.min(max, clampChosenWidth(width)));
}

/** True when the window is too narrow to dock beside a page. */
export function isFullDock(viewport) {
  const windowWidth = viewportWidth(viewport);
  return windowWidth !== null && windowWidth < DOCK_FULL;
}

/**
 * How far the page is pushed left: exactly the rendered rail width, clamped
 * to the window. A full rail pushes nothing because the page is already
 * behind it.
 *
 * @param {number} width
 * @param {number} viewport
 * @returns {number}
 */
export function dockOffset(width, viewport) {
  if (isFullDock(viewport)) return 0;
  const clamped = clampDockWidth(width, viewport);
  const windowWidth = viewportWidth(viewport);
  return windowWidth === null ? clamped : Math.min(clamped, windowWidth);
}
