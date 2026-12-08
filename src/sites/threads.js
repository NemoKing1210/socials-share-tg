/**
 * Threads site adapter.
 *
 * A Threads post is an `article` whose header carries a `time` permalink and a
 * profile link. Live Threads renders replies as sibling `article` elements in
 * the thread container (never inside the root post's article), so discovery
 * keeps the root post, text walks only the post's own nodes, and the capture
 * node never contains a reply. Nested articles are hidden during capture as
 * defence in depth for layouts that do nest replies.
 *
 * Every method is total: a hostile page, a detached node or a missing DOM
 * yields the documented safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  lightQueryAll as shadowQueryAll,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** Feed/timeline containers the lifecycle observes. */
const CONTAINER_SELECTOR = '[role="region"], main, [role="main"]';
/** Post roots: legacy `article`, current pressable card. */
const POST_SELECTOR = 'article, [data-pressable-container]';
/** Legacy action bars. */
const GROUP_SELECTOR = '[role="group"]';
/** Current action controls. */
const ACTION_SELECTOR = 'div[role="button"], button, [role="button"], a[role="button"]';
/** Native share label, in the page's locale. */
const SHARE_TEXT = /Поделиться|Share/i;
/** A bare engagement count ("2 371", "1,2 тыс."), never post text. */
const COUNT_TEXT = /^[\d\s.,]+(?:[KkMm]|тыс\.?|млн|K|M)?$/;
/** Chrome labels that sit next to the body. */
const CHROME_TEXT = /^(Оригинальное аудио|Original audio|Ещё|More|Посмотреть перевод|See translation)$/i;

/** The current page href, or undefined outside a DOM. */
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
 * `node`'s querySelectorAll result as an array, or [] when the query throws.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @param {string} selector
 * @returns {Element[]}
 */
function safeQueryAll(root, selector) {
  try {
    return shadowQueryAll(root, selector);
  } catch {
    return [];
  }
}

/**
 * Containers to search for posts. The lifecycle already passes one container,
 * but tests (and other callers) may pass the document, so locate the
 * containers from either root. A non-container element is used as-is.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]}
 */
function containerRoots(root) {
  if (!root) return [];
  const containers = safeQueryAll(root, CONTAINER_SELECTOR);
  if (containers.length > 0) return containers;
  return root.nodeType === 1 ? [root] : [];
}

/**
 * Whether `node` belongs to `post` rather than to a nested reply article.
 *
 * @param {Node} node
 * @param {Element} post
 * @returns {boolean}
 */
function belongsToPost(node, post) {
  return shadowClosest(node, POST_SELECTOR) === post;
}

/**
 * Whether `article` carries its own `time` permalink rather than inheriting a
 * reply's.
 *
 * @param {Element} article
 * @returns {boolean}
 */
function hasOwnTime(article) {
  return safeQueryAll(article, 'time').some((time) => belongsToPost(time, article));
}

/**
 * Whether `article` is a reply that follows its thread's root post inside a
 * nested thread container. Direct children of the feed container are
 * independent posts.
 *
 * @param {Element} article
 * @param {Element} container
 * @returns {boolean}
 */
function followsSiblingPost(article, container) {
  const parent = article.parentElement;
  if (!parent || parent === container) return false;
  let sibling = article.previousElementSibling;
  while (sibling) {
    try {
      if (sibling.matches?.(POST_SELECTOR) && hasOwnTime(sibling)) return true;
    } catch {
      /* a hostile sibling is not a post */
    }
    sibling = sibling.previousElementSibling;
  }
  return false;
}

/**
 * Compare two URLs ignoring the query, fragment and a trailing slash, so a
 * permalink still matches the page when live Threads adds them.
 *
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function samePage(a, b) {
  const normalize = (value) => String(value).split(/[?#]/, 1)[0].replace(/\/+$/, '');
  return normalize(a) === normalize(b);
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost posts in discovery order
 */
function findPosts(root) {
  const articles = [];
  const seen = new Set();
  for (const container of containerRoots(root)) {
    for (const article of safeQueryAll(container, POST_SELECTOR)) {
      if (seen.has(article)) continue;
      if (!hasOwnTime(article)) continue;
      // A legacy reply is a later sibling article of the root post inside the
      // same thread container. Current pressable cards are independent feed
      // items (including reply cards), so the heuristic applies only to
      // `article` markup; on a permalink the page-URL filter below keeps the
      // root post and drops the reply cards.
      if (article.tagName === 'ARTICLE' && followsSiblingPost(article, container)) continue;
      seen.add(article);
      articles.push(article);
    }
  }
  // On a post permalink the root article's own `time` points at the page;
  // sibling replies point elsewhere, so only the page's post survives.
  const page = currentHref();
  const pinned = page
    ? articles.filter((article) => samePage(getUrl(article), page))
    : [];
  const posts = pinned.length > 0 ? pinned : articles;
  // A nested article (a quoted/nested post) is part of its ancestor's content.
  return posts.filter((article) => !posts.some(
    (other) => other !== article && other.contains(article),
  ));
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return '';
    for (const time of safeQueryAll(post, 'time')) {
      if (!belongsToPost(time, post)) continue;
      const link = shadowClosest(time, 'a');
      if (!link) continue;
      const absolute = toAbsoluteUrl(link.getAttribute('href'), currentHref());
      if (absolute !== '') return absolute;
    }
  } catch {
    /* fall through to the empty URL */
  }
  return '';
}

