/**
 * Almost everything CIFirstAid prints comes from places other people control: CI log output (a pull
 * request from a fork decides what its tests print), job and step names, run titles, and API error
 * messages (the host in a run URL is chosen by whoever wrote the URL).
 *
 * stripAnsi removes CSI and OSC sequences and most two-character ESC sequences while the log is
 * parsed, but some still reach the output: ESC c (a full terminal reset) and ESC 7 / ESC 8, 8-bit C1
 * controls such as U+009B (CSI) and U+009D (OSC), BEL, backspace, and Unicode bidirectional overrides
 * that reorder what the reader sees. Names, titles and API messages are not stripped at all. These
 * helpers make such characters visible as \uXXXX instead of letting them act. Tab is left alone: it
 * is harmless and common in logs.
 */

// C0 controls except tab, DEL, C1 controls, and every Unicode Bidi_Control character: the bidirectional
// marks (U+061C, U+200E, U+200F), embeddings, overrides and isolates. Written as escapes on purpose: the
// raw characters are invisible in editors and diffs.
const UNSAFE_TEXT = /[\u0000-\u0008\u000a-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

// JSON.stringify already escapes U+0000 to U+001F. It leaves DEL, C1 controls and bidirectional
// controls as raw characters, which a terminal still acts on when the JSON is printed.
const UNSAFE_IN_JSON = /[\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

const visible = (c: string): string => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0');

/** For one line of human-readable output: replaces control and bidirectional characters with a visible \uXXXX form. */
export function sanitizeForTerminal(s: string): string {
  return s.replace(UNSAFE_TEXT, visible);
}

/**
 * For serialized JSON: escapes the characters JSON.stringify leaves raw. They can only occur inside
 * string values, and \uXXXX is valid JSON there, so the document still parses to exactly the same data.
 */
export function escapeJsonForTerminal(json: string): string {
  return json.replace(UNSAFE_IN_JSON, visible);
}
