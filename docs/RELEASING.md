# Releasing

A version tag (`v<version>`) runs [`release.yml`](../.github/workflows/release.yml). Its `check` job always runs the
checks, builds and packs the tarball. Its `stage` job uploads that tarball to npm's stage queue through
[trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC), so no npm token is stored in this repository.
The `stage` job is skipped unless the repository variable `NPM_PUBLISH` is `true`, and it can only authenticate after a
trusted publisher has been configured for the package on npmjs.com. Even then nothing becomes public until a
maintainer approves the staged version with 2FA.

**Status:** `0.1.0` was published to npm on 2026-10-26 from commit `b75ba0d`, staged and approved by hand. It has no
provenance. The upload step of this workflow has never run, so the first release through it is also its first real
test.

Requirements from npm's documentation (read 2026-12-16): trusted publishing needs npm 11.5.1 or later and Node.js
22.14.0 or later on a GitHub-hosted runner, and the workflow needs `id-token: write`; provenance is generated
automatically for a public repository; `repository.url` in `package.json` must match this repository exactly; a new
trusted publisher that has no successful publish within 2 days expires. The workflow uses Node.js 24 with npm 11.21.3,
and `repository.url` is `git+https://github.com/zuhairhalawa/CIFirstAid.git`.

## 1. Prepare the version

In a pull request:

- set the version with `npm version <version> --no-git-tag-version --ignore-scripts`;
- move the entries under `Unreleased` in `CHANGELOG.md` to a `## [<version>] - <date>` section;
- set `version` and `date-released` in `CITATION.cff`.

Merge it once CI passes.

## 2. One-time setup (do it in the same sitting as step 3)

1. In this repository's settings, under Secrets and variables, Actions, Variables, add the repository variable
   `NPM_PUBLISH` with the value `true`.
2. Optional but recommended: in Settings, Environments, open (or create) `npm-release` and limit deployments to tags
   matching `v*`. The workflow creates the environment on its first run if it does not exist.
3. Configure the trusted publisher. On npmjs.com open the package, then Settings, then Trusted Publisher, then GitHub
   Actions:

   | Field | Value |
   | --- | --- |
   | Organization or user | `zuhairhalawa` |
   | Repository | `CIFirstAid` |
   | Workflow filename | `release.yml` |
   | Environment name | `npm-release` |
   | Allowed actions | Leave `npm publish` and `npm dist-tag` unticked, so only staging is allowed |

   Or with npm 11.15.0 or later (needs 2FA):

   ```sh
   npm trust github @zuhairhalawa/ci-first-aid --file release.yml --repo zuhairhalawa/CIFirstAid --env npm-release --allow-stage-publish
   npm trust list @zuhairhalawa/ci-first-aid
   ```

   npm does not check these values when they are saved. A mistake only shows up when the workflow runs.
4. After the first successful release through the workflow, npm recommends setting the package's Publishing access to
   "Require two-factor authentication and disallow tokens". Trusted publishing keeps working.

## 3. Tag, approve, check

```sh
git fetch origin
git tag -a v<version> <merge-commit> -m "ci-first-aid v<version>"
git push origin refs/tags/v<version>
```

The workflow stops if the tag does not match `package.json`, if the commit is not on `main`, or if that version is
already on npm. Do not move a tag or reuse a version.

The `check` job's summary shows the tarball's sha1 and integrity. Compare the sha1 with the staged entry, then approve
it with 2FA:

```sh
npm stage list @zuhairhalawa/ci-first-aid
npm stage approve <stage-id>
```

or on the [Staged Packages page](https://www.npmjs.com/settings/zuhairhalawa/staged-packages). Then check:

```sh
npm view @zuhairhalawa/ci-first-aid@<version> version dist.shasum dist.integrity dist.attestations
```

`dist.attestations` is present only for a version uploaded by the workflow. In a project that installs the package,
`npm audit signatures` verifies it.

Create the GitHub release for the tag with the changelog section as notes, for example
`gh release create v<version> --verify-tag --title "v<version>" --notes-file <notes.md>`, and attach the `tarball`
artifact of the workflow run if wanted.

## If something goes wrong

- **The `stage` job is skipped:** the repository variable `NPM_PUBLISH` is not `true`.
- **The upload fails with an authentication error:** the trusted publisher is missing, expired or has a wrong value.
  Delete and recreate it (existing entries cannot be edited), then re-run the failed job. The tag does not need to
  change.
- **The checks fail:** fix the problem under a new version. Do not move the tag.
- **The staged package is wrong:** reject it (`npm stage reject <stage-id>` or the Staged Packages page) and release a
  new version.
