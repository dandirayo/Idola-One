import { createApiServer } from './app.mjs'
import { createPostgresDb } from './db.mjs'
import { createPrivateStorage } from './storage.mjs'

async function main() {
  const env = (process.env.APPLICATION_ENV ?? 'development').toLowerCase()
  const port = Number(process.env.PORT ?? 4100)
  const host = process.env.HOST ?? '127.0.0.1'
  const dbUrl = process.env.DATABASE_URL?.trim() ?? ''
  const storagePath = process.env.STORAGE_PATH?.trim() || '/var/lib/idola-one/storage'

  if (!dbUrl) {
    console.error('[FATAL] DATABASE_URL wajib diisi sebelum menjalankan idola-one-api.')
    process.exit(1)
  }
  if (env === 'test' && /(prod|production|idola-one\.my\.id|43\.173\.26\.122)/i.test(dbUrl)) {
    console.error('[FATAL] Environment test menolak DATABASE_URL yang mengarah ke production.')
    process.exit(1)
  }

  const db = await createPostgresDb(dbUrl)
  const storage = createPrivateStorage(storagePath)
  const server = createApiServer({ db, storage, env })

  server.listen(port, host, () => {
    console.log(JSON.stringify({ level: 'info', service: 'idola-one-api', env, host, port, status: 'listening' }))
  })

  const shutdown = async (signal) => {
    console.log(JSON.stringify({ level: 'info', service: 'idola-one-api', signal, status: 'shutting_down' }))
    server.close(async () => {
      await db.close()
      process.exit(0)
    })
  }
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((err) => {
  console.error(JSON.stringify({ level: 'error', service: 'idola-one-api', message: err instanceof Error ? err.message : 'startup failed' }))
  process.exit(1)
})
