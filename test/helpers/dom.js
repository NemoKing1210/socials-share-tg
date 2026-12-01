import { JSDOM } from 'jsdom';

/**
 * Globals a jsdom window replaces for a test. `Element` and `Event` are
 * included because the DOM utilities duck-type against them, and `history`
 * because the navigation watcher patches its methods.
 */
const GLOBALS = [
  'window',
  'document',
  'navigator',
  'location',
  'history',
  'HTMLElement',
  'Element',
  'Node',
  'Event',
  'CustomEvent',
  'MutationObserver',
  'getComputedStyle',
];

function define(name, value) {
  // `navigator` is a getter-only global on modern Node, so plain assignment
  // is not enough; redefine the own property instead.
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
    enumerable: true,
  });
}

/**
 * Install an existing window as the test's global environment.
 *
 * The previous globals (and their property descriptors) are snapshotted so
 * `cleanup()` restores the process exactly as it was found. Shared by
 * `installDom` and the fixture loader so both use one mechanism.
 *
 * @param {Window} window
 * @returns {{ window: Window, document: Document, cleanup: () => void }}
 */
export function installWindow(window) {
  if (!window) throw new TypeError('installWindow requires a window');
  const snapshot = new Map(GLOBALS.map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ]));

  const values = {
    window,
    document: window.document,
    navigator: window.navigator,
    location: window.location,
    history: window.history,
    HTMLElement: window.HTMLElement,
    Element: window.Element,
    Node: window.Node,
    Event: window.Event,
    CustomEvent: window.CustomEvent,
    MutationObserver: window.MutationObserver,
    getComputedStyle:
      typeof window.getComputedStyle === 'function'
        ? window.getComputedStyle.bind(window)
        : undefined,
  };

  for (const name of GLOBALS) define(name, values[name]);

  let cleaned = false;
  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    for (const [name, descriptor] of snapshot) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
    try {
      window.close();
    } catch {
      /* jsdom may already be closed */
    }
  }

  return { window, document: window.document, cleanup };
}

/**
 * Install a fresh jsdom window as the test's global environment.
 *
 * Tests that load browser modules must call this before the module's functions
 * touch the DOM; the modules themselves only read globals at call time.
 *
 * @param {string} [html]
 * @param {{ url?: string }} [options]
 * @returns {{ window: Window, document: Document, cleanup: () => void }}
 */
export function installDom(html = '', { url = 'https://example.com/' } = {}) {
  const dom = new JSDOM(html, { url, pretendToBeVisual: true });
  return installWindow(dom.window);
}
