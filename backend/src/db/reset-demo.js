import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const { Pool } = pg
if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL in backend/.env before resetting the demo database.')
  process.exit(1)
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const here = new URL('.', import.meta.url)

try {
  await pool.query(`
    TRUNCATE TABLE
      order_items,
      orders,
      reviews,
      wishlists,
      sessions,
      users
    RESTART IDENTITY CASCADE
  `)

  const seed = await readFile(fileURLToPath(new URL('./seed.sql', here)), 'utf8')
  await pool.query(seed)
  console.log('Demo data cleared. Sample books were kept and restored.')
} catch (error) {
  console.error('Could not reset demo data:', error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
