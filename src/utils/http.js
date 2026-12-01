/**
 * HTTP transport shared by the image proxy and screenshot pipeline: the
 * userscript manager's request API when available, `fetch` otherwise.
 *
 * The response body is returned in the shape the caller asked for through
 * `responseType` (a Blob by default) together with the status and normalised
 * headers. Transport failures reject; HTTP error statuses do not, so callers
 * decide what a non-2xx means.
 */

/**
 * Normalise a header source to lower-case names with trimmed values.
 *
 * Accepts a `Headers`-like object (`forEach(value, name)`), a raw header
 * block, or nothing at all.
 *
 * @param {unknown} raw
 * @returns {Record<string, string>}
 */
export function normalizeHeaders(raw) {
  const headers = {};
  if (!raw) return headers;
  if (typeof raw.forEach === 'function') {
    raw.forEach((value, name) => {
      if (name == null) return;
      headers[String(name).trim().toLowerCase()] = String(value).trim();
    });
    return headers;
  }
  for (const line of String(raw).split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim().toLowerCase();
    if (name) headers[name] = line.slice(colon + 1).trim();
  }
  return headers;
}

function requestError(message, name) {
  const error = new Error(message);
  if (name) error.name = name;
  return error;
}

function gmRequest({ url, method, headers, timeout, responseType, referrer }) {
  return new Promise((resolve, reject) => {
    try {
      GM_xmlhttpRequest({
        method,
        url,
        headers,
        timeout,
        responseType,
        referrer,
        anonymous: false,
        onload: (response) => {
          resolve({
            status: response.status,
            response: response.response,
            headers: normalizeHeaders(response.responseHeaders),
          });
        },
        onerror: () => reject(requestError(`Request failed: ${url}`)),
        ontimeout: () => reject(requestError(`Request timed out: ${url}`)),
        onabort: () => reject(requestError(`Request aborted: ${url}`, 'AbortError')),
      });
    } catch {
      reject(requestError(`Request failed: ${url}`));
    }
  });
}

async function fetchRequest({ url, method, headers, timeout, responseType, referrer }) {
  if (typeof fetch !== 'function') {
    throw requestError(`No HTTP transport available for ${url}`);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      method,
      headers,
      signal: controller.signal,
      referrer,
    });
    let payload;
    if (responseType === 'blob') payload = await response.blob();
    else if (responseType === 'arraybuffer') payload = await response.arrayBuffer();
    else payload = await response.text();
    return {
      status: response.status,
      response: payload,
      headers: normalizeHeaders(response.headers),
    };
  } catch (error) {
    const name = error && error.name === 'AbortError' ? 'AbortError' : undefined;
    throw requestError(`Request failed: ${url}`, name);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Perform an HTTP request and resolve `{ status, response, headers }`.
 *
 * @param {object} options
 * @param {string} options.url
 * @param {string} [options.method='GET']
 * @param {Record<string, string>} [options.headers]
 * @param {number} [options.timeout=20000]
 * @param {'blob'|'arraybuffer'|'text'} [options.responseType='blob']
 * @param {string} [options.referrer]
 * @returns {Promise<{ status: number, response: unknown, headers: Record<string, string> }>}
 */
export async function request({
  url,
  method = 'GET',
  headers = {},
  timeout = 20000,
  responseType = 'blob',
  referrer,
} = {}) {
  if (typeof GM_xmlhttpRequest === 'function') {
    return gmRequest({ url, method, headers, timeout, responseType, referrer });
  }
  return fetchRequest({ url, method, headers, timeout, responseType, referrer });
}
