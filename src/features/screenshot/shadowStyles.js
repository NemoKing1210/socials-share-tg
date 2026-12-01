/**
 * Collect the CSS an open shadow root relies on.
 *
 * A cloned post loses its shadow boundaries, so `<style>` text and the
 * serialised rules of `styleSheets` / `adoptedStyleSheets` are gathered into
 * one stylesheet that a rasteriser can inject alongside the clone. Every
 * lookup is defensive: page stylesheets can throw on access, and a broken
 * root must never break the capture.
 */
import { eachNode } from '../../utils/dom.js';

/**
 * Push the `cssText` of every rule in each sheet, skipping anything that
 * throws while being read.
 *
 * @param {CSSStyleSheet[]|ArrayLike<CSSStyleSheet>|null|undefined} sheets
 * @param {string[]} output
 */
function collectSheets(sheets, output) {
  if (!sheets) return;
  let length = 0;
  try {
    length = sheets.length >>> 0;
  } catch {
    return;
  }

  for (let index = 0; index < length; index += 1) {
    try {
      const sheet = sheets[index];
      if (!sheet) continue;
      const rules = sheet.cssRules;
      if (!rules) continue;
      const ruleCount = rules.length >>> 0;
      for (let ruleIndex = 0; ruleIndex < ruleCount; ruleIndex += 1) {
        try {
          const rule = rules[ruleIndex];
          if (rule && typeof rule.cssText === 'string') output.push(rule.cssText);
        } catch {
          /* skip an unreadable rule */
        }
      }
    } catch {
      /* skip a stylesheet whose cssRules throws */
    }
  }
}

/**
 * Return concatenated CSS from `<style>` elements and stylesheets inside every
 * open shadow root under `root`, including nested roots. Each root is visited
 * once. Returns `''` when there are none.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {string}
 */
export function collectShadowStyles(root) {
  const output = [];
  if (!root || typeof root.querySelectorAll !== 'function') return '';

  const visited = new WeakSet();

  /**
   * Collect one shadow root's CSS, then look for hosts nested inside it.
   *
   * @param {ShadowRoot} shadow
   */
  function collectRoot(shadow) {
    if (!shadow || visited.has(shadow)) return;
    visited.add(shadow);

    try {
      eachNode(shadow.querySelectorAll('style'), (style) => {
        try {
          const text = style.textContent;
          if (text) output.push(text);
        } catch {
          /* skip an unreadable style element */
        }
      });
    } catch {
      /* the root has no queryable style elements */
    }

    try {
      collectSheets(shadow.styleSheets, output);
    } catch {
      /* ignore */
    }
    try {
      collectSheets(shadow.adoptedStyleSheets, output);
    } catch {
      /* ignore */
    }

    visit(shadow);
  }

  /**
   * Walk every element in `scope`, collecting the shadow root of each host.
   *
   * @param {Document|Element|ShadowRoot} scope
   */
  function visit(scope) {
    let elements;
    try {
      elements = scope.querySelectorAll('*');
    } catch {
      return;
    }

    eachNode(elements, (element) => {
      let shadow = null;
      try {
        shadow = element.shadowRoot;
      } catch {
        return;
      }
      if (shadow) collectRoot(shadow);
    });
  }

  // A post that is itself a shadow host must contribute its own styles too.
  try {
    if (root.nodeType === 1 && root.shadowRoot) collectRoot(root.shadowRoot);
  } catch {
    /* ignore */
  }

  visit(root);
  return output.join('\n');
}
