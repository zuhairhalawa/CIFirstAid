# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Security

- Control characters and Unicode bidirectional overrides that come from logs, workflow, job and step names, run titles
  or API error messages are shown as `\uXXXX` in the text report and in error messages instead of being sent to the
  terminal. Before, `ESC c` (full terminal reset), `ESC 7`/`ESC 8`, 8-bit C1 controls such as U+009B, BEL, backspace
  and bidirectional overrides could reach the terminal, and names, titles and API messages were not filtered at all.
  JSON output escapes DEL, C1 and bidirectional characters, which `JSON.stringify` leaves raw; the parsed data is
  unchanged.

### Added

- `sanitizeForTerminal` and `escapeJsonForTerminal` are exported for programmatic use.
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
