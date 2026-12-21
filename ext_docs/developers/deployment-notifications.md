---
audience: developer
summary: Preview deployment announcements, trace their commit metadata and diagnose missing release tags.
---

# Deployment notifications and release tags

[Cloud Build](../../cloudbuild.yaml) runs `composer test`, renders both announcements into `/workspace/deploy-notifications/` from one metadata snapshot, then sends the commencement notice before building the image. It sends the completion notice after the VM deploy step succeeds. If players saw only the first message, check the build, push, VM deployment and final notification steps separately.

## Preview both messages locally

From the repository root, give the [renderer](../../bin/render-deploy-notifications.php) a metadata file to keep the preview offline. This example creates a temporary directory and prints both payloads without contacting GitHub or sending a broadcast.

```sh
preview=$(mktemp -d)
cat > "$preview/metadata.json" <<'JSON'
{
  "commit.tag": "26.11.13.1",
  "commit.title": "Show controller history",
  "commit.description": "Compare readings across sessions."
}
JSON
php bin/render-deploy-notifications.php "$preview" "$preview/metadata.json"
cat "$preview/commence.json" "$preview/conclude.json"
```

The [commencement template](../../deploy.commence.json) includes the public release notes link. The [completion template](../../deploy.conclude.json) uses the tag and title. To preview edits in another directory, point `DEPLOY_TEMPLATE_DIRECTORY` at a directory containing both template filenames.

| Placeholder | Source |
| --- | --- |
| `{{commit.tag}}` | A tag verified against the deployed commit, with a short SHA fallback |
| `{{commit.title}}` | Trimmed first line of the commit message |
| `{{commit.description}}` | Remaining lines, trimmed as a block |

All three are optional in the templates. To include the description, use a message such as `"/me has completed!\n{{commit.tag}} - {{commit.title}}\n{{commit.description}}"`. Review any commit text that will reach players. The renderer adds no private commit link.

[DeploymentNotification](../../bin/classes/DeploymentNotification.php) expands JSON string values once. Quotes, newlines and placeholder text inside the replacement stay literal. An unknown variable or invalid template fails rendering before either file is written.

Each `owner.say` action under `root:KOR.output` or `root:KOR.comms` must have a single destination and a nonempty text message. The renderer splits long messages into ordered actions of at most **1,024 UTF-8 bytes** including `[1/n]` numbering. It preserves an initial `/me ` and prefers paragraph, line and space boundaries before splitting between Unicode characters. There is no chunk count limit. Other actions pass through after substitution.

## Trace a missing tag or title

The rendering step receives `GITHUB_REPOSITORY` from `$REPO_FULL_NAME`, `DEPLOY_COMMIT_SHA` from `$COMMIT_SHA` and `DEPLOY_TAG_NAME` from `$TAG_NAME`. The build service account needs Secret Accessor on `github-token`. Its value supplies `GITHUB_TOKEN` for reading the private KOR repository. Composer's `github-oauth` credential in `auth.json` serves dependency installation separately.

[DeploymentCommitMetadata](../../bin/classes/DeploymentCommitMetadata.php) first verifies the full commit SHA against the repository response. A tag trigger follows annotations to the target commit. A branch build searches paginated tags for the highest numeric `YY.M.D.Rev` on that exact SHA. For a missing tag it waits five seconds between attempts, up to three retries after the first lookup.

| Announcement | Check |
| --- | --- |
| Real title with seven-character SHA | No matching tag was verified in time. Check the merge workflow, its queue and the tag target. A tag lookup failure preserves the commit text. |
| Short SHA with `Update` and empty body | Check the repository, commit and token access. A private repository can return 404 when the token lacks access. An empty title alone also becomes `Update`. |
| `untagged` | Check for a missing or malformed full SHA. |

## How merge tags are assigned

The [tag workflow](../../.github/workflows/tag-merged-pr.yml) runs for closed PRs into `main` that were merged from `develop` or `release/*` in the same repository. It checks out trusted tooling from `main` and uses the built-in GitHub token with `contents: write` and `pull-requests: read`. Jobs share the `main-date-version-tags` queue with `queue: max`. No Composer install or extra workflow secret is needed.

[The tagger](../../bin/tag-merged-pr.php) rechecks eligibility through GitHub and targets each PR's `merge_commit_sha`. [GitHubMergeTagger](../../bin/classes/GitHubMergeTagger.php) reconciles eligible merges on the same `merged_at` date in `America/New_York`, in chronological order. Both branch families share one daily sequence starting at 1. For example, the first annotated version on November 13, 2026 is `26.11.13.1`.

Rerun a failed workflow to resume. Existing tags are preserved. The job creates no GitHub Releases and leaves other dates alone. Direct pushes and other merges can still announce a commit title.

Run `composer test:unit` and `composer test:integration` for [splitting](../../tests/unit/DeploymentNotificationTest.php), [metadata fallback](../../tests/integration/infrastructure/DeploymentCommitMetadataTest.php), [rendering and pipeline checks](../../tests/integration/infrastructure/DeploymentNotificationsTest.php) and [merge reconciliation](../../tests/integration/infrastructure/GitHubMergeTaggerTest.php). See the [developer reference](README.md) for the rest of the system.
