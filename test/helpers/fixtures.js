/**
 * Fixture loader for site-adapter tests.
 *
 * The fixture loader is the only test helper (and the only place in the test
 * suite) that reads files. Adapters never import it; tests get a jsdom page
 * built from `test/fixtures/<relativePath>.html` whose URL comes from an
 * optional first-line comment:
 *
 * ```html
 * <!-- fixture-url: https://example.com/post/1 -->
 * ```
 *
 * Paths resolve relative to this module, so tests may run from any cwd.
 */
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { installWindow } from './dom.js';

/** URL used when a fixture omits the `fixture-url` comment. */
const DEFAULT_URL = 'https://example.com/';

/** `<!-- fixture-url: https://… -->` on the first line. */
const FIXTURE_URL = /^\s*<!--\s*fixture-url:\s*(\S+?)\s*-->/i;

/**
 * Load a fixture and install its window as the test globals.
 *
 * @param {string} relativePath path under `test/fixtures/`, with or without
 *   the `.html` extension
 * @returns {{ window: Window, document: Document, cleanup: () => void }}
 */
export function loadFixture(relativePath) {
  const name = String(relativePath).replace(/\.html?$/i, '');
  const file = new URL(`../../test/fixtures/${name}.html`, import.meta.url);
  const html = readFileSync(file, 'utf8');

  const firstLine = html.split(/\r?\n/, 1)[0];
  const match = firstLine.match(FIXTURE_URL);
  const url = match ? match[1] : DEFAULT_URL;

  const dom = new JSDOM(html, { url, pretendToBeVisual: true });
  return installWindow(dom.window);
}
