import { getSetting, insertTimeLog, setSetting, setTaskCompleted } from '@/database/db';
import { cancelTaskNotifications, clearFocusNotifications, showFocusNotifications } from './notifications';

/**
 * The focus timer's saved state. It lives in the database so the app, the home screen widget
 * and a restarted app all see the same running block.
 */
export type FocusSession = {
  taskId: number | null;
  title: string;
  isBreak: boolean;
  durationMs: number;
  startedAt: number;
  pausedAt: number | null;
  pausedTotal: number;
};

const KEY = 'focus_session';

export const elapsedMs = (s: FocusSession, now = Date.now()) => Math.max(0, (s.pausedAt ?? now) - s.startedAt - s.pausedTotal);
export const remainingMs = (s: FocusSession, now = Date.now()) => Math.max(0, s.durationMs - elapsedMs(s, now));
export const endsAt = (s: FocusSession, now = Date.now()) => now + remainingMs(s, now);

export async function readSession(): Promise<FocusSession | null> {
  const raw = await getSetting(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as FocusSession;
  } catch {
    await setSetting(KEY, null);
    return null;
  }
}

export const writeSession = (s: FocusSession | null) => setSetting(KEY, s ? JSON.stringify(s) : null);

export async function beginSession(taskId: number | null, title: string, minutes: number, isBreak = false) {
  const session: FocusSession = { taskId, title, isBreak, durationMs: minutes * 60 * 1000, startedAt: Date.now(), pausedAt: null, pausedTotal: 0 };
  await writeSession(session);
  await showFocusNotifications(title, endsAt(session), isBreak);
  return session;
}

/** Ends a session, logs the focused time (not breaks), and marks the task done when asked. Returns the seconds logged. */
export async function endSession(s: FocusSession, complete: boolean) {
  await writeSession(null);
  await clearFocusNotifications();
  if (s.isBreak) return 0;
  const seconds = Math.round(Math.min(elapsedMs(s), s.durationMs) / 1000);
  if (seconds >= 30) await insertTimeLog(s.taskId, new Date(s.startedAt).toISOString(), new Date().toISOString(), seconds);
  if (complete && s.taskId) {
    await setTaskCompleted(s.taskId, true);
    await cancelTaskNotifications(s.taskId);
  }
  return seconds;
}
