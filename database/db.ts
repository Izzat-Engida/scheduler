import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('izzat_time.db');

export type TaskRow = {
  id: number;
  title: string;
  description: string | null;
  location: string | null;
  start_datetime: string;
  end_datetime: string;
  completed: number;
  series_id: string | null;
  tag_id: number | null;
  reminders: string | null;
  is_inbox: number;
  deleted_at: string | null;
  created_at: string | null;
};

export type SubtaskRow = { id: number; task_id: number; title: string; done: number; position: number };
export type TimeLogRow = { id: number; task_id: number | null; started_at: string; ended_at: string; seconds: number };
export type TagRow = { id: number; name: string; color: string };
export type HabitRow = { id: number; name: string; created_at: string };
export type HabitLogRow = { habit_id: number; day: string };

export type TaskInput = {
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  seriesId: string | null;
  tagId: number | null;
  reminders: number[];
  isInbox: boolean;
};

const addColumnIfMissing = async (table: string, column: string, definition: string) => {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((col) => col.name === column)) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
};

export const initDataBase = async () => {
  await db.execAsync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS tasks(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      location TEXT,
      start_datetime TEXT NOT NULL,
      end_datetime TEXT NOT NULL,
      completed INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS subtasks(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      done INTEGER DEFAULT 0,
      position INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS time_logs(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL,
      seconds INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tags(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS habits(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS habit_logs(
      habit_id INTEGER NOT NULL,
      day TEXT NOT NULL,
      PRIMARY KEY (habit_id, day)
    );
    CREATE TABLE IF NOT EXISTS settings(
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  await addColumnIfMissing('tasks', 'series_id', 'TEXT');
  await addColumnIfMissing('tasks', 'tag_id', 'INTEGER');
  await addColumnIfMissing('tasks', 'reminders', "TEXT DEFAULT '30,0'");
  await addColumnIfMissing('tasks', 'is_inbox', 'INTEGER DEFAULT 0');
  await addColumnIfMissing('tasks', 'deleted_at', 'TEXT');
  await addColumnIfMissing('tasks', 'created_at', 'TEXT');

  const tagCount = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM tags');
  if (!tagCount?.n) {
    await db.execAsync(`
      INSERT INTO tags(name, color) VALUES ('Study','blue'),('Work','purple'),('Health','green'),('Personal','orange');
    `);
  }

  // Tasks deleted more than a day ago are past the Undo window.
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await db.runAsync('DELETE FROM tasks WHERE deleted_at IS NOT NULL AND deleted_at < ?', [cutoff]);
  await db.execAsync('DELETE FROM subtasks WHERE task_id NOT IN (SELECT id FROM tasks);');
};

/* ---------------- tasks ---------------- */

export const getTasks = () =>
  db.getAllAsync<TaskRow>('SELECT * FROM tasks WHERE deleted_at IS NULL ORDER BY start_datetime ASC');

export const insertTask = (t: TaskInput) =>
  db.runAsync(
    `INSERT INTO tasks(title,description,location,start_datetime,end_datetime,series_id,tag_id,reminders,is_inbox,created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [t.title, t.description, t.location, t.start, t.end, t.seriesId, t.tagId, t.reminders.join(','), t.isInbox ? 1 : 0, new Date().toISOString()]
  );

export const updateTaskRow = (id: number, t: TaskInput) =>
  db.runAsync(
    `UPDATE tasks SET title=?,description=?,location=?,start_datetime=?,end_datetime=?,series_id=?,tag_id=?,reminders=?,is_inbox=? WHERE id=?`,
    [t.title, t.description, t.location, t.start, t.end, t.seriesId, t.tagId, t.reminders.join(','), t.isInbox ? 1 : 0, id]
  );

export const setTaskTimes = (id: number, start: string, end: string) =>
  db.runAsync('UPDATE tasks SET start_datetime=?, end_datetime=?, is_inbox=0 WHERE id=?', [start, end, id]);

export const setTaskCompleted = (id: number, done: boolean) =>
  db.runAsync('UPDATE tasks SET completed=? WHERE id=?', [done ? 1 : 0, id]);

export const softDeleteTasks = (ids: number[]) =>
  db.runAsync(`UPDATE tasks SET deleted_at=? WHERE id IN (${ids.map(() => '?').join(',')})`, [new Date().toISOString(), ...ids]);

export const restoreTasks = (ids: number[]) =>
  db.runAsync(`UPDATE tasks SET deleted_at=NULL WHERE id IN (${ids.map(() => '?').join(',')})`, ids);

export const hardDeleteTasks = async (ids: number[]) => {
  const marks = ids.map(() => '?').join(',');
  await db.runAsync(`DELETE FROM subtasks WHERE task_id IN (${marks})`, ids);
  await db.runAsync(`DELETE FROM tasks WHERE id IN (${marks})`, ids);
};

/* ---------------- subtasks ---------------- */

export const getSubtasks = () => db.getAllAsync<SubtaskRow>('SELECT * FROM subtasks ORDER BY task_id, position');

export const replaceSubtasks = async (taskId: number, items: { title: string; done: boolean }[]) => {
  await db.runAsync('DELETE FROM subtasks WHERE task_id=?', [taskId]);
  for (let i = 0; i < items.length; i += 1) {
    await db.runAsync('INSERT INTO subtasks(task_id,title,done,position) VALUES (?,?,?,?)', [taskId, items[i].title, items[i].done ? 1 : 0, i]);
  }
};

export const setSubtaskDone = (id: number, done: boolean) =>
  db.runAsync('UPDATE subtasks SET done=? WHERE id=?', [done ? 1 : 0, id]);

/* ---------------- time logs ---------------- */

export const getTimeLogs = () => db.getAllAsync<TimeLogRow>('SELECT * FROM time_logs ORDER BY started_at');

export const insertTimeLog = (taskId: number | null, startedAt: string, endedAt: string, seconds: number) =>
  db.runAsync('INSERT INTO time_logs(task_id,started_at,ended_at,seconds) VALUES (?,?,?,?)', [taskId, startedAt, endedAt, seconds]);

/* ---------------- tags ---------------- */

export const getTags = () => db.getAllAsync<TagRow>('SELECT * FROM tags ORDER BY id');
export const insertTag = (name: string, color: string) => db.runAsync('INSERT INTO tags(name,color) VALUES (?,?)', [name, color]);
export const deleteTag = async (id: number) => {
  await db.runAsync('UPDATE tasks SET tag_id=NULL WHERE tag_id=?', [id]);
  await db.runAsync('DELETE FROM tags WHERE id=?', [id]);
};

/* ---------------- habits ---------------- */

export const getHabits = () => db.getAllAsync<HabitRow>('SELECT * FROM habits ORDER BY id');
export const getHabitLogs = () => db.getAllAsync<HabitLogRow>('SELECT * FROM habit_logs');
export const insertHabit = (name: string) =>
  db.runAsync('INSERT INTO habits(name,created_at) VALUES (?,?)', [name, new Date().toISOString()]);
export const deleteHabit = async (id: number) => {
  await db.runAsync('DELETE FROM habit_logs WHERE habit_id=?', [id]);
  await db.runAsync('DELETE FROM habits WHERE id=?', [id]);
};
export const setHabitDay = (habitId: number, day: string, done: boolean) =>
  done
    ? db.runAsync('INSERT OR IGNORE INTO habit_logs(habit_id,day) VALUES (?,?)', [habitId, day])
    : db.runAsync('DELETE FROM habit_logs WHERE habit_id=? AND day=?', [habitId, day]);

/* ---------------- settings ---------------- */

export const getSetting = async (key: string) => {
  const row = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM settings WHERE key=?', [key]);
  return row?.value ?? null;
};
export const setSetting = (key: string, value: string | null) =>
  db.runAsync('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, value]);
