import mysql, { type Connection, type RowDataPacket } from 'mysql2/promise';
import pg from 'pg';
import { databaseOptions } from '../lib/db.mts';

const startedAt = '2000-01-01 00:00:00';
const defaults = {
  created_at: "'" + startedAt + "'",
  updated_at: "'" + startedAt + "'",
  is_active: '1',
};
const columns = {
  users: 'id name email password_hash student_id year_level department course gender birthdate role created_at updated_at',
  events: 'id title description start_time end_time location organizer created_by created_at updated_at is_active thumbnail target_department target_course target_year_level',
  attendance: 'id user_id student_name event_id check_in_time check_out_time status notes updated_at',
  attendance_log: 'id attendance_id old_status new_status notes changed_by changed_at',
  surveys: 'id event_id title description is_active created_by created_at updated_at',
  survey_questions: 'id survey_id question_text question_type sort_order',
  survey_options: 'id question_id option_text sort_order',
  survey_responses: 'id survey_id user_id submitted_at',
  survey_answers: 'id response_id question_id option_id answer_text',
  locations: 'id name description thumbnail is_active created_at updated_at',
  organizers: 'id name description is_active created_at updated_at',
  system_settings: 'id setting_key setting_value setting_type description is_active created_at updated_at',
};
const optionalTables = new Set(Object.keys(columns).slice(3));
const boolean = new Set(['is_active']);
const archiveDependencies = {
  attendance: { user_id: 'users', event_id: 'events' },
  attendance_log: { attendance_id: 'attendance' },
};
const mysqlIdentifier = value => String.fromCharCode(96) + value + String.fromCharCode(96);

function selectColumn(table, field, available) {
  if (available.has(field)) return mysqlIdentifier(field);
  if (field === 'updated_at' && available.has('created_at')) return 'created_at';
  if (table === 'users' && field === 'course') return "''";
  if (table === 'attendance' && field === 'check_in_time' && available.has('scanned_at')) {
    return "case when status='absent' then null else scanned_at end";
  }
  return Object.hasOwn(defaults, field) ? defaults[field] : 'null';
}

function normalize(row, field) {
  const value = row[field];
  if (boolean.has(field) && value !== null) return Boolean(Number(value));
  if (field === 'gender' && value === '') return null;
  if (field === 'birthdate' && value === '0000-00-00') return null;
  return value;
}

async function insertBatch(destination, table, fields, rows) {
  const values = [];
  const groups = rows.map(row => '(' + fields.map(field => '$' + values.push(normalize(row, field))).join(', ') + ')');
  await destination.query('insert into attendance_app.' + table + ' (' + fields.join(', ') + ') values ' + groups.join(', '), values);
}

async function resetIdentity(destination, table, sourceMax) {
  const { rows: [row] } = await destination.query('select greatest(coalesce(max(id),0),$1::bigint) + 1 as next from attendance_app.' + table, [sourceMax]);
  const next = BigInt(row.next);
  await destination.query('alter table attendance_app.' + table + ' alter column id restart with ' + next);
}

async function archiveOrphans(destination, table, rows) {
  const dependencies = archiveDependencies[table];
  if (!dependencies) return rows;
  const missing = new Set();
  for (const [field, referencedTable] of Object.entries(dependencies)) {
    const needed = [...new Set(rows.map(row => row[field]).filter(value => value != null))];
    const found = await destination.query('select id from attendance_app.' + referencedTable + ' where id=any($1::bigint[])', [needed]);
    const existing = new Set(found.rows.map(row => String(row.id)));
    for (const row of rows) {
      if (!existing.has(String(row[field]))) missing.add(row);
    }
  }
  if (missing.size) await destination.query(
    'insert into attendance_app.legacy_orphans (source_table,source_id,source_row) ' +
    "select $1, (row->>'id')::bigint, row from jsonb_array_elements($2::jsonb) as source(row)",
    [table, JSON.stringify([...missing])],
  );
  return rows.filter(row => !missing.has(row));
}