/**
 * The post's native share control, in legacy and current markup.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function shareControl(post) {
  for (const control of safeQueryAll(post, ACTION_SELECTOR)) {
    if (!belongsToPost(control, post)) continue;
    const labels = [control.getAttribute('aria-label') ?? '', control.textContent ?? ''];
    for (const title of safeQueryAll(control, 'title')) {
      labels.push(title.textContent ?? '');
    }
    if (SHARE_TEXT.test(labels.join(' '))) return control;
  }
  return null;
}

/**
 * The action bar that holds the post's controls.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function actionRow(post) {
  for (const group of safeQueryAll(post, GROUP_SELECTOR)) {
    if (belongsToPost(group, post)) return group;
  }
  const share = shareControl(post);
  const parent = share && share.parentElement;
  // A control that is a direct child of the post has no row of its own; using
  // the post as the row would hide the body from `getText`.
  return parent && parent !== post ? parent : null;
}

/**
 * The post's own text blocks, joined with spaces; replies are excluded.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return '';

    const row = actionRow(post);
    const texts = [];
    for (const node of safeQueryAll(post, '[dir="auto"]')) {
      if (!belongsToPost(node, post)) continue;
      // The action row carries engagement counts; they are not post text.
      if (row && row.contains(node)) continue;
      // The header handle, tag and timestamp all sit inside links.
      if (shadowClosest(node, 'a')) continue;
      if (node.closest('time') || node.querySelector('time')) continue;
      // Keep only the outermost text block; nested wrappers repeat the text.
      if (shadowClosest(node, '[dir="auto"]') !== node) continue;
      const text = textOf(node);
      if (text === '') continue;
      if (COUNT_TEXT.test(text) || CHROME_TEXT.test(text)) continue;
      if (text.startsWith('@')) continue;
      texts.push(text);
    }
    return texts.join(' ');
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') {
      return { name: '', handle: '' };
    }

    for (const link of safeQueryAll(post, 'a[href*="/@"]')) {
      if (!belongsToPost(link, post)) continue;
      const href = link.getAttribute('href') ?? '';
      const match = href.match(/\/@([^/?#]+)/);
      if (!match) continue;
      let name = match[1];
      try {
        name = decodeURIComponent(name);
      } catch {
        /* keep the raw segment */
      }
      if (name !== '') return { name, handle: '' };
    }
  } catch {
    /* treat a broken author node as absent */
  }
  return { name: '', handle: '' };
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return media;

    const base = currentHref();
    const seen = new Set();
    for (const image of safeQueryAll(post, 'img[src]')) {
      if (!belongsToPost(image, post)) continue;
      const alt = image.getAttribute('alt') ?? '';
      // Avatars are identified by their header position, their profile link
      // and their alt text.
      if (shadowClosest(image, 'header')) continue;
      if (/profile|профил/i.test(alt)) continue;
      const avatarLink = shadowClosest(image, 'a[href^="/@"]');
      if (avatarLink && !/\/post\//.test(avatarLink.getAttribute('href') ?? '')) continue;

      const src = toAbsoluteUrl(image.getAttribute('src'), base);
      if (src === '' || seen.has(src)) continue;

      seen.add(src);
      media.push({ src, alt, type: 'image' });
    }
  } catch {
    /* keep whatever was collected before the hostile node */
  }
  return media;
}

/**
 * The post's action bar (like/reply/repost), never a reply's. The current
 * markup has no bar hook, so the native share control anchors the insertion.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return null;
    return shareControl(post) ?? actionRow(post);
  } catch {
    /* treat a broken action bar as absent */
  }
  return null;
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, POST_SELECTOR);
}

/**
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getCaptureNode(post) {
  return post ?? null;
}

/**
 * @returns {'light'|'dark'}
 */
function getTheme() {
  return pageTheme();
}

/** @type {import('./index.js').SiteAdapter} */
export const threads = {
  id: 'threads',
  name: 'Threads',
  hosts: ['threads.com', 'threads.net'],
  containerSelector: CONTAINER_SELECTOR,
  findPosts,
  resolvePost,
  getMountPoint,
  getUrl,
  getTitle: () => '',
  getAuthor,
  getText,
  getMedia,
  getCaptureNode,
  getTheme,
  hideDuringCapture: [
    '[class*="Suggested"]',
    '[aria-label*="More"]',
    'svg[aria-label*="More"]',
    'article article',
  ],
};

registerSite(threads);

export default threads;
