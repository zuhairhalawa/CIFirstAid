/**
 * Almost everything CIFirstAid prints comes from places other people control: CI log output (a pull
 * request from a fork decides what its tests print), job and step names, run titles, and API error
 * messages (the host in a run URL is chosen by whoever wrote the URL).
 *
 * Two kinds of reader act on what is printed:
 * - A terminal. stripAnsi removes CSI and OSC sequences and most two-character ESC sequences while the
 *   log is parsed, but some still reach the output: ESC c (a full terminal reset) and ESC 7 / ESC 8,
 *   8-bit C1 controls such as U+009B (CSI) and U+009D (OSC), BEL, backspace, carriage return, Unicode
 *   bidirectional controls that reorder what the reader sees, and zero-width and other invisible format
 *   characters that hide text. Names, titles and API messages are not stripped at all.
 * - The GitHub Actions runner, when CIFirstAid runs inside a workflow step. The runner reads every line
 *   a step writes to stdout or stderr and runs it as a workflow command when, after leading whitespace,
 *   it starts with "::" ("::set-output name=x::y", "::add-mask::text", "::error::text",
 *   "::stop-commands::token") or when it contains "##[" anywhere (the legacy form,
 *   "##[set-output name=x;]y").
 *
 * These helpers make such characters visible as \uXXXX instead of letting them act. Tab is left alone:
 * it is harmless and common in logs. CIFirstAid never emits a workflow command itself.
 */

// C0 controls except tab, DEL, C1 controls, the line and paragraph separators, and every Unicode format
// character (general category Cf). Cf covers the Bidi_Control characters (U+061C, U+200E, U+200F,
// U+202A to U+202E, U+2066 to U+2069), the zero-width characters (U+200B to U+200D, U+2060, U+FEFF), the
// soft hyphen, the invisible operators and the tag characters U+E0001 to U+E007F. An emoji sequence joined
// with U+200D is therefore shown as its parts with \u200d between them. Variation selectors are not Cf and
// stay, so emoji such as the warning sign keep their form. Written as escapes on purpose: the raw
// characters are invisible in editors and diffs.
const UNSAFE_TEXT = /[\u0000-\u0008\u000a-\u001f\u007f-\u009f\u2028\u2029\p{Cf}]/gu;

// JSON.stringify already escapes U+0000 to U+001F. It leaves DEL, C1 controls, the separators and format
// characters raw, which a terminal still acts on when the JSON is printed.
const UNSAFE_IN_JSON = /[\u007f-\u009f\u2028\u2029\p{Cf}]/gu;

// The legacy workflow command prefix, matched anywhere in a line.
const LEGACY_COMMAND = /##\[/g;

// "::" at the start of a line, after whitespace (other than the line breaks themselves), invisible
// characters or this tool's own colour codes.
const COMMAND_AT_LINE_START = /(^|[\r\n])((?:[^\S\r\n]|[\u0085\p{Cf}]|\u001b\[[0-9;]*m)*)::/gu;

/** \uXXXX for each UTF-16 code unit, so a character outside the BMP becomes a surrogate pair that is still valid JSON. */
const visible = (c: string): string => {
  let out = '';
  for (let i = 0; i < c.length; i++) out += '\\u' + c.charCodeAt(i).toString(16).padStart(4, '0');
  return out;
};

/**
 * For one line of human-readable output, or a field inside one: replaces control, bidirectional and
 * invisible format characters with a visible \uXXXX form and defuses GitHub Actions workflow commands.
 */
export function sanitizeForTerminal(s: string): string {
  return neutralizeWorkflowCommands(s.replace(UNSAFE_TEXT, visible));
}

/**
 * For serialized JSON: escapes the characters JSON.stringify leaves raw, and the "[" of "##[". They can
 * only occur inside string values, and \uXXXX is valid JSON there, so the document still parses to exactly
 * the same data. A JSON document never has a line that starts with "::".
 */
export function escapeJsonForTerminal(json: string): string {
  return json.replace(UNSAFE_IN_JSON, visible).replace(LEGACY_COMMAND, '##\\u005b');
}

/**
 * For complete text output of any number of lines: makes sure the GitHub Actions runner finds no workflow
 * command in it. "##[" becomes "##[", and the first ":" of a line that starts with "::" (after
 * leading whitespace) becomes ":". Text without workflow commands is returned unchanged.
 */
export function neutralizeWorkflowCommands(text: string): string {
  return text.replace(LEGACY_COMMAND, '##\\u005b').replace(COMMAND_AT_LINE_START, '$1$2\\u003a:');
}
