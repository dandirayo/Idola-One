#!/usr/bin/env node
/**
 * Idola One — Local Migration CLI (Development 7B–7C)
 *
 * Default mode: DRY_RUN (aman, read-only).
 * Contoh:
 *   node migration/cli.mjs --mode DRY_RUN --source /tmp/legacy.json --storage /tmp/legacy-storage
 *   node migration/cli.mjs --mode APPLY_TEST --source /tmp/legacy.json --storage /tmp/legacy-storage --target /tmp/mig-target
 */

import fs from 'node:fs'
import { runLocalMigration } from './lib/engine.mjs'

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2)
      out[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true'
    }
  }
  return out
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const mode = (args.mode ?? 'DRY_RUN').toUpperCase()
  const sourceFile = args.source
  const storageDir = args.storage ?? ''
  const targetDir = args.target ?? ''
  const batchSize = Number(args['batch-size'] ?? 500)
  const failAfterBatch = Number(args['fail-after-batch'] ?? 0)

  if (!sourceFile || !fs.existsSync(sourceFile)) {
    console.error('[ERROR] Argumen wajib: --source <legacy-snapshot.json> [--mode DRY_RUN|APPLY_TEST|PLAN|VALIDATE] [--storage <dir>] [--target <dir>]')
    process.exit(1)
  }

  const source = JSON.parse(fs.readFileSync(sourceFile, 'utf8'))
  const result = runLocalMigration({
    mode,
    source,
    sourcePath: sourceFile,
    sourceStorageDir: storageDir,
    targetDir,
    batchSize,
    failAfterBatch,
  })

  console.log(JSON.stringify(result, null, 2))
  if (!result.ok) process.exit(result.blocked ? 3 : result.interrupted ? 2 : 1)
}

main()
