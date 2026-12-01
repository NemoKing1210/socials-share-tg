import { Codes, createLogger } from './logger/index.js';

const log = createLogger('bus');

/**
 * Minimal pub/sub bus used to notify features about settings changes and
 * other global events.
 */
const listeners = new Map();

/**
 * Subscribe to an event. The returned function removes this exact listener.
 *
 * @param {string} event
 * @param {(payload: unknown) => void} fn
 * @returns {() => void}
 */
export function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(fn);
  return () => off(event, fn);
}

/**
 * @param {string} event
 * @param {(payload: unknown) => void} fn
 */
export function off(event, fn) {
  listeners.get(event)?.delete(fn);
}

/**
 * Deliver a payload to every current listener. Listener failures are
 * isolated through the logger so one broken subscriber never blocks the rest.
 *
 * @param {string} event
 * @param {unknown} payload
 */
export function emit(event, payload) {
  const set = listeners.get(event);
  if (!set) return;
  for (const fn of [...set]) {
    try {
      fn(payload);
    } catch (error) {
      log.error(Codes.BUS_LISTENER, `listener for "${event}" failed`, { event, error });
    }
  }
}
