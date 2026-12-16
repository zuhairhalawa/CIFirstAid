# Security policy

CIFirstAid reads CI logs and prints a diagnosis. `analyze` works on a local file or stdin and never uses the network.
`run` reads a workflow run, its jobs and their logs from the GitHub REST API with `GET` requests only, using a token
from `GH_TOKEN` / `GITHUB_TOKEN`, `GH_ENTERPRISE_TOKEN` / `GITHUB_ENTERPRISE_TOKEN` or `gh auth token`. It never writes
to GitHub, stores no token and collects no telemetry.

## Reporting a vulnerability

Please report security problems privately through GitHub's
[private vulnerability reporting](https://github.com/zuhairhalawa/CIFirstAid/security/advisories/new) for this
repository. Do not open a public issue for an unfixed vulnerability, and never include a real token or a log that
contains one.

Include the CIFirstAid version (`ci-first-aid --version`) or commit, your operating system and Node.js version, the
command you ran, and a minimal input that reproduces the problem. The maintainer aims to acknowledge a report within
14 days. Fixes are released as a new version and noted in [CHANGELOG.md](CHANGELOG.md).

## What counts as a vulnerability

Report these privately:

- A token is sent to a host it was not meant for (for example a github.com token to another host, or any token to the
  log storage host after the redirect).
- A token that CIFirstAid itself uses appears in its output, in an error message or in JSON.
- CIFirstAid sends anything other than a `GET` request, or changes anything on GitHub.
- An input (a log, a run URL, a repository name, a host name, an API response) makes CIFirstAid run a command, read or
  write a file it was not asked to, or contact a host the user did not choose.
- Text from a log, a job or step name, a run title or an API response reaches the terminal as active control
  characters or escape sequences, or reaches the GitHub Actions runner as a workflow command when CIFirstAid runs in a
  workflow step.
- A crafted log or API response makes CIFirstAid hang or exhaust memory in a way a normal large log would not.

These are ordinary bugs. Please open a normal issue for them:

- A wrong or missing diagnosis.
- A secret in a CI log that the best-effort redaction patterns do not catch. Describe the format and use a made-up value
  of the same shape, never the real secret.

## Known behaviour

Like `gh`, CIFirstAid offers a token from `GH_ENTERPRISE_TOKEN` or `GITHUB_ENTERPRISE_TOKEN` to whichever GitHub
Enterprise host the run URL, `--repo HOST/OWNER/REPO`, `--hostname` or `GH_HOST` names. A github.com token is never
offered to another host. When one of those variables is set, only pass run URLs and host names you trust.

## Supported versions

Only the latest `0.x` release on npm ([`@zuhairhalawa/ci-first-aid`](https://www.npmjs.com/package/@zuhairhalawa/ci-first-aid))
receives fixes. Fixes are made on `main` and published in the next release.
