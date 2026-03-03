import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export async function query(text: string, params?: any[]) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('[DB] query executed', { text: text.substring(0, 80), duration, rows: res.rowCount });
    return res;
  } catch (error) {
    console.error('[DB] query error', { text: text.substring(0, 80), error });
    throw error;
  }
}

export async function getTableSchemas(): Promise<string> {
  const result = await query(`
    SELECT 
      table_name,
      column_name,
      data_type,
      column_default,
      is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);

  const tables: Record<string, string[]> = {};
  for (const row of result.rows) {
    if (!tables[row.table_name]) {
      tables[row.table_name] = [];
    }
    tables[row.table_name].push(`  ${row.column_name} (${row.data_type})`);
  }

  return Object.entries(tables)
    .map(([table, cols]) => `表名: ${table}\n列:\n${cols.join('\n')}`)
    .join('\n\n');
}

export default pool;
