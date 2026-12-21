# Deployment notifications and release tags

Cloud Build renders `deploy.commence.json` and `deploy.conclude.json` with
`bin/render-deploy-notifications.php` before sending them to the existing KOR
broadcast endpoint. After `composer test` passes, the renderer writes both
announcements to `/workspace/deploy-notifications/` using the same metadata
snapshot. Cloud Build sends the commencement notice before building the image
and the completion notice after the VM deployment succeeds.

The commencement template keeps its existing message and public release-notes
link. The completion template includes the verified version tag and commit
title. Add the optional description placeholder to either template when wanted:

```json
"message": "/me has completed!\n{{commit.tag}} - {{commit.title}}\n{{commit.description}}"
```

| Placeholder | Value |
| --- | --- |
| `{{commit.tag}}` | Tag pointing to the exact deployed commit, or its seven-character SHA |
| `{{commit.title}}` | First line of that commit's message |
| `{{commit.description}}` | Remaining message, with surrounding whitespace trimmed |

Templates may omit any placeholder. Values are substituted once in parsed JSON
strings, so quotes, newlines, and placeholder-like commit text remain literal
data. Unknown variables fail rendering before either payload is written.

Each `root:KOR.comms` action with `action: owner.say` is limited to **1,024 UTF-8
bytes**, including any numbering. Long messages become ordered `[1/n]`, `[2/n]`
actions; splitting prefers paragraphs, lines, and spaces before cutting between
Unicode characters. The first chunk keeps `/me` at the start. No text is
truncated, no message-count cap is imposed, and no private commit link is added.
Short messages and other actions retain their configured content.

## Cloud Build metadata and credentials

The rendering step receives these Cloud Build substitutions:

| Environment variable | Build substitution |
| --- | --- |
| `GITHUB_REPOSITORY` | `$REPO_FULL_NAME` (`NueKryL/kor-php`) |
| `DEPLOY_COMMIT_SHA` | `$COMMIT_SHA` (the full deployed SHA) |
| `DEPLOY_TAG_NAME` | `$TAG_NAME` (empty for branch builds) |

`availableSecrets` injects the existing Secret Manager `github-token` secret as
`GITHUB_TOKEN` only into the rendering step. The build service account needs
Secret Accessor on that secret; the token needs read access to KOR's private
repository. Composer still uses its separate `github-oauth` / `auth.json`
credential for dependencies. The renderer never substitutes that credential for
the application token: this distinction prevents the private-repository HTTP
404 / generic `Update` failure encountered in AnE.

A supplied trigger tag is resolved through annotations and checked against the
deployed SHA. Branch builds inspect repository tags across pages and select the
highest numeric `YY.M.D.Rev` tag on that same SHA. Missing tags are retried three
times at five-second intervals while the independent tagging workflow runs.
If the tag is still missing, the short SHA appears with the real commit title
and description. If commit metadata cannot be fetched, the fallback is the
short SHA, `Update`, and an empty description. Logs identify missing tokens and
HTTP failures without printing credentials or API response bodies.

## Automatic merge tags

`.github/workflows/tag-merged-pr.yml` runs for closed PRs targeting `main` and
tags only merged PRs from `develop` or `release/*` in the same repository.
`bin/tag-merged-pr.php` rechecks eligibility through GitHub's API and uses the
PR's `merge_commit_sha`, never the current branch head.

Tags are annotated and named `YY.M.D.Rev`, for example `26.11.13.1`. The date
comes from `merged_at` in `America/New_York`; revisions start at 1 each day and
increase across both qualifying source branches. The tagger reconciles eligible
merges on that date in chronological order, preserves existing version tags,
and can be rerun after partial success. It never overwrites or deletes tags.
It does not backfill other historical dates or create GitHub Releases.

The workflow uses GitHub's built-in token with `contents: write` and
`pull-requests: read`, pinned checkout/setup actions, and trusted tooling from
`main`. Jobs share a concurrency group with `queue: max`; see
[GitHub's concurrency documentation](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency).
No extra repository secret or Composer installation is needed. Once the
workflow is on `main`, future qualifying merges can create tags. Direct pushes
and other branch merges can still announce their real commit title but use a
short SHA unless a matching version tag already exists. Actions queue delays
can also exceed the renderer's bounded wait and produce the SHA fallback.

## Offline preview and tests

Save a JSON object with string values for `commit.tag`, `commit.title`, and
`commit.description`, then run:

```bash
php bin/render-deploy-notifications.php /tmp/kor-notifications /tmp/commit-metadata.json
```

This writes `commence.json` and `conclude.json` only; it sends no announcements
and makes no GitHub requests. Set `DEPLOY_TEMPLATE_DIRECTORY` to preview another
directory containing the two template files.

Unit tests cover date versions, merge eligibility/allocation, and Unicode-safe
message splitting. Integration tests exercise tag creation through an in-memory
GitHub fake, retries, idempotency, conflicting refs, private-repository failures,
standalone previews, and pipeline/workflow contracts. Fixed test templates cover
optional descriptions; repository templates are checked separately so editing
the announcement wording does not break unrelated behavior tests.

```bash
composer test:unit
composer test:integration
```
