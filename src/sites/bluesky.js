/**
 * Bluesky (`bsky.app`) site adapter.
 *
 * Bluesky's web client exposes `data-testid` hooks rather than stable semantic
 * markup. A feed post is the feed-item card (`[data-testid^="feedItem-by-"]`,
 * rendered as a `div[role="link"]`, and as an `article` in some views) whose
 * marker carries the author's handle; the body is `postText` and the action row
 * is the parent of the `replyBtn`/`likeBtn`/`postShareBtn` controls
 * (`PostControls` has no action-row test id of its own). A quoted post can
 * carry its own feed-item marker inside the outer post, so every lookup is
 * scoped to nodes whose nearest post root is the post being read.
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

/** The public Bluesky web origin, used to resolve relative post links. */
const BASE_URL = 'https://bsky.app';

/** The feed-item test id prefix; the remainder is the author's handle. */
const FEED_ITEM_PREFIX = 'feedItem-by-';

/**
 * Post roots: the feed-item card or an article carrying the same marker.
 * The card used to be an `<a>`; the current web client renders it as a
 * `div[role="link"]`, so the marker is matched on any element.
 */
const POST_SELECTOR =
  '[data-testid^="feedItem-by-"], article[data-testid^="feedItem"]';
/** The post body. */
const TEXT_SELECTOR = '[data-testid="postText"]';
/** The author's display name (absent on accounts that only show a handle). */
const DISPLAY_NAME_SELECTOR = '[data-testid="postAuthorDisplayName"]';
/** The author's `@handle` label. */
const USER_HANDLE_SELECTOR = '[data-testid="userHandle"]';
/** The three controls of a `PostControls` row; their parent is the mount. */
const ACTION_CONTROL_SELECTOR =
  '[data-testid="replyBtn"], [data-testid="likeBtn"], [data-testid="postShareBtn"]';
/** Avatars appear in feeds and must never be shared as post media. */
const AVATAR_SELECTOR = '[data-testid="userAvatarImage"]';
/** Embed images: the content hider wrapper first, then any CDN-hosted image. */
const MEDIA_SELECTOR = '[data-testid="contentHider-post"] img, img[src*="cdn"]';
/** Links to a concrete post inside the post's own nodes. */
const POST_LINK_SELECTOR = 'a[href*="/post/"]';

/**
 * `node`'s matches for `selector` as an array, or [] when the query throws.
 *
 * @param {Element|null|undefined} node
 * @param {string} selector
 * @returns {Element[]}
 */
function safeQueryAll(node, selector) {
  try {
    return node && typeof node.querySelectorAll === 'function'
      ? Array.from(node.querySelectorAll(selector))
      : [];
  } catch {
    return [];
  }
}

/**
 * Nodes under `post` that belong to the outer post, i.e. whose nearest post
 * root is `post` itself. Nodes inside a nested quoted post are dropped.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element[]}
 */
function ownNodes(post, selector) {
  return safeQueryAll(post, selector).filter((node) => {
    try {
      return node.closest(POST_SELECTOR) === post;
    } catch {
      return false;
    }
  });
}

/**
 * First node under `post` that belongs to the outer post.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element|null}
 */
function ownNode(post, selector) {
  return ownNodes(post, selector)[0] ?? null;
}

/**
 * Percent-decode a path segment, falling back to the raw value.
 *
 * @param {string} value
 * @returns {string}
 */
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * The handle encoded in the feed-item test id, without a leading `@`.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function handleFromTestId(post) {
  try {
    const testId = post?.getAttribute?.('data-testid') ?? '';
    if (!testId.startsWith(FEED_ITEM_PREFIX)) return '';
    return safeDecode(testId.slice(FEED_ITEM_PREFIX.length));
  } catch {
    return '';
  }
}

/**
 * Normalise a handle label to a single `@handle` token.
 *
 * @param {unknown} value
 * @returns {string}
 */
function normalizeHandle(value) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (text === '') return '';
  const token = text.match(/@[^\s@]+/);
  if (token) return token[0];
  return `@${text}`;
}

