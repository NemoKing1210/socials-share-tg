/**
 * Share payload builder.
 *
 * Turns an adapter-resolved post into the record the Telegram deep links
 * (Task 13) and the sharing-settings preview (Task 18) consume. Every adapter
 * getter is called defensively: feeds run host page code, so a selector that
 * throws or a half-implemented adapter must yield an empty field rather than
 * take the share flow down. `buildSharePayload` never throws.
 */
import { Codes, createLogger } from '../../core/logger/index.js';
import { toAbsoluteUrl } from '../../utils/url.js';
import { applyTemplate, trimShareText } from '../../utils/text.js';

const log = createLogger('share');

export { applyTemplate, trimShareText };

/**
 * The current page href, or `undefined` outside a DOM / in a sandboxed
 * context. Passed to `toAbsoluteUrl` so relative adapter links resolve
 * against the page (mirrors the private helper in `utils/url.js`).
 *
 * @returns {string|undefined}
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
 * @param {unknown} adapter
 * @returns {string} the adapter id shown in diagnostics, never throws
 */
function adapterId(adapter) {
  try {
    return typeof adapter?.id === 'string' && adapter.id !== '' ? adapter.id : 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Call an adapter getter with `post`. A missing method yields `''`; a method
 * that throws yields `''` and logs `SITE_SELECTOR` with the adapter id and
 * method name.
 *
 * @param {unknown} adapter
 * @param {string} method
 * @param {unknown} post
 * @returns {unknown}
 */
function callGetter(adapter, method, post) {
  if (!adapter || typeof adapter !== 'object') return '';
  try {
    const fn = adapter[method];
    if (typeof fn !== 'function') return '';
    return fn.call(adapter, post);
  } catch (error) {
    log.debug(Codes.SITE_SELECTOR, `${adapterId(adapter)} ${method} failed`, error);
    return '';
  }
}

/**
 * Normalise an adapter's author result to `{ name, handle }`. A plain string
 * is treated as the name; anything else missing stays `''`.
 *
 * @param {unknown} value
 * @returns {{ name: string, handle: string }}
 */
function normaliseAuthor(value) {
  const author = { name: '', handle: '' };
  if (typeof value === 'string') {
    author.name = value;
    return author;
  }
  if (!value || typeof value !== 'object') return author;
  try {
    if (typeof value.name === 'string') author.name = value.name;
    if (typeof value.handle === 'string') author.handle = value.handle;
  } catch {
    /* a hostile author object must not break the payload */
  }
  return author;
}

/**
 * The display name for the adapter: its English name, falling back to the id.
 *
 * @param {unknown} adapter
 * @returns {string}
 */
function adapterSite(adapter) {
  if (!adapter || typeof adapter !== 'object') return '';
  try {
    if (typeof adapter.name === 'string' && adapter.name !== '') return adapter.name;
    if (typeof adapter.id === 'string' && adapter.id !== '') return adapter.id;
  } catch {
    /* a hostile adapter object must not break the payload */
  }
  return '';
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function asString(value) {
  return typeof value === 'string' ? value : '';
}

/**
 * Build the share record for one post.
 *
 * @param {object} [options]
 * @param {object|null} [options.adapter] resolved site adapter
 * @param {unknown} [options.post] the adapter's post node
 * @param {string} [options.template] text template, defaults to `{text}`
 * @param {number} [options.trim] maximum text length; non-positive/non-finite
 *   leaves the collapsed text untruncated
 * @returns {{ url: string, title: string, text: string, author: string, handle: string, site: string }}
 */
export function buildSharePayload(options = {}) {
  const { adapter = null, post = null, template, trim } = options || {};

  const site = adapterSite(adapter);
  const title = asString(callGetter(adapter, 'getTitle', post));
  const authorResult = normaliseAuthor(callGetter(adapter, 'getAuthor', post));

  const vars = {
    text: callGetter(adapter, 'getText', post),
    title,
    author: authorResult.name,
    handle: authorResult.handle,
    site,
  };

  const text = trimShareText(
    applyTemplate(typeof template === 'string' && template !== '' ? template : '{text}', vars),
    trim,
  );

  const url = toAbsoluteUrl(callGetter(adapter, 'getUrl', post), currentHref());

  return {
    url,
    title,
    text,
    author: authorResult.name,
    handle: authorResult.handle,
    site,
  };
}
