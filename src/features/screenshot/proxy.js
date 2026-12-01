/**
 * Image proxy for the screenshot pipeline.
 *
 * Remote images are fetched through the userscript manager's transport (or
 * `fetch`) and converted to data URLs so a rasteriser never has to issue a
 * cross-origin request of its own. Results are cached in a small LRU map and
 * concurrent requests for the same URL share one in-flight promise.
 */
import { PROXY_CACHE_ENTRIES, PROXY_TIMEOUT_MS } from '../../core/constants.js';
import { createLogger, Codes } from '../../core/logger/index.js';
import { request } from '../../utils/http.js';
import { blobToDataUrl } from '../../utils/image.js';

const logger = createLogger('screenshot/proxy');

/** @type {Map<string, string>} url -> data URL, most recently used last */
const cache = new Map();
/** @type {Map<string, Promise<string>>} url -> in-flight request */
const pending = new Map();

function currentHref() {
  try {
    return typeof location !== 'undefined' && location ? location.href : undefined;
  } catch {
    return undefined;
  }
}

/** Build the rejection every proxy failure uses, tagged with a stable code. */
function proxyFailed() {
  return Object.assign(new Error('proxy-failed'), { code: 'proxy-failed' });
}

/**
 * Fetch one image and encode it as a data URL. The URL's query string is
 * stripped before it reaches the log, so tokens never leak into diagnostics.
 *
 * A non-2xx status is a failure: the transport hands back error bodies (for
 * example an HTML 403 page) as a blob, and those must never be encoded or
 * cached as if they were the image.
 *
 * @param {string} url
 * @returns {Promise<string>}
 */
async function load(url) {
  try {
    const { response, status } = await request({
      url,
      responseType: 'blob',
      timeout: PROXY_TIMEOUT_MS,
      referrer: currentHref(),
    });
    if (!(status >= 200 && status < 300)) throw proxyFailed();
    const type = response && typeof response.type === 'string' ? response.type : '';
    if (type && !/^image\//i.test(type)) throw proxyFailed();
    return await blobToDataUrl(response);
  } catch (error) {
    logger.error(Codes.CAPTURE_PROXY, 'Image proxy failed', { url: url.split('?')[0] });
    throw error && error.code === 'proxy-failed' ? error : proxyFailed();
  }
}

/**
 * Return a data URL for an image, fetching it once and caching the result.
 *
 * Only `http:` and `https:` URLs are proxied. Rejections are never cached, so
 * a transient failure can be retried.
 *
 * @param {string} url
 * @returns {Promise<string>}
 */
export function fetchImageDataUrl(url) {
  if (typeof url !== 'string' || url.trim() === '') {
    return Promise.reject(new Error('invalid-url'));
  }
  if (!/^https?:/i.test(url)) {
    return Promise.reject(new Error('unsupported-scheme'));
  }

  if (cache.has(url)) {
    const dataUrl = cache.get(url);
    cache.delete(url);
    cache.set(url, dataUrl);
    return Promise.resolve(dataUrl);
  }

  if (pending.has(url)) return pending.get(url);

  const promise = load(url).then(
    (dataUrl) => {
      pending.delete(url);
      cache.set(url, dataUrl);
      while (cache.size > PROXY_CACHE_ENTRIES) {
        const oldest = cache.keys().next().value;
        cache.delete(oldest);
      }
      return dataUrl;
    },
    (error) => {
      pending.delete(url);
      throw error;
    },
  );

  pending.set(url, promise);
  return promise;
}

/** Drop every cached data URL and forget all in-flight requests. */
export function clearProxyCache() {
  cache.clear();
  pending.clear();
}
