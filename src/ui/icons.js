/**
 * Shared inline SVG icons.
 *
 * Action glyphs are 16×16 outlines drawn with `currentColor` and a 1.5px
 * stroke, matching the stroke style used across the script's UI.
 *
 * Icons are built as real SVG nodes with `createElementNS` rather than as HTML
 * strings, and callers insert them with `appendChild`. That is deliberate: a
 * page that ships `require-trusted-types-for 'script'` (YouTube and the other
 * Google properties do) makes every HTML sink — `innerHTML`, `outerHTML`,
 * `insertAdjacentHTML`, `Range#createContextualFragment`, a `<template>`'s
 * `innerHTML`, `DOMParser#parseFromString` — throw on a plain string. Building
 * nodes by hand is the only form that works everywhere, and it also cannot
 * inject markup.
 *
 * `telegramIcon()` is the official brand mark: the white paper plane on the
 * `#229ED9` disc.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** An element in the SVG namespace, with attributes applied. */
function svgEl(tag, attributes = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const name of Object.keys(attributes)) {
    node.setAttribute(name, attributes[name]);
  }
  return node;
}

/**
 * One 16×16 glyph from a compact shape list.
 *
 * Each entry is `[tag, attributes]`, so a glyph stays readable:
 * `['path', { d: '…' }]`. No markup string is involved, which is what keeps
 * it safe on a Trusted Types page.
 *
 * @param {Array<[string, Record<string, string>]>} shapes
 * @returns {SVGSVGElement}
 */
