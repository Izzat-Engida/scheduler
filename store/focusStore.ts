import { create } from 'zustand';
import { clearFocusNotifications, showFocusNotifications } from '@/services/notifications';
import { FocusSession, beginSession, endSession, endsAt, readSession, writeSession } from '@/services/focusSession';
import { setWidgetSession } from '@/services/widget';
import { getTimeLogs } from '@/database/db';
import { useTaskStore } from './tasksStore';

export type { FocusSession } from '@/services/focusSession';
export { elapsedMs, remainingMs } from '@/services/focusSession';

type FocusStore = {
  session: FocusSession | null;
  /** Reloads the saved session, e.g. after the widget started or stopped one while the app was in the background. */
  restore: () => Promise<void>;
  start: (taskId: number | null, title: string, minutes: number, isBreak?: boolean) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  /** Ends the session. Focus time is logged against the task; `complete` also marks the task done. */
  stop: (complete: boolean) => Promise<void>;
};

const update = async (session: FocusSession | null) => {
  await writeSession(session);
  setWidgetSession(session);
};

export const useFocusStore = create<FocusStore>((set, get) => ({
  session: null,

  restore: async () => {
    const session = await readSession();
    set({ session });
    setWidgetSession(session);
  },

  start: async (taskId, title, minutes, isBreak = false) => {
    if (get().session) await get().stop(false);
    const session = await beginSession(taskId, title, minutes, isBreak);
    set({ session });
    setWidgetSession(session);
  },

  pause: async () => {
    const s = get().session;
    if (!s || s.pausedAt) return;
    const session = { ...s, pausedAt: Date.now() };
    set({ session });
    await update(session);
    await clearFocusNotifications();
  },

  resume: async () => {
    const s = get().session;
    if (!s || !s.pausedAt) return;
    const session = { ...s, pausedTotal: s.pausedTotal + (Date.now() - s.pausedAt), pausedAt: null };
    set({ session });
    await update(session);
    await showFocusNotifications(session.title, endsAt(session), session.isBreak);
  },

  stop: async (complete) => {
    const s = get().session;
    if (!s) return;
    set({ session: null });
    setWidgetSession(null);
    await endSession(s, complete);
    useTaskStore.setState({ timeLogs: await getTimeLogs() });
    if (complete && s.taskId) await useTaskStore.getState().refreshTasks();
  },
}));
