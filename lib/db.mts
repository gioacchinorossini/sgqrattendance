import { readFileSync } from 'node:fs';
import pg, { type Pool, type PoolConfig, type QueryResult, type QueryResultRow } from 'pg';

declare global {
  var attendanceDbPool: Pool | undefined;
}

export type DbQuery = <Row extends QueryResultRow = QueryResultRow>(sql: string, values?: unknown[]) => Promise<QueryResult<Row>>;

export function databaseOptions(connectionString = process.env.SUPABASE_DB_URL): PoolConfig {
  if (!connectionString) throw new Error('Set SUPABASE_DB_URL in .env.local.');
  const url = new URL(connectionString);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!['postgresql:', 'postgres:'].includes(url.protocol)) {
    throw new Error('SUPABASE_DB_URL must be a PostgreSQL connection string.');
  }
  // pg lets URI SSL parameters override the SSL options object.
  for (const parameter of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat']) {
    url.searchParams.delete(parameter);
  }
  const caFile = process.env.SUPABASE_DB_CA_FILE;
  return {
    connectionString: url.toString(),
    ssl: local ? false : { rejectUnauthorized: true, ...(caFile && { ca: readFileSync(caFile, 'utf8') }) },
    connectionTimeoutMillis: 8000,
    statement_timeout: 15000,
    types: {
      getTypeParser(oid, format) {
        if (oid === 1082 || oid === 1114) return value => value;
        return pg.types.getTypeParser(oid, format);
      },
    },
  };
}

function pool() {
  if (!globalThis.attendanceDbPool) {
    globalThis.attendanceDbPool = new pg.Pool({ ...databaseOptions(), max: 4, idleTimeoutMillis: 10000 });
    globalThis.attendanceDbPool.on('error', error => {
      console.error('Attendance database connection error', (error as NodeJS.ErrnoException).code || error.name);
    });
  }
  return globalThis.attendanceDbPool;
}

export const query: DbQuery = (sql, values) => pool().query(sql, values);

export async function transaction<T>(work: (run: DbQuery) => Promise<T>) {
  const client = await pool().connect();
  try {
    await client.query('begin');
    const result = await work((sql, values) => client.query(sql, values));
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