async function importTable(source, destination, table, available) {
  if (!available?.has('id')) {
    if (optionalTables.has(table) && !available) return 0;
    throw new Error('Source table is missing its ID column.');
  }
  const fields = columns[table].split(' ');
  const selection = fields.map(field => selectColumn(table, field, available) + ' as ' + mysqlIdentifier(field)).join(', ');
  let last = '0';
  let imported = 0;
  let archived = 0;
  while (true) {
    const [rows] = await source.execute('select ' + selection + ' from ' + table + ' where id > ? order by id limit 250', [last]);
    if (!rows.length) break;
    const valid = await archiveOrphans(destination, table, rows);
    if (valid.length) await insertBatch(destination, table, fields, valid);
    imported += valid.length;
    archived += rows.length - valid.length;
    last = rows.at(-1).id;
  }
  await resetIdentity(destination, table, last);
  return { imported, archived };
}

async function importAttendance() {
  const dryRun = process.argv.includes('--dry-run');
  const mysqlUrl = process.env.MYSQL_IMPORT_URL;
  if (!mysqlUrl || !process.env.SUPABASE_DB_URL) {
    throw new Error('Set MYSQL_IMPORT_URL and SUPABASE_DB_URL in .env.local.');
  }

  const destination = new pg.Client(databaseOptions());
  let source: Connection | undefined;
  let table = '';
  try {
    source = await mysql.createConnection({ uri: mysqlUrl, dateStrings: true, supportBigNumbers: true, bigNumberStrings: true });
    await destination.connect();
    await source.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    await destination.query('begin');
    // Lock the destination before checking emptiness so the app cannot write during import.
    const destinationTables = [...Object.keys(columns), 'legacy_orphans'];
    await destination.query('lock table ' + destinationTables.map(name => 'attendance_app.' + name).join(', ') + ' in exclusive mode');
    for (const name of destinationTables) {
      if (name === 'system_settings') continue;
      const { rows: [row] } = await destination.query('select exists (select 1 from attendance_app.' + name + ') as occupied');
      if (row.occupied) throw new Error('Destination table ' + name + ' already contains data. Use a fresh attendance schema.');
    }
    const [sourceColumns] = await source.query<(RowDataPacket & { name: string; field: string })[]>(
      'select table_name as name, column_name as field from information_schema.columns where table_schema=database()');
    const available = Map.groupBy(sourceColumns, column => column.name);
    const settingsAvailable = available.has('system_settings');
    if (settingsAvailable) {
      const { rows: [setting] } = await destination.query("select exists (select 1 from attendance_app.system_settings " +
        "where updated_at <> created_at or setting_key not in ('auto_status_detection','late_grace_period','update_frequency','system_status','last_settings_update')) as modified");
      if (setting.modified) throw new Error('Supabase settings have already been modified. Use a fresh attendance schema.');
    }
    const initialSettings = settingsAvailable ? (await destination.query('select * from attendance_app.system_settings')).rows : [];
    if (settingsAvailable) await destination.query('delete from attendance_app.system_settings');

    const counts: Record<string, 0 | { imported: number; archived: number }> = {};
    for (table of Object.keys(columns)) {
      const fields = available.get(table);
      counts[table] = await importTable(source, destination, table, fields && new Set(fields.map(column => column.field)));
    }
    for (const setting of initialSettings) {
      await destination.query(
        'insert into attendance_app.system_settings (setting_key,setting_value,setting_type,description) values ($1,$2,$3,$4) ' +
        'on conflict (setting_key) do nothing', [setting.setting_key, setting.setting_value, setting.setting_type, setting.description],
      );
    }

    await source.rollback();
    await destination.query(dryRun ? 'rollback' : 'commit');
    console.log(dryRun ? 'Import validation passed. Supabase changes were rolled back.' : 'Import committed.');
    for (const [name, count] of Object.entries(counts)) {
      if (count === 0) console.log(name + ': source table missing, skipped');
      else console.log(name + ': ' + count.imported + (count.archived ? ' imported, ' + count.archived + ' archived' : ' imported'));
    }
  } catch (error) {
    await destination.query('rollback').catch(() => {});
    if (error.code) {
      const field = error.column || error.constraint;
      throw new Error('Database rejected the import' + (table ? ' at ' + table : '') +
        (field ? ', ' + field : '') + ' (' + error.code + ').');
    }
    throw error;
  } finally {
    await source?.end();
    await destination.end();
  }
}

importAttendance().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
