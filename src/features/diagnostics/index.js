/**
 * Page diagnostics.
 *
 * `diagnosePage` reports what the site-adapter layer currently sees on this
 * page: which adapter resolved, how many containers it found, how many posts
 * those containers expose and how many buttons the share-button feature has
 * mounted. The Sites tab and the userscript menu both call it.
 *
 * It is total: a missing DOM, a throwing selector or a broken adapter all
 * degrade to zeros with an empty `siteId` instead of rejecting.
 */
import { Codes, createLogger } from '../../core/logger/index.js';
import { resolveSite } from '../../sites/index.js';
import { shadowQueryAll } from '../../sites/helpers.js';
import { toArray } from '../../utils/dom.js';
import { getMountStats } from '../shareButton/index.js';

const log = createLogger('diagnostics');

/** A zeroed report. */
function emptyReport() {
  return { siteId: '', containers: 0, posts: 0, mounted: 0 };
}

/** The current location, or null outside a DOM. */
function currentLocation() {
  try {
    return typeof location !== 'undefined' ? location : null;
  } catch {
    return null;
  }
}

/** The current document, or null outside a DOM. */
function currentDocument() {
  try {
    return typeof document !== 'undefined' ? document : null;
  } catch {
    return null;
  }
}

/**
 * Count the posts every container exposes. A container whose adapter call
 * throws contributes zero and does not stop the remaining containers.
 *
 * @param {object} adapter
 * @param {Element[]} containers
 * @returns {number}
 */
function countPosts(adapter, containers) {
  let posts = 0;
  for (const container of containers) {
    try {
      const found = adapter.findPosts(container);
      posts += toArray(found).length;
    } catch (error) {
      log.warn(Codes.SITE_RESOLVE, 'counting posts failed', error);
    }
  }
  return posts;
}

/**
 * Describe the adapter state of the current page.
 *
 * @returns {Promise<{ siteId: string, containers: number, posts: number, mounted: number }>}
 */
export async function diagnosePage() {
  try {
    const adapter = resolveSite(currentLocation());
    if (!adapter) return emptyReport();

    const containers = shadowQueryAll(currentDocument(), adapter.containerSelector);
    const posts = countPosts(adapter, containers);
    const mounted = getMountStats().mounted;

    log.info(Codes.SITE_RESOLVE, 'page diagnosis', {
      siteId: adapter.id,
      containers: containers.length,
      posts,
      mounted,
    });

    return { siteId: adapter.id, containers: containers.length, posts, mounted };
  } catch (error) {
    log.warn(Codes.SITE_RESOLVE, 'page diagnosis failed', error);
    return emptyReport();
  }
}

export default diagnosePage;
