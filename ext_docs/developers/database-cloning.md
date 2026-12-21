---
audience: developer
summary: Prepare, verify and recover a one-way PostgreSQL copy from production to test or from test to local.
---

# Clone a KOR database

**The clone drops and recreates the destination database.** It reads a snapshot of the source and copies schema, data and sequence values, including stored addresses and tokens. Keep the destination isolated from live services until you have checked those values.

## Choose the destination

Run [the clone command](../../bin/clone-database.php) from the repository root. Use `php bin/clone-database.php --help` for a non-interactive description, or omit the argument to choose a direction at the prompt.

| Command | Source default | Database to replace by default |
| --- | --- | --- |
| `php bin/clone-database.php prod-to-test` | `kor-prod` | `kor-test` |
| `php bin/clone-database.php test-to-local` | `kor-test` | `kor-local` |

The direction supplies labels and defaults. Both hosts default to `127.0.0.1` and both ports to `5432`. Verify the actual server at each end of any tunnel or port forward.

## Prepare both connections

1. Install PHP CLI with `proc_open` and a complete PostgreSQL client installation. [Client discovery](../../bin/classes/PostgresClientTools.php) looks for `psql`, `pg_dump` and `pg_restore` in one bin directory. Set `PG_BIN` to select a specific directory. The [preflight checks](../../bin/classes/DatabaseCloner.php) require major versions in this order, allowing equality throughout **15 ≤ source ≤ pg_dump ≤ pg_restore ≤ destination**. The source encoding must match the destination's `template0`.
2. Use a source role with read access to the entire database. The destination role needs access to `postgres`, `CREATEDB`, ownership of any database it replaces and permission to disconnect its users and install the required extensions.
3. Stop destination workers and application traffic. Back up the destination separately if you need a rollback. Save its settings and grants for the application and broadcaster roles.
4. Enter each host, port, database, role and password separately. The password prompt hides input. Leave it blank for existing libpq authentication. For `~/.pgpass` or `PGPASSFILE`, match host, port, database and role for the source, the destination and the destination's `postgres` maintenance connection. Use mode `600` on Unix. The CLI runs independently of KOR settings and saved IDE passwords.

## Confirm and verify

Review the printed source and destination. After preflight, type the displayed destination `host:port/database` exactly. Any other reply cancels before the dump.

The tool creates a private temporary `source.dump`, verifies it is nonempty and checks its directory with `pg_restore --list`. It then disconnects destination sessions, drops the database and creates it from `template0`. Only the restore runs in a single transaction. The destination role owns the restored objects.

After `Clone complete.`, reapply destination-specific database settings and grants, including schema and table privileges. Verify access as the actual application and broadcaster roles before restarting traffic. Cluster roles, original ownership, grants, tablespace assignments, database locales, Redis and files do not travel with this copy.

## Recover a failed clone

| Last stage reached | What to do |
| --- | --- |
| Preflight, confirmation or dump validation | The original destination is intact. Correct the connection, client version, permission or dump error and retry. |
| Replacement started | Keep traffic stopped. The destination may be missing or empty. The error gives the retained dump path. Correct the cause and rerun for a fresh snapshot, or restore that dump into a newly created empty destination using `pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --no-tablespaces` with the intended destination connection. |
| Need the destination as it was before replacement | Restore your separate destination backup. The retained archive contains the source. |

Successful clones and failures before replacement clean up the temporary archive. Delete any retained copy after recovery and verification.

See the [clone tests](../../tests/integration/infrastructure/DatabaseClonerTest.php) and [password handling tests](../../tests/integration/infrastructure/DatabaseClonePasswordEnvironmentTest.php) for the command contract. Return to the [developer reference](README.md).