/**
 * The rkey of the post's own permalink, read from `data-rkey` or the feed-item
 * link's own `href`. The quote embed's href is never consulted.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function rkeyOf(post) {
  try {
    const explicit = post?.getAttribute?.('data-rkey');
    if (typeof explicit === 'string' && explicit !== '') return explicit;

    const href = toAbsoluteUrl(post?.getAttribute?.('href'), BASE_URL);
    const match = href.match(/\/post\/([^/?#]+)/);
    return match ? safeDecode(match[1]) : '';
  } catch {
    return '';
  }
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost feed items in discovery order
 */
function findPosts(root) {
  const candidates = shadowQueryAll(root, POST_SELECTOR);
  // A quoted post nests its own feed item inside the outer one: keep only the
  // outermost. `findPosts` and `resolvePost` share the same selector set.
  return candidates.filter((post) => !candidates.some(
    (other) => other !== post && other.contains(post),
  ));
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, POST_SELECTOR);
}

/**
 * The permalink of the post itself: its own timestamp link first, then one
 * built from its own handle and rkey.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  const link = ownNode(post, POST_LINK_SELECTOR);
  if (link) {
    const url = toAbsoluteUrl(link.getAttribute('href'), BASE_URL);
    if (url !== '') return url;
  }

  const handle = handleFromTestId(post);
  const rkey = rkeyOf(post);
  if (handle !== '' && rkey !== '') {
    return `${BASE_URL}/profile/${handle}/post/${rkey}`;
  }

  // Last resort: the feed item's own link. It is the post being read, never a
  // link inside a quoted embed.
  const href = toAbsoluteUrl(post?.getAttribute?.('href'), BASE_URL);
  return href.includes('/post/') ? href : '';
}

/**
 * @returns {string} Bluesky has no per-post title.
 */
function getTitle() {
  return '';
}

/**
 * The byline display name (falling back to the handle) and the separate
 * `@handle` label.
 *
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  const displayName = textOf(ownNode(post, DISPLAY_NAME_SELECTOR));
  const idHandle = handleFromTestId(post);
  const nodeHandle = normalizeHandle(
    textOf(ownNode(post, USER_HANDLE_SELECTOR)),
  );
  const handle = nodeHandle || normalizeHandle(idHandle);
  const name = displayName || idHandle || handle.replace(/^@/, '');
  return { name, handle };
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  return textOf(ownNode(post, TEXT_SELECTOR));
}

/**
 * Embed images of the outer post: avatars and quoted-post images are skipped.
 *
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  const seen = new Set();
  for (const image of ownNodes(post, MEDIA_SELECTOR)) {
    try {
      // `closest` includes the element itself, so this also catches avatars.
      if (image.closest(AVATAR_SELECTOR)) continue;
    } catch {
      continue;
    }

    const src = toAbsoluteUrl(image.getAttribute('src'), BASE_URL);
    if (src === '' || seen.has(src)) continue;

    seen.add(src);
    media.push({ src, alt: image.getAttribute('alt') ?? '', type: 'image' });
  }
  return media;
}

/**
 * The action row is the parent of the first control in the post's own nodes.
 * Controls inside a quoted post are ignored.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  const control = ownNode(post, ACTION_CONTROL_SELECTOR);
  try {
    return control && control.parentElement ? control.parentElement : null;
  } catch {
    return null;
  }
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
export const bluesky = {
  id: 'bluesky',
  name: 'Bluesky',
  hosts: ['bsky.app'],
  containerSelector: 'main, [role="main"]',
  findPosts,
  resolvePost,
  getMountPoint,
  getUrl,
  getTitle,
  getAuthor,
  getText,
  getMedia,
  getCaptureNode,
  getTheme,
  hideDuringCapture: [
    '[data-testid="feedItemPinnedMarker"]',
    '[data-testid="postLabels"]',
  ],
};

registerSite(bluesky);

export default bluesky;
