/**
 * X (Twitter) adapter.
 *
 * X renders every post as an `article[data-testid="tweet"]`; a quoted post is a
 * nested article inside the outer one, and timeline cells reuse the same
 * marker. The adapter therefore keeps only outermost articles and scopes every
 * lookup to nodes whose `closest(article)` is the post being read, so quoted
 * posts and reposts never bleed into the outer post's author, text or media.
 *
 * Every method is total: a hostile page, a detached node or a missing DOM
 * yields the documented safe default instead of throwing.
 */
import { registerSite } from './index.js';
import { pageTheme, textOf } from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** Post root. X uses plain `article` since the 2026 markup rewrite. */
const ARTICLE_SELECTOR = 'article';
/** Display name and handle live together under this test id (legacy markup). */
const USER_NAME_SELECTOR = '[data-testid="User-Name"]';
/** The post body: legacy test id, then the current `whitespace-pre-wrap` block. */
const TWEET_TEXT_SELECTOR = '[data-testid="tweetText"], div.whitespace-pre-wrap';
/** Photo media inside a post (legacy test id and current media anchors). */
const PHOTO_SELECTOR = '[data-testid="tweetPhoto"] img, [data-engagement-action="media"] img, img[src*="/media/"]';
/** Native engagement controls; the share control is the row's last action. */
const SHARE_SELECTOR = '[data-engagement-action="share"]';
/** Action rows and other groups (legacy markup). */
const GROUP_SELECTOR = '[role="group"]';
/** A status permalink, excluding the `/analytics` link next to the timestamp. */
const STATUS_HREF = /\/status\/\d+(?:[/?#]|$)/;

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
 * Nodes under `post` that belong to the outer post, i.e. whose nearest post
 * article is `post` itself. Nodes inside a nested quoted post are dropped.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element[]}
 */
function ownNodes(post, selector) {
  if (!post || typeof post.querySelectorAll !== 'function') return [];
  try {
    return Array.from(post.querySelectorAll(selector))
      .filter((node) => node.closest(ARTICLE_SELECTOR) === post);
  } catch {
    return [];
  }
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
 * Text nodes under `root` in document order, each whitespace-collapsed and
 * trimmed. Used to split X's display name from the `@handle`.
 *
 * @param {Node|null|undefined} root
 * @returns {string[]}
 */
function textPieces(root) {
  const pieces = [];
  const visit = (node) => {
    if (!node) return;
    if (node.nodeType === 3) {
      const text = String(node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text !== '') pieces.push(text);
      return;
    }
    const children = node.childNodes;
    if (!children) return;
    for (const child of children) visit(child);
  };
  try {
    visit(root);
  } catch {
    /* keep whatever was collected before the hostile node */
  }
  return pieces;
}

/**
 * Whether `element` looks like a post rather than an unrelated `article`
 * (X also uses `article` for some cards).
 *
 * @param {Element} element
 * @returns {boolean}
 */
function isPostArticle(element) {
  try {
    return element.matches?.('[data-testid="tweet"]') === true
      || element.querySelector(TWEET_TEXT_SELECTOR) !== null
      || element.querySelector(SHARE_SELECTOR) !== null
      || element.querySelector(GROUP_SELECTOR) !== null;
  } catch {
    return false;
  }
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost post articles only
 */
function findPosts(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return [];
  try {
    return Array.from(root.querySelectorAll(ARTICLE_SELECTOR))
      .filter(isPostArticle)
      // `closest` includes the element itself, so test the *parent*: a post is
      // outermost when no ancestor is another post article (a quoted post is
      // nested inside the outer post's article).
      .filter((post) => !post.parentElement
        || post.parentElement.closest(ARTICLE_SELECTOR) === null);
  } catch {
    return [];
  }
}

/**
 * @param {Element|null|undefined} node
 * @returns {Element|null} the nearest post article, including a quoted one
 */
function resolvePost(node) {
  try {
    return node?.closest?.(ARTICLE_SELECTOR) ?? null;
  } catch {
    return null;
  }
}

/**
 * The post's own action row. The current markup exposes the native share
 * control (the row's last action), so our button lands right beside it; the
 * legacy markup exposes the action `[role="group"]`.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  for (const share of ownNodes(post, SHARE_SELECTOR)) return share;
  for (const group of ownNodes(post, GROUP_SELECTOR)) return group;
  return null;
}

/**
 * Permalink of the outer post: a `/status/` link containing a `<time>`
 * (legacy markup), else the first own `/status/<id>` link that is not the
 * `/analytics` sibling.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  if (!post || typeof post.querySelectorAll !== 'function') return '';
  try {
    const links = ownNodes(post, 'a[href*="/status/"]');
    const withTime = links.find((link) => link.querySelector('time'));
    const status = links.find((link) => STATUS_HREF.test(link.getAttribute('href') ?? ''));
    const link = withTime ?? status ?? links[0];
    if (!link) return '';
    return toAbsoluteUrl(link.getAttribute('href'), currentHref());
  } catch {
    return '';
  }
}

/**
 * X posts have no title; the share payload falls back to the author and text.
 *
 * @returns {string}
 */
function getTitle() {
  return '';
}

/**
 * Display name and `@handle` from the outer post. The legacy `User-Name` block
 * is read first; the current markup exposes the name and the handle as two
 * profile anchors (`a[href="/handle"]`, one of them labelled `@handle`).
 *
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  try {
    const node = ownNode(post, USER_NAME_SELECTOR);
    if (node) {
      let name = '';
      let handle = '';
      for (const piece of textPieces(node)) {
        if (piece.startsWith('@')) {
          if (handle === '') handle = piece;
        } else if (name === '') {
          name = piece;
        }
      }

      if (name !== '' || handle !== '') return { name, handle };

      const fallback = textOf(node);
      const at = fallback.indexOf('@');
      if (at > 0) {
        return { name: fallback.slice(0, at).trim(), handle: fallback.slice(at).trim() };
      }
      return { name: fallback, handle: '' };
    }

    // Current markup: the avatar link and the name link share the profile
    // href; the separate handle link carries the `@handle` label.
    let name = '';
    let handle = '';
    for (const link of ownNodes(post, 'a[href]')) {
      const href = link.getAttribute('href') ?? '';
      // Only a single path segment is a profile link (`/status/…` is not).
      if (!/^\/[^/?#]+\/?$/.test(href)) continue;
      const text = textOf(link);
      if (text === '') continue;
      if (text.startsWith('@')) {
        if (handle === '') handle = text;
      } else if (name === '') {
        name = text;
      }
      if (name !== '' && handle !== '') break;
    }

    if (handle === '') {
      const profile = ownNodes(post, 'a[href]')
        .map((link) => link.getAttribute('href') ?? '')
        .find((href) => /^\/[^/?#]+\/?$/.test(href));
      if (profile) handle = `@${profile.split('/').filter(Boolean)[0]}`;
    }
    return { name, handle };
  } catch {
    return { name: '', handle: '' };
  }
}

/**
 * Body text of the outer post only.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    return textOf(ownNode(post, TWEET_TEXT_SELECTOR));
  } catch {
    return '';
  }
}

/**
 * Photo media of the outer post, absolute and deduplicated.
 *
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  if (!post || typeof post.querySelectorAll !== 'function') return media;

  const base = currentHref();
  const seen = new Set();
  for (const image of ownNodes(post, PHOTO_SELECTOR)) {
    const raw = image.getAttribute('src') || image.getAttribute('data-src') || '';
    const src = toAbsoluteUrl(raw, base);
    if (src === '' || seen.has(src)) continue;
    // Avatars are served from `/profile_images/`; they are never post media.
    if (src.includes('/profile_images/')) continue;
    seen.add(src);
    media.push({ src, alt: image.getAttribute('alt') || '', type: 'image' });
  }
  return media;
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
export const twitter = {
  id: 'twitter',
  name: 'X (Twitter)',
  hosts: ['x.com', 'twitter.com'],
  shadow: false,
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
    '[data-testid="socialContext"]',
    '[data-testid="placementTracking"]',
    '[role="progressbar"]',
    '[data-testid="tweetText"] ~ [data-testid="tweet-text-show-more-link"]',
  ],
};

registerSite(twitter);

export default twitter;