function glyph(shapes) {
  const node = svgEl('svg', {
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.5',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  });
  for (const entry of shapes) {
    node.appendChild(svgEl(entry[0], entry[1] || {}));
  }
  return node;
}

/** Brand mark: blue disc with the white Telegram paper plane. */
export function telegramIcon() {
  const node = svgEl('svg', {
    viewBox: '0 0 240 240',
    width: '24',
    height: '24',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  node.appendChild(svgEl('circle', { cx: '120', cy: '120', r: '120', fill: '#229ED9' }));
  node.appendChild(svgEl('path', {
    fill: '#fff',
    d: 'M98 175c-3.888 0-3.227-1.468-4.568-5.17L82 132.207 170 80',
  }));
  node.appendChild(svgEl('path', {
    fill: '#fff',
    d: 'M98 175c3 0 4.325-1.372 6-3l16-15.558-19.958-12.035',
  }));
  node.appendChild(svgEl('path', {
    fill: '#fff',
    d: 'M100.04 144.41l48.36 35.729c5.519 3.045 9.501 1.468 10.876-5.123'
      + 'l19.685-92.763c2.015-8.08-3.08-11.746-8.36-9.349l-115.59 44.571c-7.89 3.165-7.843 7.567'
      + '-1.438 9.528l29.663 9.259 68.673-43.325c3.242-1.966 6.218-.91 3.776 1.258',
  }));
  return node;
}

/**
 * Glyph builders for share-menu and settings actions.
 *
 * Each value is a function returning a fresh node, because a DOM node can only
 * live in one place: sharing a built node would move it between menus and
 * panels as they re-render.
 *
 * @type {Record<string, () => SVGSVGElement>}
 */
export const ACTION_ICONS = {
  copy: () => glyph([
    ['rect', { x: '5.75', y: '5.75', width: '7.5', height: '7.5', rx: '1.25' }],
    ['path', { d: 'M10.25 3.75v-.5a1.5 1.5 0 0 0-1.5-1.5h-5a1.5 1.5 0 0 0-1.5 1.5v5a1.5 1.5 0 0 0 1.5 1.5h.5' }],
  ]),
  open: () => glyph([
    ['path', { d: 'M9 2.5h4.5V7' }],
    ['path', { d: 'M13.5 2.5 8 8' }],
    ['path', { d: 'M12 9.5v3a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 2 12.5v-7A1.5 1.5 0 0 1 3.5 4h3' }],
  ]),
  // Paper plane, the compact "send" affordance for toast actions.
  send: () => glyph([
    ['path', { d: 'M14 2 7.25 13.75 5.5 8.5 2.25 7Z' }],
    ['path', { d: 'M14 2 5.5 8.5' }],
  ]),
  screenshot: () => glyph([
    ['path', { d: 'M2.5 5.5v-2a1 1 0 0 1 1-1h2' }],
    ['path', { d: 'M10.5 2.5h2a1 1 0 0 1 1 1v2' }],
    ['path', { d: 'M13.5 10.5v2a1 1 0 0 1-1 1h-2' }],
    ['path', { d: 'M5.5 13.5h-2a1 1 0 0 1-1-1v-2' }],
    ['circle', { cx: '8', cy: '8', r: '2.25' }],
  ]),
  image: () => glyph([
    ['rect', { x: '2.5', y: '3.5', width: '11', height: '9', rx: '1.5' }],
    ['circle', { cx: '5.75', cy: '6.5', r: '1' }],
    ['path', { d: 'm3.5 11.5 3-3 2 2 1.5-1.5 2.5 2.5' }],
  ]),
  link: () => glyph([
    ['path', { d: 'M6.5 9.5 9.5 6.5' }],
    ['path', { d: 'M7.25 4.25 8.4 3.1a2.55 2.55 0 0 1 3.6 3.6l-1.15 1.15' }],    ['path', { d: 'M8.75 11.75 7.6 12.9a2.55 2.55 0 0 1-3.6-3.6l1.15-1.15' }],
  ]),
  // Open eye, the conventional "preview" affordance.
  eye: () => glyph([
    ['path', { d: 'M1.75 8S4.15 4 8 4s6.25 4 6.25 4-2.4 4-6.25 4S1.75 8 1.75 8Z' }],
    ['circle', { cx: '8', cy: '8', r: '2' }],
  ]),
  text: () => glyph([
    ['path', { d: 'M3 4h10' }],
    ['path', { d: 'M3 8h10' }],
    ['path', { d: 'M3 12h6' }],
  ]),
  // Settings is a cog: a closed toothed ring around a hub. The previous glyph
  // was a circle with eight radial rays, which reads as a brightness/sun icon.
  settings: () => glyph([
    ['path', {
      d: 'M6.56 3.32 L6.51 1.78 L9.49 1.78 L9.44 3.32 L10.29 3.67 L11.34 2.54'
        + ' L13.46 4.66 L12.33 5.71 L12.68 6.56 L14.22 6.51 L14.22 9.49 L12.68 9.44'
        + ' L12.33 10.29 L13.46 11.34 L11.34 13.46 L10.29 12.33 L9.44 12.68'
        + ' L9.49 14.22 L6.51 14.22 L6.56 12.68 L5.71 12.33 L4.66 13.46'
        + ' L2.54 11.34 L3.67 10.29 L3.32 9.44 L1.78 9.49 L1.78 6.51 L3.32 6.56'
        + ' L3.67 5.71 L2.54 4.66 L4.66 2.54 L5.71 3.67 Z',
    }],
    ['circle', { cx: '8', cy: '8', r: '2' }],
  ]),
  info: () => glyph([
    ['circle', { cx: '8', cy: '8', r: '5.75' }],
    ['path', { d: 'M8 7.25v3.5' }],
    ['path', { d: 'M8 5.25h.01' }],
  ]),
  close: () => glyph([
    ['path', { d: 'm4 4 8 8' }],
    ['path', { d: 'm12 4-8 8' }],
  ]),
  // Magnifier, the conventional "search" affordance.
  search: () => glyph([
    ['circle', { cx: '7', cy: '7', r: '4.25' }],
    ['path', { d: 'm10.25 10.25 3.25 3.25' }],
  ]),
  globe: () => glyph([
    ['circle', { cx: '8', cy: '8', r: '5.75' }],
    ['path', { d: 'M2.25 8h11.5' }],
    ['path', { d: 'M8 2.25c1.6 1.55 2.5 3.55 2.5 5.75S9.6 12.45 8 13.75C6.4 12.45 5.5 10.45 5.5 8S6.4 3.8 8 2.25Z' }],
  ]),
  // Six dots, the conventional "drag to reorder" affordance.
  grip: () => {
    const node = svgEl('svg', {
      viewBox: '0 0 16 16',
      fill: 'currentColor',
      'aria-hidden': 'true',
    });
    for (const cy of ['4', '8', '12']) {
      for (const cx of ['5.5', '10.5']) {
        node.appendChild(svgEl('circle', { cx, cy, r: '1.1' }));
      }
    }
    return node;
  },
  // Points down; the settings row rotates it while its details are open.
  chevron: () => glyph([
    ['path', { d: 'm4.5 6.5 3.5 3.5 3.5-3.5' }],
  ]),
};

/** Type glyphs the toast falls back to when no `icon` is given. */
export const TYPE_ICONS = {
  info: ACTION_ICONS.info,
  success: () => glyph([
    ['circle', { cx: '8', cy: '8', r: '5.75' }],
    ['path', { d: 'm5.25 8.25 2 2 3.5-4.5' }],
  ]),
  warning: () => glyph([
    ['path', { d: 'M8 2.5 14 13H2Z' }],
    ['path', { d: 'M8 6.5v3' }],
    ['path', { d: 'M8 11.5h.01' }],
  ]),
  error: () => glyph([
    ['circle', { cx: '8', cy: '8', r: '5.75' }],
    ['path', { d: 'm5.75 5.75 4.5 4.5m0-4.5-4.5 4.5' }],
  ]),
};

/**
 * Turn an icon reference into a fresh node, or `null` when it is not
 * recognised. A caller may pass:
 *
 * - a builder from `ACTION_ICONS` / `TYPE_ICONS` (a function),
 * - the string `'telegram'`,
 * - the name of a built-in glyph,
 * - an SVG element or any other node the caller already built.
 *
 * Strings are never parsed as HTML, so untrusted text can never become markup.
 *
 * @param {unknown} icon
 * @param {string} [fallback] a glyph name used when `icon` is unusable
 * @returns {Element|null}
 */
export function createIcon(icon, fallback) {
  try {
    if (icon && typeof icon === 'object' && typeof icon.nodeType === 'number') {
      return icon;
    }
    if (typeof icon === 'function') {
      const built = icon();
      return built && built.nodeType === 1 ? built : null;
    }
    if (typeof icon === 'string') {
      const value = icon.trim();
      if (value === 'telegram') return telegramIcon();
      if (Object.prototype.hasOwnProperty.call(ACTION_ICONS, value)) return ACTION_ICONS[value]();
      if (Object.prototype.hasOwnProperty.call(TYPE_ICONS, value)) return TYPE_ICONS[value]();
    }
    if (typeof fallback === 'string') {
      if (Object.prototype.hasOwnProperty.call(TYPE_ICONS, fallback)) return TYPE_ICONS[fallback]();
      if (Object.prototype.hasOwnProperty.call(ACTION_ICONS, fallback)) return ACTION_ICONS[fallback]();
    }
  } catch {
    /* an unbuildable icon is simply not shown */
  }
  return null;
}
