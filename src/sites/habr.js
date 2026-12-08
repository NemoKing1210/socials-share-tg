/**
 * Habr site adapter.
 *
 * Covers both surfaces: feed cards (`article.tm-articles-list__item`) and the
 * article page, whose root is `article.tm-article-presenter__content` (the
 * older `.tm-article-body` markup is kept as a fallback). Permalinks come from
 * the title link on feed cards and from the canonical `<link>` on article
 * pages.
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

/** A card in a feed or hub listing. */
const LIST_ITEM_SELECTOR = 'article.tm-articles-list__item';
/** Article page root on live markup. */
const ARTICLE_ROOT_SELECTOR = 'article.tm-article-presenter__content';
/** Legacy article body wrapper; only the discovery fallback uses it. */
const LEGACY_BODY_SELECTOR = '.tm-article-body';
/** Body containers: full article page and feed snippet. */
const BODY_SELECTOR =
  '.article-formatted-body, .article-body, #post-content-body';
/**
 * Media containers inside a feed card or an article body. The feed `.lead`
 * holds the card image (and the snippet body), while the article page keeps
 * its images in `.article-body` / `.article-formatted-body`.
 */
const MEDIA_SCOPE_SELECTOR = `${BODY_SELECTOR}, .lead, .tm-article-snippet__media, .tm-article-snippet__image`;
/** Sources that are profile chrome, not post media. */
const AVATAR_SOURCE = /\/(?:avatars?|userpics?)\//i;
/** Title element, shared by cards and article pages. */
const TITLE_SELECTOR = '.tm-title';
/** Author name element. */
const AUTHOR_SELECTOR = '.tm-user-info__username';
/** Article text: full body on the page, snippet body on a feed card. */
const TEXT_SELECTOR = BODY_SELECTOR;
/** Real in-post action areas on an article page. */
const CONTROLS_SELECTOR =
  '.tm-article-controls, .tm-article-buttons, .article-controls, .tm-article-presenter__header .tm-data-icons, .tm-article-presenter__header .sharing, .tm-article-presenter__header .bookmarks-button';
/** Footer/action row on a feed card. */
const FEED_FOOTER_SELECTOR = '.tm-articles-list__item-footer, .tm-data-icons';

/** The current page href, or undefined outside a DOM. */
function currentHref() {
  try {
    const href = globalThis.location?.href;
    if (typeof href === 'string' && href !== '') return href;
  } catch {
    /* location can be unavailable in a sandboxed context */
  }
  return undefined;
}

/**
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element|null}
 */
function query(post, selector) {
  try {
    if (!post || typeof post.querySelector !== 'function') return null;
    return post.querySelector(selector);
  } catch {
    return null;
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {Document|null}
 */
function documentOf(post) {
  try {
    return post?.ownerDocument ?? globalThis.document ?? null;
  } catch {
    return null;
  }
}

/**
 * The article page root: the `article` wrapping `.tm-article-body`, or the
 * body container itself when no article element wraps it.
 *
 * @param {Element} body
 * @returns {Element}
 */
function articleRootOf(body) {
  return shadowClosest(body, 'article') ?? body;
}

/**
 * @param {Element|null|undefined} node
 * @param {string} selector
 * @returns {boolean}
 */
function matches(node, selector) {
  try {
    return Boolean(node) && typeof node.matches === 'function' && node.matches(selector);
  } catch {
    return false;
  }
}

/**
 * Drop nested matches so a post that contains another post is listed once.
 *
 * @param {Element[]} elements
 * @returns {Element[]}
 */
function outermost(elements) {
  return elements.filter(
    (element) => !elements.some(
      (other) => other !== element && other.contains(element),
    ),
  );
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} feed cards, else the article page root(s)
 */
function findPosts(root) {
  const articles = outermost(shadowQueryAll(root, ARTICLE_ROOT_SELECTOR));
  if (articles.length > 0) return articles;

  const items = outermost(shadowQueryAll(root, LIST_ITEM_SELECTOR));
  if (items.length > 0) return items;

  const legacy = shadowQueryAll(root, LEGACY_BODY_SELECTOR)[0];
  return legacy ? [articleRootOf(legacy)] : [];
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  const item = shadowClosest(node, LIST_ITEM_SELECTOR);
  if (item) return item;

  const article = shadowClosest(node, ARTICLE_ROOT_SELECTOR);
  if (article) return article;

  const legacyBody = shadowClosest(node, LEGACY_BODY_SELECTOR);
  if (legacyBody) return articleRootOf(legacyBody);

  return shadowClosest(node, 'article, .tm-article-page');
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    if (!post || typeof post.querySelector !== 'function') return '';
    const base = currentHref();

    let isList = false;
    try {
      isList = typeof post.matches === 'function' && post.matches(LIST_ITEM_SELECTOR);
    } catch {
      isList = false;
    }

    if (isList) {
      const link = post.querySelector(`${TITLE_SELECTOR} a[href]`)
        ?? post.querySelector('a[href]');
      return toAbsoluteUrl(link?.getAttribute('href'), base);
    }

    const canonical = documentOf(post)?.querySelector?.('link[rel="canonical"][href]');
    const canonicalUrl = toAbsoluteUrl(canonical?.getAttribute('href'), base);
    if (canonicalUrl !== '') return canonicalUrl;

    const titleLink = post.querySelector(`${TITLE_SELECTOR} a[href]`)
      ?? post.querySelector('a[href]');
    return toAbsoluteUrl(titleLink?.getAttribute('href'), base);
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  return textOf(query(post, TITLE_SELECTOR));
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  return { name: textOf(query(post, AUTHOR_SELECTOR)), handle: '' };
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  return textOf(query(post, TEXT_SELECTOR));
}

/**
 * Images inside the article body (or the feed media container), made absolute
 * and deduplicated. Avatar and userpic sources are never post media.
 *
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  try {
    const scope = query(post, MEDIA_SCOPE_SELECTOR);
    if (!scope) return media;

    const base = currentHref();
    const seen = new Set();
    for (const image of shadowQueryAll(scope, 'img[src]')) {
      const src = toAbsoluteUrl(image.getAttribute('src'), base);
      if (src === '' || AVATAR_SOURCE.test(src) || seen.has(src)) continue;
      seen.add(src);
      media.push({ src, alt: image.getAttribute('alt') ?? '', type: 'image' });
    }
  } catch {
    /* keep whatever was collected before the hostile node */
  }
  return media;
}

/**
 * Mount the button in an in-post action area. Feed cards expose their footer
 * row; article pages expose controls when present, else their last child
 * region. A document-level footer is never used.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  try {
    if (!post || post.nodeType !== 1) return null;

    if (matches(post, LIST_ITEM_SELECTOR)) {
      return query(post, FEED_FOOTER_SELECTOR)
        ?? query(post, 'footer')
        ?? post;
    }

    return query(post, CONTROLS_SELECTOR)
      ?? query(post, 'footer')
      ?? post.lastElementChild
      ?? post;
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
export const habr = {
  id: 'habr',
  name: 'Habr',
  hosts: ['habr.com'],
  containerSelector: 'main, #layout, .tm-page',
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
  hideDuringCapture: ['.tm-article-ad', '.tm-svg-img', '[class*="promo"]'],
};

registerSite(habr);

export default habr;
