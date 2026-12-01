/**
 * Site adapter registry.
 *
 * Adapters are plain objects (see the {@link SiteAdapter} typedef). They are
 * registered in a `Map`, so re-registering an id replaces the earlier adapter
 * without changing its position: resolution order is registration order.
 *
 * `resolveSite` only resolves; it does not check a named site's settings —
 * the lifecycle tears down disabled adapters later (spec §9.4). The generic
 * adapter is special: it is a fallback and only wins when `sites.generic` is
 * enabled.
 */
import { isSiteEnabled } from '../core/settings.js';
import { Codes, createLogger } from '../core/logger/index.js';

const log = createLogger('sites');

/** Id of the fallback adapter; never matched by host or predicate. */
const GENERIC_ID = 'generic';

/**
 * @typedef {Object} SiteAdapter
 * @property {string} id stable id, also the settings key
 * @property {string} name English name for settings
 * @property {string[]} hosts hostname suffixes, e.g. `['x.com', 'twitter.com']`
 * @property {(loc: Location) => boolean} [match] for federated/unknown hosts
 * @property {boolean} [shadow] posts live in open shadow roots
 * @property {string} containerSelector feed/timeline containers to observe
 * @property {(root: Document|Element|ShadowRoot) => Element[]} findPosts
 * @property {(node: Element) => Element|null} resolvePost upward walk from a node
 * @property {(post: Element) => Element|null} getMountPoint sibling anchor in the actions bar
 * @property {(post: Element) => string} getUrl
 * @property {(post: Element) => string} getTitle
 * @property {(post: Element) => { name: string, handle: string, avatarUrl?: string }} getAuthor
 * @property {(post: Element) => string} getText
 * @property {(post: Element) => Array<{ src: string, alt?: string, type: 'image' }>} getMedia
 * @property {(post: Element) => Element} getCaptureNode
 * @property {(post: Element) => 'light'|'dark'|null} getTheme
 * @property {string[]} [hideDuringCapture] site chrome inside the post
 */

/** @type {Map<string, SiteAdapter>} */
const registry = new Map();

/**
 * Add or replace an adapter. Invalid values are ignored; re-registering an id
 * keeps its original position in the resolution order.
 *
 * @param {SiteAdapter} adapter
 * @returns {void}
 */
export function registerSite(adapter) {
  if (!adapter || typeof adapter !== 'object') return;
  const { id } = adapter;
  if (typeof id !== 'string' || id.trim() === '') return;
  registry.set(id, adapter);
}

/**
 * @returns {SiteAdapter[]} a fresh array in registration order
 */
export function listSites() {
  return Array.from(registry.values());
}

/**
 * @param {string} id
 * @returns {SiteAdapter|null}
 */
export function getSiteById(id) {
  if (typeof id !== 'string') return null;
  return registry.get(id) ?? null;
}

/**
 * @param {unknown} loc
 * @returns {string}
 */
function hostOf(loc) {
  try {
    return typeof loc?.hostname === 'string' ? loc.hostname.toLowerCase() : '';
  } catch {
    return '';
  }
}

/**
 * First matching named adapter, then the generic fallback when enabled.
 *
 * @param {unknown} loc
 * @returns {SiteAdapter|null}
 */
function findSite(loc) {
  const hostname = hostOf(loc);

  for (const adapter of listSites()) {
    if (!adapter || typeof adapter.id !== 'string' || adapter.id === GENERIC_ID) continue;

    let matched = false;
    try {
      const hosts = Array.isArray(adapter.hosts) ? adapter.hosts : [];
      for (const candidate of hosts) {
        if (typeof candidate !== 'string' || candidate === '') continue;
        const suffix = candidate.toLowerCase();
        if (hostname === suffix || hostname.endsWith(`.${suffix}`)) {
          matched = true;
          break;
        }
      }
      if (!matched && typeof adapter.match === 'function') {
        matched = adapter.match(loc) === true;
      }
    } catch {
      // A broken adapter must not prevent later adapters from matching.
      matched = false;
    }

    if (matched) return adapter;
  }

  if (isSiteEnabled(GENERIC_ID)) {
    const generic = getSiteById(GENERIC_ID);
    if (generic) return generic;
  }
  return null;
}

/**
 * Resolve the adapter for a page. Never throws.
 *
 * @param {Location|{ hostname?: string, href?: string }} loc
 * @returns {SiteAdapter|null}
 */
export function resolveSite(loc) {
  let resolved = null;
  try {
    resolved = findSite(loc);
  } catch {
    resolved = null;
  }
  log.debug(Codes.SITE_RESOLVE, resolved ? resolved.id : 'none');
  return resolved;
}
