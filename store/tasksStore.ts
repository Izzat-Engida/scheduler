import { create } from 'zustand';
import dayjs from 'dayjs';
import * as DB from '@/database/db';
import { scheduleTaskNotification, cancelTaskNotifications } from '@/services/notifications';
import { refreshWidget } from '@/services/widget';

export type Subtask = { id: number; title: string; done: boolean };

export type Task = {
  id: number;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  completed: boolean;
  seriesId: string | null;
  tagId: number | null;
  reminders: number[];
  isInbox: boolean;
  subtasks: Subtask[];
};

export type Tag = DB.TagRow;
export type Habit = DB.HabitRow;
export type TimeLog = DB.TimeLogRow;

export type RepeatKind = 'none' | 'daily' | 'weekly' | 'monthly';
export type EditScope = 'one' | 'following';

export type TaskDraft = {
  title: string;
  description: string;
  location: string;
  start: Date;
  end: Date;
  isInbox: boolean;
  tagId: number | null;
  reminders: number[];
  repeat: RepeatKind;
  repeatCount: number;
  subtasks: { title: string; done: boolean }[];
};

export type SheetState =
  | { open: false }
  | { open: true; mode: 'add'; presetDay?: string; presetTitle?: string }
  | { open: true; mode: 'edit'; taskId: number };

type Store = {
  ready: boolean;
  tasks: Task[];
  tags: Tag[];
  timeLogs: TimeLog[];
  habits: Habit[];
  habitDays: Record<number, string[]>;
  sheet: SheetState;

  loadAll: () => Promise<void>;
  refreshTasks: () => Promise<void>;

  openAddTask: (presetDay?: string, presetTitle?: string) => void;
  openEditTask: (taskId: number) => void;
  closeSheet: () => void;

  addTask: (draft: TaskDraft) => Promise<number[]>;
  updateTask: (id: number, draft: TaskDraft, scope: EditScope) => Promise<void>;
  deleteTask: (id: number, scope: EditScope) => Promise<number[]>;
  restoreTasks: (ids: number[]) => Promise<void>;
  removeAddedTasks: (ids: number[]) => Promise<void>;
  toggleComplete: (id: number) => Promise<void>;
  setCompleted: (id: number, done: boolean) => Promise<void>;
  toggleSubtask: (taskId: number, subtaskId: number) => Promise<void>;
  moveToToday: (ids: number[]) => Promise<void>;

  logTime: (taskId: number | null, startedAt: number, endedAt: number, seconds: number) => Promise<void>;

  addTag: (name: string, color: string) => Promise<void>;
  removeTag: (id: number) => Promise<void>;

  addHabit: (name: string) => Promise<void>;
  removeHabit: (id: number) => Promise<void>;
  toggleHabitToday: (id: number) => Promise<void>;
};

const newSeriesId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const repeatUnit = (kind: RepeatKind): dayjs.ManipulateType => (kind === 'daily' ? 'day' : kind === 'weekly' ? 'week' : 'month');

const toInput = (draft: TaskDraft, start: dayjs.Dayjs, end: dayjs.Dayjs, seriesId: string | null): DB.TaskInput => ({
  title: draft.title.trim(),
  description: draft.description.trim(),
  location: draft.location.trim(),
  start: start.toISOString(),
  end: end.toISOString(),
  seriesId,
  tagId: draft.tagId,
  reminders: draft.reminders,
  isInbox: draft.isInbox,
});

const parseReminders = (value: string | null) =>
  (value ?? '30,0')
    .split(',')
    .map((part) => Number(part))
    .filter((n) => Number.isFinite(n) && n >= 0);

const notify = (task: Pick<Task, 'id' | 'title' | 'start' | 'reminders' | 'completed' | 'isInbox'>) =>
  task.completed || task.isInbox ? cancelTaskNotifications(task.id) : scheduleTaskNotification(task.id, task.title, task.start, task.reminders);

export const todayKey = () => dayjs().format('YYYY-MM-DD');

