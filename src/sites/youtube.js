/**
 * YouTube adapter.
 *
 * Handles the watch page (`ytd-watch-flexy`) and home/feed cards
 * (`ytd-rich-item-renderer`). The watch post text is the video title; the
 * description is intentionally not treated as post text. Media is the player's
 * poster frame, falling back to the video's maxres thumbnail, or the card
 * thumbnail. Every method is total: a missing post or a hostile DOM yields the
 * documented safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  lightQueryAll as shadowQueryAll,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

const WATCH_SELECTOR = 'ytd-watch-flexy';
const CARD_SELECTOR = 'ytd-rich-item-renderer';
const POST_SELECTOR = `${WATCH_SELECTOR}, ${CARD_SELECTOR}`;
/** A watch page's permalink lives in a document-level canonical link. */
const CANONICAL_SELECTOR = 'link[rel="canonical"][href]';
/**
 * Watch-page mount candidates, most specific first.
 *
 * The action bar is a row of 40px round buttons (Like/Dislike, Share, Lens,
 * Download, More). Inserting after the row's last button makes our button a
 * member of that same flex row, so it lines up with them at every width and,
 * with the YouTube rule in `app.css`, matches their size.
 *
 * The row is `#top-level-buttons-computed`; mounting after its last child is
 * the one placement that stays on the row from 800px to 1440px. Inserting
 * beside a child of `ytd-menu-renderer` instead wraps onto a second row once
 * the container gets tight (it does at 900px), and a button inserted beside
 * `#actions` sits outside the row and half a row higher.
 *
 * There is deliberately no `#top-row` fallback: the row renders about a
 * second after the page shell, and a button put there instead of in the row
 * never becomes part of it. Returning no mount point makes the mount fail
 * without marking the post, so the container observer retries and mounts
 * correctly once the action bar exists.
 */
const WATCH_MOUNT_SELECTORS = [
  '#top-level-buttons-computed > *:last-child',
  '#actions ytd-menu-renderer > *:last-child',
];

/** The current page href, or '' outside a DOM. */
function currentHref() {
  try {
    if (typeof location !== 'undefined' && location && typeof location.href === 'string') {
      return location.href;
    }
  } catch {
    /* location can be unavailable in a sandboxed context */
  }
  return '';
}

/**
 * First element matching any of `selectors` inside `scope`.
 *
 * @param {Element|Document|null|undefined} scope
 * @param {string[]} selectors
 * @returns {Element|null}
 */
function queryFirst(scope, selectors) {
  for (const selector of selectors) {
    const match = shadowQueryAll(scope, selector)[0];
    if (match) return match;
  }
  return null;
}

/**
 * Drop elements nested inside another candidate so a wrapper is returned once.
 *
 * @param {Element[]} elements
 * @returns {Element[]}
 */
function outermost(elements) {
  return elements.filter((element) => !elements.some(
    (other) => other !== element && typeof other.contains === 'function'
      && other.contains(element),
  ));
}

/**
 * @param {Element|null|undefined} post
 * @returns {boolean}
 */
function isWatch(post) {
  try {
    return !!post && post.nodeType === 1 && post.matches(WATCH_SELECTOR);
  } catch {
    return false;
  }
}

/**
 * Channel or user handle from a href, without the leading `@`.
 *
 * @param {Element|null|undefined} link
 * @returns {string}
 */
