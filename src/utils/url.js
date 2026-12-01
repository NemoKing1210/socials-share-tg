/**
 * URL helpers. Every entry point is total: invalid input returns an empty
 * string or `false` instead of throwing.
 */

function currentHref() {
  try {
    if (typeof location !== 'undefined' && location && typeof location.href === 'string') {
      return location.href || undefined;
    }
  } catch {
    /* location can be unavailable in a sandboxed context */
  }
  return undefined;
}

/**
 * Parse a prospective URL against an explicit base, falling back to the
 * current page's URL when no base is supplied.
 *
 * @param {unknown} value
 * @param {string} [base]
 * @returns {URL | null}
 */
function parseUrl(value, base) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const resolvedBase = typeof base === 'string' && base !== '' ? base : currentHref();
  try {
    return new URL(value, resolvedBase);
  } catch {
    return null;
  }
}

function isHttpProtocol(url) {
  return url.protocol === 'http:' || url.protocol === 'https:';
}

/**
 * Resolve a URL to an absolute http(s) href.
 *
 * Returns `''` for empty, non-string, unparsable or non-http(s) input, so a
 * `javascript:`, `data:`, `file:`, `tg:` or `mailto:` value can never leak
 * into a link, clipboard payload or share URL.
 *
 * @param {unknown} value
 * @param {string} [base] URL to resolve relative input against (defaults to
 *   the current page's href)
 * @returns {string}
 */
export function toAbsoluteUrl(value, base) {
  const url = parseUrl(value, base);
  return url && isHttpProtocol(url) ? url.href : '';
}

/**
 * Whether a value parses as an absolute http(s) URL.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isHttpUrl(value) {
  const url = parseUrl(value);
  return !!url && isHttpProtocol(url);
}
