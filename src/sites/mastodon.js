/**
 * Mastodon site adapter.
 *
 * Mastodon is federated: there is no hostname list. A page is recognised by its
 * status markup or, on older instances, its
 * `<meta name="generator" content="Mastodon …">` declaration, read from the
 * live document at match time. Posts are `.status` elements; a detailed
 * (permalink) page renders the focused post as `.detailed-status`. A boost is a
 * single `.status` of the boosted post with a `.status__prepend` sibling
 * *before* it, so there is no nested status to unwrap.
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

/**
 * A status, or the focused post of a detailed-status page. The current web
 * client renders statuses as `article._comp_status__root` (CSS modules); the
 * `.status`/`.detailed-status` names remain for the legacy markup.
 */
const STATUS_SELECTOR =
  'article[class*="_comp_status__root"], .status, .detailed-status';
/** The post body. */
const CONTENT_SELECTOR = [
  '._comp_status_content__text',
  '.status__content',
  '.detailed-status__content',
].join(', ');
/** The permalink anchor; `.status__relative-time` is the anchor itself. */
const PERMALINK_SELECTOR = [
  'a._comp_status_header__date',
  'a.status__relative-time',
  '.status__relative-time a',
  'a.detailed-status__datetime',
  '.detailed-status__datetime a',
].join(', ');
/** The actions row a share button may be mounted into. */
const ACTION_BAR_SELECTOR = [
  '._comp_status__actions',
  '.status__action-bar',
  '.detailed-status__action-bar',
].join(', ');
/**
 * Controls inside an action row. The row's last control is the anchor: it
 * places our button inside the row without depending on the page language.
 */
const ACTION_CONTROL_SELECTOR = 'button, [role="button"]';
/** The display-name block holds both the name and the `@acct` parts. */
const DISPLAY_NAME_SELECTOR = '.display-name';
/** The display-name text part (Mastodon renders it as `strong`/`bdi`). */
const DISPLAY_NAME_HTML_SELECTOR = '.display-name__html';
/** Some themes wrap the display name in a `bdi` instead. */
const DISPLAY_NAME_BDI_SELECTOR = '.display-name bdi';
/** The `@user@host` account part inside the display-name block. */
const ACCOUNT_PART_SELECTOR = '.display-name__account';
/** The current header exposes the `@user` handle as a separate line. */
const HANDLE_SELECTOR = '._comp_status_header__handle, .display-name__account';
/**
 * `.account__display-name` is account-page markup, not status markup. It is
 * kept only as a last-resort legacy fallback for pages that reuse it.
 */
const LEGACY_ACCOUNT_SELECTOR = '.account__display-name';
/** Post attachments. */
const MEDIA_SELECTOR = [
  '._comp_status__media img',
  '.media-gallery img',
  '.status__attachments img',
  '.detailed-status__attachments img',
].join(', ');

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
 * Whether `node` lives in `post`'s own subtree rather than a nested status.
 *
 * @param {Node} node
 * @param {Element|null|undefined} post
 * @returns {boolean}
 */
function isOwn(node, post) {
  return shadowClosest(node, STATUS_SELECTOR) === post;
}

/**
 * First match for `selector` belonging to `post` itself.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element|null}
 */
function ownQuery(post, selector) {
  return safeQueryAll(post, selector).find((node) => isOwn(node, post)) ?? null;
}

/**
 * `post`'s own matches for `selector`, excluding nested statuses.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element[]}
 */
function ownQueryAll(post, selector) {
  return safeQueryAll(post, selector).filter((node) => isOwn(node, post));
}

/**
 * Normalise a handle label to a single `@user` or `@user@host` token.
 *
 * @param {unknown} value
 * @returns {string}
 */
function normalizeHandle(value) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (text === '') return '';
  const candidate = text.startsWith('@') ? text : `@${text}`;
  const token = candidate.match(/@[^\s@]+(?:@[^\s@]+)?/);
  return token ? token[0] : candidate;
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost statuses in discovery order
 */
function findPosts(root) {
  const candidates = shadowQueryAll(root, STATUS_SELECTOR);
  // Boosts are siblings now, so no status nests another. Keeping the
  // outermost filter is harmless and still guards older markup.
  return candidates.filter((status) => !candidates.some(
    (other) => other !== status && other.contains(status),
  ));
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, STATUS_SELECTOR);
}

/**
 * The status permalink, from the relative-time anchor (or the detailed
 * status datetime anchor). Relative `/@acct/id` hrefs are resolved against the
 * current page.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  const link = ownQuery(post, PERMALINK_SELECTOR);
  return link ? toAbsoluteUrl(link.getAttribute('href')) : '';
}

/**
 * @returns {string} Mastodon has no per-post title.
 */
