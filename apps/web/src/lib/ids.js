/**
 * The names the app checks, in one place. Plain JS, so a script can import it without a build.
 */

/** A tool of the AI coach or a field: snake_case, at most 40. */
export const FIELD_NAME_RE = /^[a-z][a-z0-9_]{0,39}$/;

/**
 * The same rule for an <input pattern="...">: the browser anchors it and compiles it with the `v` flag, where a
 * bare `-` inside [...] is a syntax error that makes it ignore the pattern.
 * @param {RegExp} re
 */
export function inputPattern(re) {
  return re.source
    .replace(/^\^|\$$/g, '')
    .replace(/\[([^\]]*)\]/g, (_, body) => `[${body.replace(/(?<!\\)-$/, '\\-')}]`);
}
