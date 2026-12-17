import React from 'react';
import { Platform } from 'react-native';
import dayjs from 'dayjs';
import { NextUpWidget, NextUpProps } from '@/widgets/NextUpWidget';
import { FocusSession, endsAt } from './focusSession';

export type WidgetTask = { id: number; title: string; start: string; end: string; completed: boolean; isInbox: boolean };

export const START_FOCUS = 'START_FOCUS';
export const STOP_FOCUS = 'STOP_FOCUS';

/** What the Next up widget shows: the running block if there is one, otherwise the live or next task with a Start button. */
export function nextUpProps(tasks: WidgetTask[], session: FocusSession | null, now = dayjs()): Omit<NextUpProps, 'dark'> {
  const today = tasks.filter((t) => !t.isInbox && dayjs(t.start).isSame(now, 'day'));
  const done = today.filter((t) => t.completed).length;
  const footer = today.length ? `${done} of ${today.length} done` : 'Nothing planned today';

  if (session) {
    const end = dayjs(endsAt(session, now.valueOf()));
    if (session.pausedAt) {
      return { label: 'Paused', title: session.title, time: 'Open the app to resume', footer, running: true, buttons: [{ label: 'Stop', action: STOP_FOCUS }] };
    }
    if (!end.isAfter(now)) {
      return { label: session.isBreak ? 'Break is over' : 'Block finished', title: session.title, time: 'Tap Done to log it', footer, running: true, buttons: [{ label: 'Done', action: STOP_FOCUS, primary: true }] };
    }
    return {
      label: session.isBreak ? 'On a break' : 'Focusing',
      title: session.title,
      time: `Ends ${end.format('h:mm A')}`,
      footer,
      running: true,
      buttons: [{ label: 'Stop', action: STOP_FOCUS }],
    };
  }

  const live = today.find((t) => !t.completed && dayjs(t.start).isBefore(now) && dayjs(t.end).isAfter(now));
  if (live) {
    const minutes = Math.max(5, dayjs(live.end).diff(now, 'minute'));
    return {
      label: 'Live now',
      title: live.title,
      time: `Ends ${dayjs(live.end).format('h:mm A')}`,
      footer,
      buttons: [{ label: 'Start focus', action: START_FOCUS, data: { taskId: live.id, title: live.title, minutes }, primary: true }],
    };
  }
  const next = tasks
    .filter((t) => !t.isInbox && !t.completed && dayjs(t.start).isAfter(now))
    .sort((a, b) => dayjs(a.start).diff(dayjs(b.start)))[0];
  if (next) {
    const minutes = Math.max(5, dayjs(next.end).diff(dayjs(next.start), 'minute'));
    const day = dayjs(next.start).isSame(now, 'day') ? '' : `${dayjs(next.start).format('ddd')} · `;
    return {
      label: 'Next up',
      title: next.title,
      time: `${day}${dayjs(next.start).format('h:mm A')}`,
      footer,
      buttons: [{ label: 'Start now', action: START_FOCUS, data: { taskId: next.id, title: next.title, minutes }, primary: true }],
    };
  }
  return {
    label: 'Next up',
    title: 'Nothing planned',
    time: 'A quick 25-minute focus?',
    footer,
    buttons: [{ label: 'Focus 25 min', action: START_FOCUS, data: { taskId: null, title: 'Quick focus', minutes: 25 }, primary: true }],
  };
}

export const renderNextUp = (tasks: WidgetTask[], session: FocusSession | null) => {
  const props = nextUpProps(tasks, session);
  return { light: <NextUpWidget {...props} />, dark: <NextUpWidget {...props} dark /> };
};

let lastTasks: WidgetTask[] = [];
let lastSession: FocusSession | null = null;

const push = () => {
  if (Platform.OS !== 'android') return;
  const tasks = lastTasks;
  const session = lastSession;
  import('react-native-android-widget')
    .then(({ requestWidgetUpdate }) => requestWidgetUpdate({ widgetName: 'NextUp', renderWidget: () => renderNextUp(tasks, session) }))
    .catch(() => {
      // The widget module is missing in Expo Go; the app works without it.
    });
};

/** Redraws the widget after tasks change. Does nothing off Android or when no widget is placed. */
export function refreshWidget(tasks: WidgetTask[]) {
  lastTasks = tasks;
  push();
}

/** Redraws the widget after the focus timer starts, pauses or stops in the app. */
export function setWidgetSession(session: FocusSession | null) {
  lastSession = session;
  push();
}
