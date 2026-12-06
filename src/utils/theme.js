/**
 * Host page theme detection shared by injected UI.
 *
 * The settings dock, toasts, the confirm dialog, the preview modal and the
 * share menu all follow the site's own light/dark choice rather than the
 * operating system's: an overlay that stayed white on a dark page reads as a
 * different product. This module lives in `utils/` so both `ui/` and
 * `features/` can use it without crossing the layer rules.
 */

/**
 * Parse an `rgb()`/`rgba()` computed colour into its channels.
 *
 * @param {unknown} value
 * @returns {{ r: number, g: number, b: number, alpha: number }|null}
 */
function parseRgb(value) {
  if (typeof value !== 'string' || !/^rgba?\(/i.test(value.trim())) return null;
  const numbers = value.match(/-?\d*\.?\d+/g);
  if (!numbers || numbers.length < 3) return null;
  return {
    r: Number(numbers[0]),
    g: Number(numbers[1]),
    b: Number(numbers[2]),
    alpha: numbers.length > 3 ? Number(numbers[3]) : 1,
  };
}

/**
 * Resolve the page theme.
 *
 * A `meta[name="color-scheme"]` declaration wins; otherwise the body's
 * computed background luminance decides (below 128 is dark). Transparent
 * backgrounds and a missing DOM or `getComputedStyle` count as light.
 *
 * @returns {'light'|'dark'}
 */
export function pageTheme() {
  try {
    const doc = globalThis.document;
    if (!doc) return 'light';

    const meta = doc.querySelector?.('meta[name="color-scheme"]');
    const declared = meta?.getAttribute?.('content') ?? meta?.content;
    if (typeof declared === 'string') {
      const schemes = declared.toLowerCase();
      if (schemes.includes('dark')) return 'dark';
      if (schemes.includes('light')) return 'light';
    }

    const body = doc.body;
    if (!body) return 'light';

    const compute =
      typeof globalThis.getComputedStyle === 'function'
        ? globalThis.getComputedStyle
        : null;
    if (!compute) return 'light';

    const color = parseRgb(compute(body)?.backgroundColor);
    if (!color || color.alpha === 0) return 'light';

    const luminance = color.r * 0.299 + color.g * 0.587 + color.b * 0.114;
    return luminance < 128 ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/**
 * The `sst-theme-*` class for the current page, ready to add to an injected
 * root so the token block applies to its whole subtree.
 *
 * @returns {'sst-theme-light'|'sst-theme-dark'}
 */
export function pageThemeClass() {
  return pageTheme() === 'dark' ? 'sst-theme-dark' : 'sst-theme-light';
}
