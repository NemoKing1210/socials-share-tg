/**
 * Turn arbitrary diagnostic details into JSON-safe data.
 *
 * The logger must never retain a live DOM node, a huge object graph or a
 * cycle, and must never throw while the page is already failing.
 */

/** Longest string kept from a detail value. */
const MAX_STRING_LENGTH = 2000;
/** Most items kept from an array or object. */
const MAX_ITEMS = 50;
/** Default nesting depth kept from an object. */
const MAX_DEPTH = 4;

/** Keys whose values are replaced before anything leaves the logger. */
const SENSITIVE_KEYS = new Set(['token', 'password', 'authorization', 'cookie', 'secret']);

/**
 * Any object carrying a numeric `nodeType` is treated as a DOM node. The
 * check is deliberately loose so jsdom, a real document and a detached node
 * all match without depending on a global `Node` constructor.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
function isDomNode(value) {
  return value !== null && typeof value === 'object' && typeof value.nodeType === 'number';
}

/**
 * @param {{ nodeType: number }} node
 * @returns {string}
 */
function describeNode(node) {
  if (node.nodeType === 1) return '[Element]';
  if (node.nodeType === 3) return '[Text]';
  return '[Node]';
}

/**
 * Keep an error useful after it leaves the logger without retaining the live
 * object or its (possibly huge) own properties.
 *
 * @param {Error} error
 * @param {number} depth
 * @returns {{ name: unknown, message: unknown, stack: unknown }}
 */
function sanitizeError(error, depth) {
  return {
    name: sanitize(error.name, depth),
    message: sanitize(error.message, depth),
    stack: sanitize(error.stack, depth),
  };
}

/**
 * JSON-safe copy of a value: strings truncated, collections capped, DOM nodes
 * described, cycles and unreadable getters marked. Never throws.
 *
 * @param {unknown} value
 * @param {number} [depth] remaining nesting depth
 * @param {WeakSet<object>} [seen] objects on the current recursion path
 * @returns {unknown}
 */
export function sanitize(value, depth = MAX_DEPTH, seen = new WeakSet()) {
  try {
    if (value === null || value === undefined) return value;
    const type = typeof value;
    if (type === 'string') {
      return value.length > MAX_STRING_LENGTH ? value.slice(0, MAX_STRING_LENGTH) : value;
    }
    if (type === 'number' || type === 'boolean') return value;
    if (type === 'bigint' || type === 'symbol') return String(value);
    if (type === 'function') return '[Function]';
    if (isDomNode(value)) return describeNode(value);
    if (value instanceof Error) return sanitizeError(value, depth);
    if (seen.has(value)) return '[Circular]';
    if (depth <= 0) return Array.isArray(value) ? '[Array]' : '[Object]';

    seen.add(value);
    try {
      if (Array.isArray(value)) {
        return value.slice(0, MAX_ITEMS).map((item) => sanitize(item, depth - 1, seen));
      }
      const result = {};
      for (const key of Object.keys(value).slice(0, MAX_ITEMS)) {
        if (SENSITIVE_KEYS.has(key.toLowerCase())) {
          result[key] = '[redacted]';
          continue;
        }
        try {
          result[key] = sanitize(value[key], depth - 1, seen);
        } catch {
          result[key] = '[Unreadable]';
        }
      }
      return result;
    } finally {
      seen.delete(value);
    }
  } catch {
    return '[Unserializable]';
  }
}
