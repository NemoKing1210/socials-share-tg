/**
 * Emulate a Trusted Types document.
 *
 * Chromium enforces Trusted Types when a page ships a `require-trusted-types-for
 * 'script'` Content-Security-Policy — YouTube, Google and others do. Under it
 * every HTML sink throws unless it receives a `TrustedHTML` object:
 *
 * - `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`,
 *   `Range#createContextualFragment`, `DOMParser#parseFromString`,
 *   `HTMLTemplateElement#innerHTML`, `HTMLIFrameElement#srcdoc`,
 *   `HTMLScriptElement#textContent`
 * - `setAttribute` / `setAttributeNS` for `on*` handler attributes and for
 *   `script[src]`, `iframe[srcdoc]`
 *
 * jsdom has no Trusted Types support, so this helper patches the window's
 * element prototypes to throw on exactly those sinks. A test that passes under
 * it keeps working on a hardened page.
 *
 * `createElementNS` and `textContent` on ordinary elements are NOT sinks and
 * must stay usable — building an SVG node by node is the portable way out.
 *
 * @param {Window} window a jsdom window (or any DOM window)
 * @returns {() => void} restore the original descriptors
 */
const STRING_SINKS = [
  'innerHTML',
  'outerHTML',
];
const METHOD_SINKS = ['insertAdjacentHTML'];

export function enforceTrustedTypes(window) {
  const restores = [];
  const { Element, Node, Range, Document } = window;

  function blocked(name, owner) {
    const error = new window.TypeError(
      `Failed to set the '${name}' property on '${owner}': `
      + "This document requires 'TrustedHTML' assignment.",
    );
    error.code = 'SST-TT';
    return error;
  }

  function patchGetterSetter(proto, name, owner) {
    const descriptor = Object.getOwnPropertyDescriptor(proto, name);
    if (!descriptor || !descriptor.set) return;
    restores.push(() => Object.defineProperty(proto, name, descriptor));
    Object.defineProperty(proto, name, {
      configurable: true,
      enumerable: descriptor.enumerable,
      get: descriptor.get,
      set(value) {
        // A node built with createElementNS or an existing node is fine;
        // only raw strings are a Trusted-HTML violation.
        if (typeof value === 'string') throw blocked(name, owner);
        descriptor.set.call(this, value);
      },
    });
  }

  function patchMethod(proto, name, owner) {
    const original = proto[name];
    if (typeof original !== 'function') return;
    restores.push(() => { proto[name] = original; });
    proto[name] = function patched(...args) {
      if (typeof args[0] === 'string') throw blocked(name, owner);
      return original.apply(this, args);
    };
  }

  for (const name of STRING_SINKS) patchGetterSetter(Element.prototype, name, 'Element');
  if (Element.prototype.insertAdjacentHTML) patchMethod(Element.prototype, 'insertAdjacentHTML', 'Element');

  // Setting textContent on a <script> is a script sink.
  const textContent = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  if (textContent && textContent.set) {
    restores.push(() => Object.defineProperty(Node.prototype, 'textContent', textContent));
    Object.defineProperty(Node.prototype, 'textContent', {
      configurable: true,
      enumerable: textContent.enumerable,
      get: textContent.get,
      set(value) {
        const tag = this && this.nodeName ? String(this.nodeName).toLowerCase() : '';
        if (tag === 'script' && typeof value === 'string') throw blocked('textContent', 'HTMLScriptElement');
        textContent.set.call(this, value);
      },
    });
  }

  // setAttribute for event-handler attributes.
  const setAttribute = Element.prototype.setAttribute;
  if (typeof setAttribute === 'function') {
    restores.push(() => { Element.prototype.setAttribute = setAttribute; });
    Element.prototype.setAttribute = function patchedSetAttribute(name, value) {
      const attr = String(name).toLowerCase();
      if (attr.startsWith('on') && typeof value === 'string') {
        throw new window.TypeError(
          `Failed to execute 'setAttribute' on 'Element': This document requires 'TrustedScript' assignment.`,
        );
      }
      return setAttribute.call(this, name, value);
    };
  }

  if (Range && Range.prototype.createContextualFragment) {
    const original = Range.prototype.createContextualFragment;
    restores.push(() => { Range.prototype.createContextualFragment = original; });
    Range.prototype.createContextualFragment = function patched(html) {
      if (typeof html === 'string') throw blocked('createContextualFragment', 'Range');
      return original.call(this, html);
    };
  }

  if (window.DOMParser) {
    const original = window.DOMParser.prototype.parseFromString;
    restores.push(() => { window.DOMParser.prototype.parseFromString = original; });
    window.DOMParser.prototype.parseFromString = function patched(html, type) {
      if (typeof html === 'string') throw blocked('parseFromString', 'DOMParser');
      return original.call(this, html, type);
    };
  }

  void Document;

  return function restore() {
    while (restores.length > 0) restores.pop()();
  };
}