function handleOf(link) {
  if (!link || typeof link.getAttribute !== 'function') return '';
  const href = link.getAttribute('href') ?? '';
  const match = href.match(/(?:^|\/)@([^/?#]+)/)
    ?? href.match(/\/(?:channel|c|user)\/([^/?#]+)/);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * Video id from a watch URL's `v` query parameter, or '' when absent.
 *
 * @param {unknown} value
 * @returns {string}
 */
function videoIdOf(value) {
  const absolute = toAbsoluteUrl(value);
  if (absolute === '') return '';
  try {
    return new URL(absolute).searchParams.get('v')?.trim() ?? '';
  } catch {
    return '';
  }
}

/**
 * Watch anchors belonging to the post itself: inside `#primary` when present,
 * otherwise anywhere in the post except the `#secondary` recommendations
 * sidebar.
 *
 * @param {Element} post
 * @returns {Element[]}
 */
function primaryWatchAnchors(post) {
  const primary = queryFirst(post, ['#primary']);
  if (primary) return shadowQueryAll(primary, 'a[href*="v="]');

  return shadowQueryAll(post, 'a[href*="v="]').filter(
    (anchor) => shadowClosest(anchor, '#secondary') === null,
  );
}

/**
 * The watch page's video id, derived from the canonical link, a watch anchor in
 * the post's primary column or the current page URL, in that order. The
 * recommendations sidebar is never consulted: its anchors point at other
 * videos.
 *
 * @param {Element} post
 * @returns {string}
 */
function watchVideoId(post) {
  const canonical = queryFirst(post, [CANONICAL_SELECTOR])
    ?? queryFirst(globalThis.document ?? null, [CANONICAL_SELECTOR]);
  const canonicalId = videoIdOf(canonical?.getAttribute('href'));
  if (canonicalId !== '') return canonicalId;

  for (const anchor of primaryWatchAnchors(post)) {
    const id = videoIdOf(anchor.getAttribute('href'));
    if (id !== '') return id;
  }

  return videoIdOf(currentHref());
}

/**
 * @param {string} videoId
 * @returns {string} the maxres thumbnail URL, or '' without an id
 */
function maxresThumbnail(videoId) {
  return videoId === ''
    ? ''
    : `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/maxresdefault.jpg`;
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} the watch container when present, else the feed cards
 */
function findPosts(root) {
  const watches = shadowQueryAll(root, WATCH_SELECTOR);
  const candidates = watches.length > 0 ? watches : shadowQueryAll(root, CARD_SELECTOR);
  return outermost(candidates);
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
 * @returns {string}
 */
function getUrl(post) {
  if (!post) return '';

  if (isWatch(post)) {
    const canonical = queryFirst(post, [CANONICAL_SELECTOR])
      ?? queryFirst(globalThis.document ?? null, [CANONICAL_SELECTOR]);
    if (canonical) {
      const url = toAbsoluteUrl(canonical.getAttribute('href'));
      if (url !== '') return url;
    }
    const href = currentHref();
    const query = href.indexOf('?');
    return query === -1 ? href : href.slice(0, query);
  }

  const link = queryFirst(post, ['a#thumbnail[href]', 'a[href*="/watch"]']);
  return link ? toAbsoluteUrl(link.getAttribute('href')) : '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  if (!post) return '';
  const node = isWatch(post)
    ? queryFirst(post, ['h1 yt-formatted-string, h1'])
    : queryFirst(post, ['#video-title']);
  return textOf(node);
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  const author = { name: '', handle: '' };
  if (!post) return author;

  const link = isWatch(post)
    ? queryFirst(post, ['#owner #channel-name a', 'ytd-channel-name a'])
    : queryFirst(post, [
      '#channel-name a',
      'a[href^="/@"]',
      'a[href^="/channel/"]',
    ]);
  if (!link) return author;

  author.name = textOf(link);
  author.handle = handleOf(link);
  return author;
}

/**
 * The video title doubles as the post text; the description is not post text.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  return getTitle(post);
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  if (!post) return [];

  if (isWatch(post)) {
    const video = queryFirst(post, ['video[poster]']);
    const poster = toAbsoluteUrl(video?.getAttribute('poster'));
    const src = poster !== '' ? poster : maxresThumbnail(watchVideoId(post));
    return src === '' ? [] : [{ src, alt: '', type: 'image' }];
  }

  const image = queryFirst(post, ['a#thumbnail img[src]']);
  if (!image) return [];
  const src = toAbsoluteUrl(image.getAttribute('src'));
  if (src === '') return [];
  return [{ src, alt: image.getAttribute('alt') ?? '', type: 'image' }];
}

/**
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  if (!post) return null;

  if (isWatch(post)) {
    return queryFirst(post, WATCH_MOUNT_SELECTORS);
  }

  const menu = queryFirst(post, ['#menu']);
  return menu ? menu.parentElement : null;
}

/**
 * What a YouTube screenshot means. The watch page is a whole application, so
 * the raw post (`ytd-watch-flexy`) would drag in the player, the "Up next"
 * sidebar and the comments; each of those is far taller than a post and each
 * carries many lazy images, so the capture used to run past its 8 s timeout
 * and fail. The video's own card — title, channel, action row and description —
 * is the part that reads as a post. The player is never preferred: the capture
 * filter drops `<video>`, so it would only be a blank rectangle; it stays as a
 * last fallback for a page with neither the card nor the primary column. And
 * `#primary` alone is not enough on a current watch page either, since it wraps
 * the player and the infinitely scrolling comments below the card.
 *
 * `ytd-watch-metadata` is the current card; older markup kept everything
 * directly under `#primary`, which is the next fallback. Feed cards capture
 * themselves.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getCaptureNode(post) {
  if (!post) return null;

  if (isWatch(post)) {
    const metadata = queryFirst(post, ['ytd-watch-metadata']);
    if (metadata) return metadata;
    const primary = queryFirst(post, ['#primary']);
    if (primary) return primary;
    return queryFirst(post, ['#player']) ?? post;
  }
  return post;
}

/**
 * @returns {'light'|'dark'}
 */
function getTheme() {
  return pageTheme();
}

/** @type {import('./index.js').SiteAdapter} */
export const youtube = {
  id: 'youtube',
  name: 'YouTube',
  hosts: ['youtube.com'],
  containerSelector: 'ytd-watch-flexy, #content, main',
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
    '#menu',
    '.ytp-chrome-bottom',
    '#movie_player ytp-controls',
    '.ytd-thumbnail-overlay',
  ],
};

registerSite(youtube);

export default youtube;
