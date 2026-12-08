/**
 * TikTok adapter.
 *
 * Handles a video page (`[data-e2e="browse-video"]`) and feed/recommend cards
 * (`[data-e2e="recommend-list-item-container"]`). The post text is the video
 * description; media is the video poster or the card's cover image. Every
 * method is total: a missing post or a hostile DOM yields the documented safe
 * default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  lightQueryAll as shadowQueryAll,
  textOf,
  trimText,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

const VIDEO_SELECTOR = '[data-e2e="browse-video"]';
const CARD_SELECTOR = '[data-e2e="recommend-list-item-container"]';
const POST_SELECTOR = `${VIDEO_SELECTOR}, ${CARD_SELECTOR}`;
/** A video page's permalink lives in a canonical link. */
const CANONICAL_SELECTOR = 'link[rel="canonical"][href]';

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
function isVideo(post) {
  try {
    return !!post && post.nodeType === 1 && post.matches(VIDEO_SELECTOR);
  } catch {
    return false;
  }
}

/**
 * Strip a leading `@` and collapse whitespace.
 *
 * @param {unknown} value
 * @returns {string}
 */
function cleanHandle(value) {
  return trimText(value, 0).replace(/^@+/, '');
}

/**
 * Handle from a `/@user/...`-style href, without the leading `@`.
 *
 * @param {Element|null|undefined} link
 * @returns {string}
 */
function handleOf(link) {
  if (!link || typeof link.getAttribute !== 'function') return '';
  const href = link.getAttribute('href') ?? '';
  const match = href.match(/(?:^|\/)@([^/?#]+)/);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} the video container when present, else the feed cards
 */
function findPosts(root) {
  const videos = shadowQueryAll(root, VIDEO_SELECTOR);
  const candidates = videos.length > 0 ? videos : shadowQueryAll(root, CARD_SELECTOR);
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

  const canonical = queryFirst(post, [CANONICAL_SELECTOR])
    ?? (isVideo(post) ? queryFirst(globalThis.document ?? null, [CANONICAL_SELECTOR]) : null);
  if (canonical) {
    const url = toAbsoluteUrl(canonical.getAttribute('href'));
    if (url !== '') return url;
  }

  const link = queryFirst(post, ['a[href*="/video/"]']);
  return link ? toAbsoluteUrl(link.getAttribute('href')) : '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  if (!post) return '';

  const description = queryFirst(post, ['[data-e2e="browse-video-desc"]']);
  const text = textOf(description);
  if (text !== '') return text;
  if (isVideo(post)) return '';

  const image = queryFirst(post, ['img[alt]']);
  return image ? trimText(image.getAttribute('alt') ?? '', 0) : '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  const text = getText(post);
  if (text !== '') return text;
  return getAuthor(post).name;
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  const author = { name: '', handle: '' };
  if (!post) return author;

  const node = queryFirst(post, ['[data-e2e="browse-username"]', 'a[href^="/@"]']);
  if (!node) return author;

  const text = cleanHandle(textOf(node));
  const handle = handleOf(node);
  author.name = text !== '' ? text : handle;
  author.handle = handle !== '' ? handle : text;
  return author;
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  if (!post) return [];

  const video = queryFirst(post, ['video[poster]']);
  const image = video ? null : queryFirst(post, ['img[src]']);
  const src = toAbsoluteUrl(video?.getAttribute('poster') ?? image?.getAttribute('src') ?? '');
  if (src === '') return [];
  return [{ src, alt: image?.getAttribute('alt') ?? '', type: 'image' }];
}

/**
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  if (!post) return null;

  const shareBar = queryFirst(post, ['[data-e2e="share-bar"]']);
  if (shareBar && shareBar.parentElement) return shareBar.parentElement;
  return queryFirst(post, ['[data-e2e="action-bar"]']);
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
export const tiktok = {
  id: 'tiktok',
  name: 'TikTok',
  hosts: ['tiktok.com'],
  containerSelector: 'main, [data-e2e="recommend-list"]',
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
    '[data-e2e="browse-video-controls"]',
    '[class*="DivVideoControlContainer"]',
    '[class*="DivActionBar"]',
  ],
};

registerSite(tiktok);

export default tiktok;
