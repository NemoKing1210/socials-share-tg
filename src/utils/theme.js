/**
 * Theme helpers shared by injected UI and site adapters.
 *
 * Two different questions live here:
 *
 * - `pageTheme()` answers "what theme is the host page using?". Adapters
 *   expose it through `getTheme`, so capture and site-aware code can match the
 *   page.
 * - `resolveTheme()` answers "which theme should our own UI use?". It honours
 *   the `theme` setting, whose `auto` value follows the operating system's
 *   `prefers-color-scheme`, never the site. The settings dock, menu, dialogs
 *   and toasts all use this path.
 *
 * This module lives in `utils/` so both `ui/` and `features/` can use it
 * without crossing the layer rules; the settings value itself is read by
 * `core/theme.js`.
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
 * The operating system's colour scheme.
 *
 * A browser or test environment without `matchMedia` (or with a throwing
 * implementation) counts as light, matching every other fallback here.
 *
 * @returns {'light'|'dark'}
 */
export function systemTheme() {
  try {
    const match = globalThis.matchMedia;
    if (typeof match !== 'function') return 'light';
    const query = match.call(globalThis, '(prefers-color-scheme: dark)');
    return query && query.matches === true ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/**
 * Resolve the `theme` setting to a concrete theme.
 *
 * `auto` asks the operating system; `light` and `dark` are honoured as-is and
 * unknown values also fall back to the system, so a corrupt record can never
 * leave our UI unthemed.
 *
 * @param {unknown} preference
 * @returns {'light'|'dark'}
 */
export function resolveTheme(preference) {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemTheme();
}

/**
 * The `sst-theme-*` class for a resolved theme.
 *
 * @param {'light'|'dark'} theme
 * @returns {'sst-theme-light'|'sst-theme-dark'}
 */
export function themeClass(theme) {
  return theme === 'dark' ? 'sst-theme-dark' : 'sst-theme-light';
}

/**
 * The `sst-theme-*` class for the current page, ready to add to an injected
 * root so the token block applies to its whole subtree. Site-aware callers
 * use this; our own UI uses `themeClass(resolveTheme(...))` instead.
 *
 * @returns {'sst-theme-light'|'sst-theme-dark'}
 */
export function pageThemeClass() {
  return themeClass(pageTheme());
}
