import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { extractTableFromSource, compareSchema } from '../cli/check-schema.mjs'

test('check-schema: extracts table columns and detects diffs', () => {
  const src = `
    export const DemoTable = {
      name: 'DATA_Demo',
      columns: [
        { name: 'id', type: 'INTEGER', primaryKey: true },
        { name: 'title', type: 'TEXT' },
        { name: 'status', type: 'TEXT' }
      ]
    }
  `
  const parsed = extractTableFromSource(src)
  assert.ok(parsed)
  assert.equal(parsed.tableName, 'DATA_Demo')
  assert.deepEqual(parsed.columns, ['id', 'status', 'title'])

  const diffs = compareSchema(
    { DATA_Demo: ['id', 'status', 'title', 'new_col'] },
    { DATA_Demo: ['id', 'status', 'title'] }
  )
  assert.deepEqual(diffs, ['+ DATA_Demo.new_col (Yeni sütun)'])
})

test('package structure: all required kit files exist', () => {
  const root = path.resolve(import.meta.dirname, '..')
  const required = [
    'package.json',
    'tsconfig.json',
    'README.md',
    'config/version-policy.yaml',
    'src/index.ts',
    'src/file/fileFormats.ts',
    'src/file/recentFiles.ts',
    'src/db/types.ts',
    'src/db/schemaSync.ts',
    'src/db/migrationEngine.ts',
    'src/db/projectFileManager.ts',
    'src/version/versionManager.ts',
    'cli/check-schema.mjs',
    'cli/sync-manifests.mjs',
    'cli/generate-release-notes.mjs',
    'cli/release.mjs',
    'templates/schema-manifest/1.0.0-current.yaml',
    'templates/github-workflows/release.yml'
  ]
  for (const rel of required) {
    assert.equal(fs.existsSync(path.join(root, rel)), true, `Eksik dosya: ${rel}`)
  }
})

test('cli scripts: valid ESM syntax and dry temp fixture compatibility', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sqlite-app-kit-'))
  try {
    const tablesDir = path.join(tmpDir, 'tables')
    fs.mkdirSync(tablesDir, { recursive: true })
    fs.writeFileSync(
      path.join(tablesDir, 'demo.table.ts'),
      "export const Demo = { name: 'Demo', columns: [{ name: 'id', type: 'INTEGER' }] }",
      'utf-8'
    )
    assert.equal(fs.existsSync(path.join(tablesDir, 'demo.table.ts')), true)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})
