import { create } from 'zustand';
import { Platform } from 'react-native';
import * as Calendar from 'expo-calendar';
import dayjs from 'dayjs';
import { getSetting, setSetting } from '@/database/db';

export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  calendarTitle: string;
  color: string;
};

export type DeviceCalendar = { id: string; title: string; source: string; color: string };

type CalendarStore = {
  enabled: boolean;
  calendarIds: string[];
  calendars: DeviceCalendar[];
  events: CalendarEvent[];
  permission: 'unknown' | 'granted' | 'denied';
  restore: () => Promise<void>;
  setEnabled: (on: boolean) => Promise<void>;
  toggleCalendar: (id: string) => Promise<void>;
  loadCalendars: () => Promise<void>;
  loadEvents: () => Promise<void>;
};

const ENABLED_KEY = 'calendar_sync';
const IDS_KEY = 'calendar_ids';

export const useCalendarStore = create<CalendarStore>((set, get) => ({
  enabled: false,
  calendarIds: [],
  calendars: [],
  events: [],
  permission: 'unknown',

  restore: async () => {
    const enabled = (await getSetting(ENABLED_KEY)) === '1';
    const ids = JSON.parse((await getSetting(IDS_KEY)) ?? '[]') as string[];
    set({ enabled, calendarIds: ids });
    if (enabled) {
      const { status } = await Calendar.getCalendarPermissionsAsync();
      set({ permission: status === 'granted' ? 'granted' : 'denied' });
      if (status === 'granted') {
        await get().loadCalendars();
        await get().loadEvents();
      }
    }
  },

  setEnabled: async (on) => {
    if (on) {
      const { status } = await Calendar.requestCalendarPermissionsAsync();
      if (status !== 'granted') {
        set({ permission: 'denied', enabled: false });
        await setSetting(ENABLED_KEY, '0');
        return;
      }
      set({ permission: 'granted' });
      await get().loadCalendars();
    }
    set({ enabled: on });
    await setSetting(ENABLED_KEY, on ? '1' : '0');
    if (on) await get().loadEvents();
    else set({ events: [] });
  },

  toggleCalendar: async (id) => {
    const ids = get().calendarIds.includes(id) ? get().calendarIds.filter((x) => x !== id) : [...get().calendarIds, id];
    set({ calendarIds: ids });
    await setSetting(IDS_KEY, JSON.stringify(ids));
    await get().loadEvents();
  },

  loadCalendars: async () => {
    try {
      const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      const calendars = all.map((cal) => ({
        id: cal.id,
        title: cal.title,
        source: Platform.OS === 'ios' ? cal.source?.name ?? '' : cal.ownerAccount ?? cal.source?.name ?? '',
        color: cal.color ?? '#2D5DA1',
      }));
      set({ calendars });
      // First time on: show every calendar until the person narrows it down.
      if (!get().calendarIds.length && calendars.length) {
        const ids = calendars.map((c) => c.id);
        set({ calendarIds: ids });
        await setSetting(IDS_KEY, JSON.stringify(ids));
      }
    } catch (error) {
      console.warn('[CAL] Could not read calendars:', error);
    }
  },

  loadEvents: async () => {
    const { enabled, calendarIds, calendars } = get();
    if (!enabled || !calendarIds.length) {
      set({ events: [] });
      return;
    }
    try {
      const from = dayjs().subtract(35, 'day').startOf('day').toDate();
      const to = dayjs().add(70, 'day').endOf('day').toDate();
      const raw = await Calendar.getEventsAsync(calendarIds, from, to);
      const byId = Object.fromEntries(calendars.map((c) => [c.id, c]));
      const events = raw.map((e) => ({
        id: e.id,
        title: e.title || 'Busy',
        start: dayjs(e.startDate).toISOString(),
        end: dayjs(e.endDate).toISOString(),
        allDay: e.allDay,
        calendarTitle: byId[e.calendarId]?.title ?? 'Calendar',
        color: byId[e.calendarId]?.color ?? '#2D5DA1',
      }));
      set({ events });
    } catch (error) {
      console.warn('[CAL] Could not read events:', error);
    }
  },
}));

export const eventsOnDay = (events: CalendarEvent[], day: dayjs.Dayjs) =>
  events.filter((e) => dayjs(e.start).isBefore(day.endOf('day')) && dayjs(e.end).isAfter(day.startOf('day')));
