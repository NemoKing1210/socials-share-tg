/**
 * The theme our injected surfaces should use.
 *
 * The `theme` setting is the only input: `auto` follows the operating
 * system's `prefers-color-scheme`, while `light` and `dark` are explicit
 * choices. The host page's own theme is deliberately ignored, so an overlay
 * does not flip to dark merely because the site is dark.
 *
 * This lives in `core/` because it needs the settings store; the pure
 * resolution helpers stay in `utils/theme.js`, which every layer may import.
 */
import { getThemePreference } from './settings.js';
import { resolveTheme, themeClass } from '../utils/theme.js';

/**
 * Resolve the current setting to a concrete theme, never throwing.
 *
 * @returns {'light'|'dark'}
 */
export function currentTheme() {
  try {
    return resolveTheme(getThemePreference());
  } catch {
    return resolveTheme('auto');
  }
}

/**
 * The `sst-theme-*` class our injected roots should carry.
 *
 * @returns {'sst-theme-light'|'sst-theme-dark'}
 */
export function currentThemeClass() {
  return themeClass(currentTheme());
}
