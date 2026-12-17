import { create } from 'zustand';
import { getSetting, setSetting } from '@/database/db';
import { clearFocusNotifications, showFocusNotifications } from '@/services/notifications';
import { useTaskStore } from './tasksStore';

export type FocusSession = {
  taskId: number | null;
  title: string;
  isBreak: boolean;
  durationMs: number;
  startedAt: number;
  pausedAt: number | null;
  pausedTotal: number;
};

type FocusStore = {
  session: FocusSession | null;
  restore: () => Promise<void>;
  start: (taskId: number | null, title: string, minutes: number, isBreak?: boolean) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  /** Ends the session. Focus time is logged against the task; `complete` also marks the task done. */
  stop: (complete: boolean) => Promise<void>;
};

const KEY = 'focus_session';

const persist = (session: FocusSession | null) => setSetting(KEY, session ? JSON.stringify(session) : null);

export const elapsedMs = (s: FocusSession, now = Date.now()) => {
  const until = s.pausedAt ?? now;
  return Math.max(0, until - s.startedAt - s.pausedTotal);
};

export const remainingMs = (s: FocusSession, now = Date.now()) => Math.max(0, s.durationMs - elapsedMs(s, now));

const endsAt = (s: FocusSession) => Date.now() + remainingMs(s);

export const useFocusStore = create<FocusStore>((set, get) => ({
  session: null,

  restore: async () => {
    const raw = await getSetting(KEY);
    if (!raw) return;
    try {
      set({ session: JSON.parse(raw) as FocusSession });
    } catch {
      await persist(null);
    }
  },

  start: async (taskId, title, minutes, isBreak = false) => {
    if (get().session) await get().stop(false);
    const session: FocusSession = { taskId, title, isBreak, durationMs: minutes * 60 * 1000, startedAt: Date.now(), pausedAt: null, pausedTotal: 0 };
    set({ session });
    await persist(session);
    await showFocusNotifications(title, endsAt(session), isBreak);
  },

  pause: async () => {
    const s = get().session;
    if (!s || s.pausedAt) return;
    const session = { ...s, pausedAt: Date.now() };
    set({ session });
    await persist(session);
    await clearFocusNotifications();
  },

  resume: async () => {
    const s = get().session;
    if (!s || !s.pausedAt) return;
    const session = { ...s, pausedTotal: s.pausedTotal + (Date.now() - s.pausedAt), pausedAt: null };
    set({ session });
    await persist(session);
    await showFocusNotifications(session.title, endsAt(session), session.isBreak);
  },

  stop: async (complete) => {
    const s = get().session;
    if (!s) return;
    set({ session: null });
    await persist(null);
    await clearFocusNotifications();
    if (!s.isBreak) {
      const seconds = Math.min(elapsedMs(s), s.durationMs) / 1000;
      await useTaskStore.getState().logTime(s.taskId, s.startedAt, Date.now(), seconds);
      if (complete && s.taskId) await useTaskStore.getState().setCompleted(s.taskId, true);
    }
  },
}));
