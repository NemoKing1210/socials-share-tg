/**
 * Colour helpers for the custom share-button style.
 *
 * Both functions are total: any non-string, malformed or hostile value yields
 * the fallback instead of throwing, because they run on storage reads and on
 * imported backups.
 */

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * Normalise a hex colour to lowercase `#rrggbb`.
 *
 * Accepts an optional `#`, the short `#rgb` form (expanded to `#rrggbb`) and
 * an already complete `#rrggbb`. Anything else returns `fallback`.
 *
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
export function normalizeHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const match = value.trim().match(HEX_PATTERN);
  if (!match) return fallback;
  const digits = match[1].toLowerCase();
  if (digits.length === 3) {
    return `#${digits.split('').map((digit) => digit + digit).join('')}`;
  }
  return `#${digits}`;
}

/**
 * Split a normalised hex colour into 0–255 channels, or `null`.
 *
 * @param {string} hex
 * @returns {{ r: number, g: number, b: number }|null}
 */
function channels(hex) {
  const match = typeof hex === 'string' ? hex.match(/^#([0-9a-f]{6})$/i) : null;
  if (!match) return null;
  return {
    r: parseInt(match[1].slice(0, 2), 16),
    g: parseInt(match[1].slice(2, 4), 16),
    b: parseInt(match[1].slice(4, 6), 16),
  };
}

/**
 * Relative luminance of an sRGB colour, 0 (black) to 1 (white).
 *
 * @param {{ r: number, g: number, b: number }} rgb
 * @returns {number}
 */
function luminance(rgb) {
  const convert = (value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * convert(rgb.r) + 0.7152 * convert(rgb.g) + 0.0722 * convert(rgb.b);
}

/**
 * A foreground colour that stays readable on the given background: near-black
 * for light backgrounds, white for dark ones.
 *
 * A malformed colour is treated as dark, so the caller's white default holds.
 *
 * @param {unknown} hex
 * @returns {string}
 */
export function contrastForeground(hex) {
  const rgb = channels(normalizeHexColor(hex, ''));
  if (!rgb) return '#ffffff';
  return luminance(rgb) > 0.55 ? '#1f2328' : '#ffffff';
}
