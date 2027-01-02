# @ibozdemirdev/db-migration

Standalone, driver-agnostic SQLite schema migration runner, manifest resolver, and schema auto-repair retry utility.

## Exports
- `runMigrations(db, manifests, fromVersion, options)`
- `resolveMigrationChanges(manifests, fromVersion, targetSchemaMax)`
- `getPendingMigrations(manifests, fromVersion, targetSchemaMax)`
- `withSchemaRetry(fn, options)`
- `extractMissingColumn`, `extractMissingTable`, `isSchemaError`