export const useTaskStore = create<Store>((set, get) => ({
  ready: false,
  tasks: [],
  tags: [],
  timeLogs: [],
  habits: [],
  habitDays: {},
  sheet: { open: false },

  loadAll: async () => {
    const [tags, timeLogs, habits, habitLogs] = await Promise.all([DB.getTags(), DB.getTimeLogs(), DB.getHabits(), DB.getHabitLogs()]);
    const habitDays: Record<number, string[]> = {};
    habitLogs.forEach((log) => {
      (habitDays[log.habit_id] ??= []).push(log.day);
    });
    set({ tags, timeLogs, habits, habitDays });
    await get().refreshTasks();
    set({ ready: true });
    const tasks = get().tasks;
    await Promise.all(tasks.filter((t) => !t.completed && !t.isInbox).map(notify));
  },

  refreshTasks: async () => {
    const [rows, subRows] = await Promise.all([DB.getTasks(), DB.getSubtasks()]);
    const subsByTask: Record<number, Subtask[]> = {};
    subRows.forEach((s) => {
      (subsByTask[s.task_id] ??= []).push({ id: s.id, title: s.title, done: s.done === 1 });
    });
    const tasks: Task[] = rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description ?? '',
      location: row.location ?? '',
      start: row.start_datetime,
      end: row.end_datetime,
      completed: row.completed === 1,
      seriesId: row.series_id,
      tagId: row.tag_id,
      reminders: parseReminders(row.reminders),
      isInbox: row.is_inbox === 1,
      subtasks: subsByTask[row.id] ?? [],
    }));
    set({ tasks });
    refreshWidget(tasks);
  },

  openAddTask: (presetDay, presetTitle) => set({ sheet: { open: true, mode: 'add', presetDay, presetTitle } }),
  openEditTask: (taskId) => set({ sheet: { open: true, mode: 'edit', taskId } }),
  closeSheet: () => set({ sheet: { open: false } }),

  addTask: async (draft) => {
    const count = draft.repeat === 'none' || draft.isInbox ? 1 : draft.repeatCount;
    const seriesId = count > 1 ? newSeriesId() : null;
    const unit = repeatUnit(draft.repeat);
    const ids: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const start = dayjs(draft.start).add(i, unit);
      const end = dayjs(draft.end).add(i, unit);
      const result = await DB.insertTask(toInput(draft, start, end, seriesId));
      const id = Number(result.lastInsertRowId);
      ids.push(id);
      if (draft.subtasks.length) await DB.replaceSubtasks(id, draft.subtasks.map((s) => ({ title: s.title, done: i === 0 ? s.done : false })));
      await notify({ id, title: draft.title.trim(), start: start.toISOString(), reminders: draft.reminders, completed: false, isInbox: draft.isInbox });
    }
    await get().refreshTasks();
    return ids;
  },

  updateTask: async (id, draft, scope) => {
    const original = get().tasks.find((t) => t.id === id);
    if (!original) return;
    const newStart = dayjs(draft.start);
    const newEnd = dayjs(draft.end);

    if (scope === 'following' && original.seriesId) {
      const shift = newStart.diff(dayjs(original.start));
      const duration = newEnd.diff(newStart);
      const following = get().tasks.filter((t) => t.seriesId === original.seriesId && !dayjs(t.start).isBefore(dayjs(original.start)));
      for (const t of following) {
        const s = dayjs(t.start).add(shift, 'ms');
        const e = s.add(duration, 'ms');
        await DB.updateTaskRow(t.id, toInput(draft, s, e, original.seriesId));
        await notify({ ...t, title: draft.title.trim(), start: s.toISOString(), reminders: draft.reminders, isInbox: draft.isInbox });
      }
    } else {
      let seriesId = original.seriesId;
      // Adding a repeat to a task that had none creates the later copies and links them.
      if (!original.seriesId && draft.repeat !== 'none' && !draft.isInbox && draft.repeatCount > 1) {
        seriesId = newSeriesId();
        const unit = repeatUnit(draft.repeat);
        for (let i = 1; i < draft.repeatCount; i += 1) {
          const s = newStart.add(i, unit);
          const e = newEnd.add(i, unit);
          const result = await DB.insertTask(toInput(draft, s, e, seriesId));
          const copyId = Number(result.lastInsertRowId);
          if (draft.subtasks.length) await DB.replaceSubtasks(copyId, draft.subtasks.map((st) => ({ title: st.title, done: false })));
          await notify({ id: copyId, title: draft.title.trim(), start: s.toISOString(), reminders: draft.reminders, completed: false, isInbox: false });
        }
      }
      await DB.updateTaskRow(id, toInput(draft, newStart, newEnd, seriesId));
      await notify({ ...original, title: draft.title.trim(), start: newStart.toISOString(), reminders: draft.reminders, isInbox: draft.isInbox });
    }
    await DB.replaceSubtasks(id, draft.subtasks);
    await get().refreshTasks();
  },

  deleteTask: async (id, scope) => {
    const original = get().tasks.find((t) => t.id === id);
    if (!original) return [];
    const ids =
      scope === 'following' && original.seriesId
        ? get()
            .tasks.filter((t) => t.seriesId === original.seriesId && !dayjs(t.start).isBefore(dayjs(original.start)))
            .map((t) => t.id)
        : [id];
    await DB.softDeleteTasks(ids);
    await Promise.all(ids.map(cancelTaskNotifications));
    await get().refreshTasks();
    return ids;
  },

  restoreTasks: async (ids) => {
    await DB.restoreTasks(ids);
    await get().refreshTasks();
    await Promise.all(get().tasks.filter((t) => ids.includes(t.id)).map(notify));
  },

  removeAddedTasks: async (ids) => {
    await Promise.all(ids.map(cancelTaskNotifications));
    await DB.hardDeleteTasks(ids);
    await get().refreshTasks();
  },

  toggleComplete: async (id) => {
    const task = get().tasks.find((t) => t.id === id);
    if (task) await get().setCompleted(id, !task.completed);
  },

  setCompleted: async (id, done) => {
    await DB.setTaskCompleted(id, done);
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, completed: done } : t)) }));
    const task = get().tasks.find((t) => t.id === id);
    if (task) await notify(task);
    refreshWidget(get().tasks);
  },

  toggleSubtask: async (taskId, subtaskId) => {
    const task = get().tasks.find((t) => t.id === taskId);
    const sub = task?.subtasks.find((s) => s.id === subtaskId);
    if (!task || !sub) return;
    await DB.setSubtaskDone(subtaskId, !sub.done);
    set((s) => ({
      tasks: s.tasks.map((t) =>
        t.id === taskId ? { ...t, subtasks: t.subtasks.map((st) => (st.id === subtaskId ? { ...st, done: !st.done } : st)) } : t
      ),
    }));
  },

  moveToToday: async (ids) => {
    const today = dayjs();
    for (const id of ids) {
      const t = get().tasks.find((task) => task.id === id);
      if (!t) continue;
      const oldStart = dayjs(t.start);
      const duration = dayjs(t.end).diff(oldStart);
      const start = today.hour(oldStart.hour()).minute(oldStart.minute()).second(0).millisecond(0);
      const end = start.add(duration, 'ms');
      await DB.setTaskTimes(id, start.toISOString(), end.toISOString());
      await notify({ ...t, start: start.toISOString(), isInbox: false });
    }
    await get().refreshTasks();
  },

  logTime: async (taskId, startedAt, endedAt, seconds) => {
    if (seconds < 30) return;
    await DB.insertTimeLog(taskId, new Date(startedAt).toISOString(), new Date(endedAt).toISOString(), Math.round(seconds));
    set({ timeLogs: await DB.getTimeLogs() });
  },

  addTag: async (name, color) => {
    await DB.insertTag(name.trim(), color);
    set({ tags: await DB.getTags() });
  },
  removeTag: async (id) => {
    await DB.deleteTag(id);
    set({ tags: await DB.getTags() });
    await get().refreshTasks();
  },

  addHabit: async (name) => {
    await DB.insertHabit(name.trim());
    set({ habits: await DB.getHabits() });
  },
  removeHabit: async (id) => {
    await DB.deleteHabit(id);
    set((s) => {
      const habitDays = { ...s.habitDays };
      delete habitDays[id];
      return { habits: s.habits.filter((h) => h.id !== id), habitDays };
    });
  },
  toggleHabitToday: async (id) => {
    const day = todayKey();
    const days = get().habitDays[id] ?? [];
    const done = !days.includes(day);
    await DB.setHabitDay(id, day, done);
    set((s) => ({ habitDays: { ...s.habitDays, [id]: done ? [...days, day] : days.filter((d) => d !== day) } }));
  },
}));

/* ---------------- derived helpers ---------------- */

export const trackedSecondsFor = (logs: TimeLog[], taskId: number) =>
  logs.filter((l) => l.task_id === taskId).reduce((sum, l) => sum + l.seconds, 0);

/** Days in a row, ending today or yesterday, on which a habit was done. */
export const habitStreak = (days: string[]) => {
  const set = new Set(days);
  let cursor = dayjs();
  if (!set.has(cursor.format('YYYY-MM-DD'))) cursor = cursor.subtract(1, 'day');
  let streak = 0;
  while (set.has(cursor.format('YYYY-MM-DD'))) {
    streak += 1;
    cursor = cursor.subtract(1, 'day');
  }
  return streak;
};

export const formatDuration = (minutes: number) => {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest}` : `${h} h`;
};
