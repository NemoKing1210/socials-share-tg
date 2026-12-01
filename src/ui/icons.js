/**
 * Shared inline SVG icons.
 *
 * Action glyphs are 16×16 outlines drawn with `currentColor` and a 1.5px
 * stroke, matching the stroke style used across the script's UI. Every icon is
 * a self-contained SVG string so callers can set it through `innerHTML`
 * without touching the DOM structure themselves.
 *
 * `TELEGRAM_ICON` is the official brand mark: the white paper plane on the
 * `#229ED9` disc, used for Telegram-branded buttons and menu headers.
 */

function svg(markup) {
  return (
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" '
    + `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${markup}</svg>`
  );
}

/** Brand mark: blue disc with the white Telegram paper plane. */
export const TELEGRAM_ICON = (
  '<svg viewBox="0 0 240 240" width="24" height="24" aria-hidden="true" focusable="false">'
  + '<circle cx="120" cy="120" r="120" fill="#229ED9"/>'
  + '<path fill="#fff" d="M98 175c-3.888 0-3.227-1.468-4.568-5.17L82 132.207 170 80"/>'
  + '<path fill="#fff" d="M98 175c3 0 4.325-1.372 6-3l16-15.558-19.958-12.035"/>'
  + '<path fill="#fff" d="M100.04 144.41l48.36 35.729c5.519 3.045 9.501 1.468 10.876-5.123'
  + 'l19.685-92.763c2.015-8.08-3.08-11.746-8.36-9.349l-115.59 44.571c-7.89 3.165-7.843 7.567'
  + '-1.438 9.528l29.663 9.259 68.673-43.325c3.242-1.966 6.218-.91 3.776 1.258"/>'
  + '</svg>'
);

/** Glyphs for share-menu and settings actions. */
export const ACTION_ICONS = {
  copy: svg(
    '<rect x="5.75" y="5.75" width="7.5" height="7.5" rx="1.25"/>'
    + '<path d="M10.25 3.75v-.5a1.5 1.5 0 0 0-1.5-1.5h-5a1.5 1.5 0 0 0-1.5 1.5v5a1.5 1.5 0 0 0 1.5 1.5h.5"/>',
  ),
  open: svg(
    '<path d="M9 2.5h4.5V7"/>'
    + '<path d="M13.5 2.5 8 8"/>'
    + '<path d="M12 9.5v3a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 2 12.5v-7A1.5 1.5 0 0 1 3.5 4h3"/>',
  ),
  screenshot: svg(
    '<path d="M2.5 5.5v-2a1 1 0 0 1 1-1h2"/>'
    + '<path d="M10.5 2.5h2a1 1 0 0 1 1 1v2"/>'
    + '<path d="M13.5 10.5v2a1 1 0 0 1-1 1h-2"/>'
    + '<path d="M5.5 13.5h-2a1 1 0 0 1-1-1v-2"/>'
    + '<circle cx="8" cy="8" r="2.25"/>',
  ),
  image: svg(
    '<rect x="2.5" y="3.5" width="11" height="9" rx="1.5"/>'
    + '<circle cx="5.75" cy="6.5" r="1"/>'
    + '<path d="m3.5 11.5 3-3 2 2 1.5-1.5 2.5 2.5"/>',
  ),
  link: svg(
    '<path d="M6.5 9.5 9.5 6.5"/>'
    + '<path d="M7.25 4.25 8.4 3.1a2.55 2.55 0 0 1 3.6 3.6l-1.15 1.15"/>'
    + '<path d="M8.75 11.75 7.6 12.9a2.55 2.55 0 0 1-3.6-3.6l1.15-1.15"/>',
  ),
  text: svg(
    '<path d="M3 4h10"/>'
    + '<path d="M3 8h10"/>'
    + '<path d="M3 12h6"/>',
  ),
  settings: svg(
    '<circle cx="8" cy="8" r="2.25"/>'
    + '<path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1"/>',
  ),
  info: svg(
    '<circle cx="8" cy="8" r="5.75"/>'
    + '<path d="M8 7.25v3.5"/>'
    + '<path d="M8 5.25h.01"/>',
  ),
};

/** Type glyphs the toast falls back to when no `icon` is given. */
export const TYPE_ICONS = {
  info: ACTION_ICONS.info,
  success: svg(
    '<circle cx="8" cy="8" r="5.75"/>'
    + '<path d="m5.25 8.25 2 2 3.5-4.5"/>',
  ),
  warning: svg(
    '<path d="M8 2.5 14 13H2Z"/>'
    + '<path d="M8 6.5v3"/>'
    + '<path d="M8 11.5h.01"/>',
  ),
  error: svg(
    '<circle cx="8" cy="8" r="5.75"/>'
    + '<path d="m5.75 5.75 4.5 4.5m0-4.5-4.5 4.5"/>',
  ),
};
