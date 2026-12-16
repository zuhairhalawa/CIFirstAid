# Contributing

Bug reports, missed or wrong diagnoses, new detectors and pull requests are welcome. Everyone taking part is expected to
follow the [code of conduct](CODE_OF_CONDUCT.md).

## Reporting problems and proposing changes

- **Wrong or missing diagnosis, bugs, feature ideas:** open an issue at
  <https://github.com/zuhairhalawa/CIFirstAid/issues>. Include the command you ran, the output (or `--json`), and the
  smallest log excerpt that shows the problem. Remove anything private first, and never paste a real token.
- **Security problems in CIFirstAid itself:** do not open an issue. Follow [SECURITY.md](SECURITY.md).
- **Changes:** this project uses GitHub pull requests against `main`. For anything larger than a small fix or a single
  detector, open an issue first so the approach can be agreed before you write code.

## Setup

You need git and Node.js 20 or later.

```bash
npm ci
npm run typecheck
npm test
npm run build
```

| Script | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript check of `src/` and `test/` |
| `npm test` | Run the vitest suite |
| `npm run coverage` | Run the suite with v8 coverage; prints a table and writes `coverage/coverage-summary.json` |
| `npm run build` | Compile `src/` to `dist/` |
| `npm run verify:package` | Pack the project, install the tarball into a temporary project and run the installed executable (run `npm run build` first) |

## Adding a detector

1. Find a **real** log that shows the failure. Trim it to the relevant excerpt (keep the `##[group]Run ...` line and the final `##[error]` annotation so the failure window works) and save it under `test/fixtures/`. Strip anything private. Fixtures are stored byte-for-byte (`*.log -text` in `.gitattributes`).
2. Add a rule to the matching file in `src/detectors/`:
   - Single-signature failures: `patternRule({ id, category, score, patterns, title, explanation, suggestions })`.
   - Failures that need aggregation or structure (counts, stack frames, test names): write a `Detector` function (see `typescript.ts`, `tests.ts`, `python.ts`).
3. Register it in `src/detectors/index.ts` if you wrote a new export.
4. Add a test: the rule must pick the right `id` for a realistic log **and** you should add a negative test if the signature could appear in harmless output.

### Scoring guidance

- 85-95: an unambiguous signature that names the cause (`Resource not accessible by integration`).
- 65-84: strong but could be a consequence or have several causes.
- below 65: generic signatures (any `Error:` with a stack). These are demoted unless they sit next to a runner-flagged error.
- Use `kind: 'symptom'` for lines that only restate another failure (`ELIFECYCLE`) and `kind: 'wrapper'` for bare exit-code lines.
- `requireLevel: 'error'` restricts a rule to lines the runner marked `##[error]`; use it when the same text is a harmless warning elsewhere.

### Pitfalls

- Patterns run against output only: script echo, `##[group]`, `##[debug]`, `##[warning]` and `env:` dumps are removed first.
- Never use the `g` or `y` flag on a rule pattern.
- Avoid catastrophic backtracking; lines over 4000 characters are skipped, but keep patterns linear anyway.
- `[]]` in a JavaScript regex is an empty class, not a class containing `]`.

## Testing policy

- Every change to what CIFirstAid detects, ranks or prints needs a test in the same pull request: a new detector or
  rule, a scoring change, a change to normalization, output or exit status, and every wrong-diagnosis fix.
- A bug fix comes with a regression test that fails without the fix.
- Detector tests use a trimmed real log under `test/fixtures/` or a log built with `ghLog()` in `test/helpers.ts`. Add
  a negative test when a signature could appear in harmless output.
- Code that talks to GitHub is tested with an injected `fetch` and an injected credential lookup. Tests never use the
  network, a real token or a real `gh` process.
- Do not delete or weaken a test to make a change pass. If a test is wrong, say why in the pull request.

Coverage is measured (`npm run coverage`) and shown in the CI run summary. There is no coverage threshold; the number
is information, not a gate.

## Requirements for a pull request

- `npm run typecheck`, `npm test`, `npm run build` and `npm run verify:package` pass. CI runs them on Linux, macOS and
  Windows with Node.js 20, 22, 24 and 26, and also runs `npm audit` and CodeQL.
- One topic per pull request, with `README.md` and `CHANGELOG.md` updated when behaviour changes.
- Logs, names, titles and API responses are untrusted input: pass anything printed through the renderer, which makes
  control characters visible, and keep evidence redacted.
- No new runtime dependency, no telemetry and no non-`GET` request.

By contributing you agree that your contributions are licensed under the MIT License.

## Principles

- **Evidence first.** Every finding must show the log lines that justify it. No evidence, no finding.
- **Never claim more than the log shows.** Prefer a low-confidence "best lead" over a confident guess.
- **Read-only.** The GitHub client must stay GET-only.
