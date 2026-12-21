# Clone a KOR database

Run one command from the repository root to replace the destination with a snapshot of the source.

| Command | Default source | Default destination |
| --- | --- | --- |
| `php bin/clone-database.php prod-to-test` | `kor-prod` | `kor-test` |
| `php bin/clone-database.php test-to-local` | `kor-test` | `kor-local` |

Omit the direction to choose interactively, or pass `--help` for usage. Each connection prompts for host, port, database, role, and password. Adjust the defaults for your endpoints and forwarded ports. The direction sets the prompt labels and database defaults. Verify which server each address reaches before confirming.

## Before cloning

- Use PHP CLI with `proc_open` and PostgreSQL 15 or later. Install `psql`, `pg_dump`, and `pg_restore` together. Set `PG_BIN` to the installation’s bin directory to override automatic discovery. Use clients matching both servers when possible. The dump client must support the source major version, the restore client must support the dump version, and the destination must support both.
- Use a source role that can read the whole database. The destination role needs access to the `postgres` maintenance database, permission to create and drop the destination database, disconnect its users, and install any required extensions.
- Stop destination traffic, including workers. Back up any destination data you need to keep and record the grants needed by application and broadcaster roles. The clone replaces destination-only objects and data and copies stored addresses and tokens unchanged.
- Enter each endpoint’s password at its hidden prompt, or leave it blank for existing libpq authentication. For a password file, use matching host, port, database, and role entries, including one for the destination role on `postgres`. Use mode `600` on Unix. The CLI runs independently of KOR configuration and IDE credentials. [PostgreSQL password file documentation](https://www.postgresql.org/docs/current/libpq-pgpass.html)

## Replacement and recovery

After preflight checks, type the displayed destination `host:port/database` exactly to proceed. Any other response cancels. The command creates a private temporary source dump and reads its archive directory before dropping the destination. It recreates the database from `template0` and restores schema, data, and sequence values in one transaction.

The destination role owns the restored objects. Reapply destination-specific database, schema, and table grants, and verify access using the actual application and broadcaster roles before restarting traffic. Cluster roles, tablespace assignments, database settings, Redis, and files are outside the copy.

If replacement fails after the drop starts, keep traffic stopped. The destination may be missing or empty. The CLI prints the retained source dump path. Correct the error and rerun, or restore that archive into a newly created empty destination with `pg_restore`. Remove the retained archive once recovery is complete. Successful runs and failures before replacement clean up the temporary dump.