function getTitle() {
  return '';
}

/**
 * The display name and the account handle as separate values.
 *
 * `.status__display-name .display-name` contains both parts: the display-name
 * element and `.display-name__account`. A combined "Ann @ann" string is never
 * returned as `name`, and the handle is never dropped when the account part is
 * present.
 *
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  const container = ownQuery(post, DISPLAY_NAME_SELECTOR);
  const accountText = textOf(ownQuery(post, ACCOUNT_PART_SELECTOR));

  const nameNode = ownQuery(post, DISPLAY_NAME_HTML_SELECTOR)
    ?? ownQuery(post, DISPLAY_NAME_BDI_SELECTOR)
    ?? container;
  let name = textOf(nameNode);
  if (accountText !== '' && name.includes(accountText)) {
    name = name.replace(accountText, '').trim();
  }

  let handle = normalizeHandle(accountText);
  if (handle === '') handle = normalizeHandle(textOf(ownQuery(post, HANDLE_SELECTOR)));
  if (handle === '' && container) {
    // Defensive split: some themes omit the account part element.
    const combined = textOf(container);
    const at = combined.indexOf('@');
    if (at >= 0) handle = normalizeHandle(combined.slice(at));
  }
  if (handle === '') {
    handle = normalizeHandle(textOf(ownQuery(post, LEGACY_ACCOUNT_SELECTOR)));
  }

  return { name, handle };
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  const nodes = ownQueryAll(post, CONTENT_SELECTOR);
  // A detailed-status wrapper and the status content inside it can both match;
  // keep the innermost nodes so their text is not counted twice.
  const contents = nodes
    .filter((node) => !nodes.some((other) => other !== node && node.contains(other)))
    .map((content) => textOf(content))
    .filter((text) => text !== '');
  return contents.join(' ');
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  const seen = new Set();
  for (const image of ownQueryAll(post, MEDIA_SELECTOR)) {
    const src = toAbsoluteUrl(image.getAttribute('src'));
    if (src === '' || seen.has(src)) continue;

    seen.add(src);
    media.push({ src, alt: image.getAttribute('alt') ?? '', type: 'image' });
  }
  return media;
}

/**
 * The last control of the post's action row. Mounting after it puts the button
 * inside the row; returning the row itself would place the button outside it.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  const bar = ownQuery(post, ACTION_BAR_SELECTOR);
  if (!bar) return null;
  const controls = safeQueryAll(bar, ACTION_CONTROL_SELECTOR)
    .filter((control) => isOwn(control, post));
  return controls.length > 0 ? controls[controls.length - 1] : bar;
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

/**
 * Whether this page is rendered by Mastodon: current status markup or the
 * React mount shell first, then the generator meta used by older instances.
 *
 * The current client renders statuses on the client, so at `document_idle` the
 * only Mastodon-specific node may be the `<div id="mastodon">` root; its status
 * markup appears later and is picked up by the container observer.
 *
 * The document is inspected at call time, and a missing DOM (an early import or
 * a sandboxed context) is simply "not Mastodon". `loc` is accepted for
 * signature parity with the adapter typedef; the DOM and the generator meta are
 * authoritative even on a federated hostname.
 *
 * @param {Location} [loc]
 * @returns {boolean}
 */
export function match(loc) {
  try {
    if (typeof document === 'undefined' || !document) return false;

    // Current instances render a React client that no longer ships the
    // generator meta; recognise its status markup or client mount directly.
    const marker = document.querySelector(
      'article[class*="_comp_status__root"], .detailed-status, .status__action-bar, .status__content, #mastodon',
    );
    if (marker) return true;

    const meta = document.querySelector('meta[name="generator"]');
    if (!meta) return false;
    const content = meta.getAttribute('content') ?? meta.content ?? '';
    return typeof content === 'string' && content.toLowerCase().includes('mastodon');
  } catch {
    return false;
  }
}

/** @type {import('./index.js').SiteAdapter} */
export const mastodon = {
  id: 'mastodon',
  name: 'Mastodon',
  hosts: [],
  match,
  containerSelector: '.column main, main, #mastodon',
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
  // Hide the thread line and poll chrome only. `.status__prepend` sits outside
  // the captured `.status`, and a bare `[class*="poll"]` would remove the whole
  // poll, so only its footer/actions are hidden.
  hideDuringCapture: [
    '.status__line',
    '.poll__footer',
    '.poll__actions',
  ],
};

registerSite(mastodon);

export default mastodon;
