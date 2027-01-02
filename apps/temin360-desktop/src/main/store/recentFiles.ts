import { app } from 'electron'
import {
  RecentFilesStore,
  type RecentFileEntry
} from '@ibozdemirdev/sqlite-app-kit'

export type RecentFile = RecentFileEntry

export const recentFilesStore = new RecentFilesStore({
  storageDir: app.getPath('userData'),
  fileName: 'recent-files.json',
  maxItems: 10
})
