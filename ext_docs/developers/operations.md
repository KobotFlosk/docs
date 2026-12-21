---
audience: developer
summary: Configure the backend, inspect schema changes and diagnose deployment, session and monitoring issues.
---

# Runtime and operations

Start with the [architecture and local tests](architecture.md). The backend, browser and in-world scripts have separate release paths. A successful PHP deployment can coexist with a stale HUD or a browser pointing to the wrong API.

## Start with the right configuration

| Area | What to check |
| --- | --- |
| Runtime | The [Dockerfile](../../Dockerfile) uses PHP 8.5 FPM with `BASEPATH=/var/www`. Composer installs production dependencies and Doctrine generates proxies. The build expects environment and credential files from the build context. Keep them out of examples and logs. |
| Database | [Application::doConfigure()](../../src/Application.php) uses PostgreSQL. Set `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER` and `DATABASE_PASS` explicitly. Use the forwarded port when a proxy is involved. |
| Sessions | The framework reads the `session.storage` application setting, then `SESSION_STORAGE`. The default is `database`. For `redis` verify `REDIS_URL` and the environment-specific namespace. |
| Browser | [WebUiHelper](../../src/classes/helpers/WebUiHelper.php) uses `UI_HOST` and `UI_PROTOCOL`. Verify the UI's API destination and matching JWT configuration using the [dashboard guide](dashboard.md). |
| Generated files | The application uses `cache/` for metadata and queries and `proxies/` for Doctrine proxies. Ensure the service user can access them and write application logs. |

[The entrypoint](../../docker-entrypoint.sh) optionally launches Cloud SQL Proxy on port 5432 for `CLOUDSQL_INSTANCE_CONNECTION_NAME`, starts PHP-FPM, then runs Nginx in the foreground. [Nginx](../../nginx-php.conf) listens on 8080, serves `/var/www/public` and forwards PHP to the [FPM socket](../../php-fpm.conf) at `/var/run/php/php-fpm.sock`. The HUD entry point is `/sl.app.php`.

## Review a schema change

1. Start from a compatible [local database](database-cloning.md). The SQL files in [ddl](../../ddl/) cover specific additions. See [controller history](controller-history.md) and [widget storage](widget-runtime.md) for their requirements.
2. Check [cli-config.php](../../cli-config.php) separately. Its connection parameters are hard-coded and independent of the application's runtime environment and the interactive cloner. Verify the resolved database before connecting.
3. On the intended development database, use `php bin/doctrine ddl:sync --dump-sql` to inspect mapping errors and the proposed changes. Compare the output with the intended migration and existing indexes, constraints and unmapped tables.
4. Review the SQL for destructive changes. [SyncDDLCommand](../../bin/classes/SyncDDLCommand.php) passes `--complete` as the second argument of `SchemaTool::getUpdateSchemaSql()`. The locked Doctrine ORM 2.20 version interprets that argument as `saveMode`, which differs from the command's help. Base decisions on the generated SQL. `--force` asks for confirmation before updating and regenerating proxies.

The schema command operates from metadata toward the database. Changes to PostgreSQL-specific semantics need a PostgreSQL check. SQLite tests cover the PHP behavior.

## Follow a session across requests

Database sessions use the mapped [session entity](../../src/classes/models/SessionModelImpl.php). With Redis selected, the framework serializes session access per agent and stores the instance and modification time in Redis. Domain records remain in PostgreSQL. In the installed framework, Redis sessions default to 86,400 seconds since last write. The `session.ttl` setting or `SESSION_TTL` overrides this. Nonpositive values disable expiry.

If a browser read returns no HUD state, check that a secure endpoint was established and the worker is reading the expected session store. Switching stores or cloning PostgreSQL does not copy Redis sessions. Use the [missing-endpoint case](../../tests/e2e/cases/ApiGetWithoutSecureEndpointLeavesSessionAbsentTest.php), [session round trip](../../tests/integration/states/SessionSerializationRoundTripTest.php) and [restored telemetry case](../../tests/e2e/cases/TelemetryRestoredSessionReportsReadOnlyStatusTest.php) to distinguish creation, restoration and read-only behavior.

## Check a deployment

[Cloud Build](../../cloudbuild.yaml) runs tests, prepares [release announcements](deployment-notifications.md), publishes the commit image and updates the VM through IAP. The deployment pulls the SHA-tagged image, replaces the environment's container on the `web` network and starts it with the configured settings. The completion notice follows the deployment command. Verify readiness separately.

| Probe | Interpretation |
| --- | --- |
| `/fpm-ping` and `/fpm-status` | Check worker availability and pool state when Nginx responds but PHP requests fail. |
| [`/health`](../../public/health.php) | Liveness checks PHP execution. Readiness configures Doctrine and runs `SELECT 1`. [HealthHelper](../../src/classes/helpers/HealthHelper.php) reports each component independently with UTC time and duration. All must pass for HTTP 200. Any failure gives 503. The description string still names AnE in this checkout. |
| [`/metrics`](../../public/metrics.php) | Prometheus text output. The failure path returns HTTP 500 and a comment. The current entry point passes an empty measurement list. [AppMetrics](../../src/classes/helpers/AppMetrics.php) defines an account gauge, but a successful scrape here does not establish that the account gauge was published. |
| HUD and dashboard | Verify a fresh session, a boot status read and a subsequent ping. Check controller identity and a [saved sample](controller-history.md) to exercise more than database connectivity. |

For a failed rollout, compare the deployed SHA, environment and schema with the previous working revision before redeploying. Check data compatibility independently of the container image. Avoid sharing raw health failures, session data or credentials in public reports.

[Health tests](../../tests/integration/helpers/HealthHelperTest.php) · [Gauge tests](../../tests/integration/helpers/AppMetricsTest.php) · [Account count scenario](../../tests/e2e/cases/DefaultAccountGaugeCountsPersistedAccountsTest.php) · [Developer reference](README.md)
