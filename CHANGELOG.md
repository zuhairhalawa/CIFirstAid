# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-16

Security release: upgrade from 0.1.0. No change to commands, options, exit codes or the JSON schema.

### Security

- Fixes [GHSA-mh4w-2cxq-xwhv](https://github.com/zuhairhalawa/CIFirstAid/security/advisories/GHSA-mh4w-2cxq-xwhv)
  (medium): control sequences and GitHub Actions workflow commands from CI logs and run metadata reached the output.
  Affects 0.1.0.
- Control characters, Unicode bidirectional controls and invisible format characters that come from logs, workflow,
  job and step names, run titles or API error messages are shown as `\uXXXX` in the text report and in error messages
  instead of being sent to the terminal. Before, `ESC c` (full terminal reset), `ESC 7`/`ESC 8`, 8-bit C1 controls
  such as U+009B (CSI) and U+009D (OSC), BEL, backspace, bidirectional overrides and zero-width characters could reach
  the terminal from logs, and names, titles and API messages were not filtered at all, so they could carry any escape
  sequence (OSC 8 hyperlinks, OSC 52 clipboard writes, window titles, cursor movement) and line breaks. JSON output
  escapes DEL, C1, separator and format characters, which `JSON.stringify` leaves raw; the parsed data is unchanged.
- When CIFirstAid runs in a GitHub Actions step, its output can no longer issue workflow commands to the runner. Before,
  a workflow name or run URL starting with `::`, a name containing a line break followed by `::`, or `##[` anywhere in
  a log line, name, title or API message (text, JSON and error output) could make the runner run commands such as
  `set-output`, `add-mask`, `error` or `stop-commands` in that step. `##[` is now written as `##\u005b`, and a line
  that starts with `::` gets its first colon as `\u003a`.

### Added

- `sanitizeForTerminal`, `escapeJsonForTerminal` and `neutralizeWorkflowCommands` are exported for programmatic use.
- `npm run coverage` (vitest with the v8 provider). Coverage is reported in CI, not gated.
- CI also runs on Node.js 26 and runs `npm audit`; CodeQL and OpenSSF Scorecard workflows; Dependabot updates for npm
  and GitHub Actions. Workflow actions are pinned to commit SHAs.
- A release workflow that stages the package on npm through trusted publishing, with provenance. It is switched off
  until a maintainer enables it (see `docs/RELEASING.md`).
- `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CITATION.cff`, this changelog, and a contribution process and testing policy in
  `CONTRIBUTING.md`.

### Changed

- The README shows an animated demo and a text transcript of a real diagnosis.

## [0.1.0] - 2026-10-26

First release, published to npm as
[`@zuhairhalawa/ci-first-aid@0.1.0`](https://www.npmjs.com/package/@zuhairhalawa/ci-first-aid/v/0.1.0) from commit
`b75ba0d`. No Git tag or GitHub release was created at the time.

### Added

- `ci-first-aid analyze <file|->`: offline diagnosis of a saved log or stdin. Handles GitHub Actions markers and
  timestamps, ANSI codes, BOMs, CRLF/LF/bare-CR line endings, Docker BuildKit prefixes and UTF-16 files. Oversized
  input keeps the last 2,000,000 lines.
- `ci-first-aid run <id|url>`: fetches a run's failed jobs and their logs with `GET` requests only, analyzes them
  concurrently and picks the strongest root cause. Supports re-run attempts, `--job`, `--max-jobs`,
  `--include-cancelled` and GitHub Enterprise hosts, and falls back to check-run annotations when a log has expired.
  Logs over 64 MiB keep the tail.
- Detectors for TypeScript, npm/pnpm/yarn, Node.js, test runners (Jest, Vitest, Mocha, `node:test`/TAP), ESLint and
  Prettier, Python, missing tools and environment variables, permissions and authentication, Actions configuration,
  Docker, network, and resource limits, with a fallback to runner-flagged `##[error]` lines.
- Root-cause ranking with `high`/`medium`/`low` confidence, line-numbered evidence and best-effort secret redaction.
- `--json` output with `schemaVersion: 1`; exit codes 0 (diagnosis produced), 1 (runtime problem) and 2 (usage error).
- Token handling: `GH_TOKEN`/`GITHUB_TOKEN` for github.com only, `GH_ENTERPRISE_TOKEN`/`GITHUB_ENTERPRISE_TOKEN` for
  other hosts, then `gh auth token`. A github.com token is never sent to another host, host names are validated, and
  the token is not sent to the log storage host after the redirect.
