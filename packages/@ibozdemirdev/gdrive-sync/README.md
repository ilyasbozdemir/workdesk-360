# @ibozdemirdev/gdrive-sync

Standalone, Electron-free Google Drive multi-device backup conflict evaluator, manifest summarizer, token refresh helper, and backup filename utilities.

## Exports
- `summarizeRemoteBackups(files, projectId, options)`
- `evaluateUploadConflict(input)`
- `shouldAdoptRemoteBackup(input)`
- `runWithTokenRefresh(params)`
- `cleanSecret`, `cleanAccessToken`, `extractProjectRootName`, `isBackupOfProject`, `parseBackupFilenameTimestamp`, `sortCloudBackups`
