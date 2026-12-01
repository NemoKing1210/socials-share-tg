/**
 * Text helpers shared by the share payload builder and the settings preview.
 *
 * Both functions are total: non-string input, a hostile proxy or a value whose
 * `toString` throws all yield an empty string instead of propagating an error.
 */

/**
 * Collapse whitespace, trim, and cut `text` to at most `max` characters.
 *
 * Unlike `sites/helpers.js#trimText`, truncation adds no ellipsis: the result
 * is pasted into a Telegram deep link and sent as literal message text, so a
 * trailing `…` would travel with the post instead of marking the cut. The
 * Sharing preview uses this same rule, so what it shows is what gets sent.
 *
 * A non-positive or non-finite `max` only collapses and trims.
 *
 * @param {unknown} text
 * @param {number} max
 * @returns {string}
 */
export function trimShareText(text, max) {
  let collapsed;
  try {
    collapsed = (text == null ? '' : String(text)).replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
  if (Number.isFinite(max) && max > 0 && collapsed.length > max) {
    return collapsed.slice(0, max);
  }
  return collapsed;
}

/**
 * Replace `{token}` placeholders with values from `vars`.
 *
 * A token is substituted only when `vars` owns that key; anything else stays
 * literal, so a typo in a user template is visible instead of silently
 * vanishing. Every occurrence is replaced. `String()` conversion keeps
 * numeric values usable, and an empty string substitutes as an empty string
 * (present-but-empty differs from absent).
 *
 * Non-string templates and a `null`/`undefined` vars object yield `''`.
 * Never throws.
 *
 * @param {unknown} template
 * @param {Record<string, unknown>|null|undefined} vars
 * @returns {string}
 */
export function applyTemplate(template, vars) {
  if (typeof template !== 'string') return '';
  if (!vars || typeof vars !== 'object') return '';

  try {
    return template
      .split(/\{(\w+)\}/g)
      .map((part, index) => {
        // Odd positions are the captured token names.
        if (index % 2 === 0) return part;
        if (!Object.prototype.hasOwnProperty.call(vars, part)) return `{${part}}`;
        try {
          return String(vars[part]);
        } catch {
          return '';
        }
      })
      .join('');
  } catch {
    return '';
  }
}
