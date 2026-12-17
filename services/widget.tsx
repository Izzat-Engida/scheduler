import React from 'react';
import { Platform } from 'react-native';
import dayjs from 'dayjs';
import { NextUpWidget, NextUpProps } from '@/widgets/NextUpWidget';

type WidgetTask = { title: string; start: string; end: string; completed: boolean; isInbox: boolean };

/** What the Next up widget shows, worked out from the task list. */
export function nextUpProps(tasks: WidgetTask[], now = dayjs()): Omit<NextUpProps, 'dark'> {
  const today = tasks.filter((t) => !t.isInbox && dayjs(t.start).isSame(now, 'day'));
  const done = today.filter((t) => t.completed).length;
  const doneText = today.length ? `${done} of ${today.length} done` : 'Nothing planned today';
  const live = today.find((t) => !t.completed && dayjs(t.start).isBefore(now) && dayjs(t.end).isAfter(now));
  if (live) return { label: 'Live now', title: live.title, time: `Ends ${dayjs(live.end).format('h:mm A')}`, doneText };
  const next = tasks
    .filter((t) => !t.isInbox && !t.completed && dayjs(t.start).isAfter(now))
    .sort((a, b) => dayjs(a.start).diff(dayjs(b.start)))[0];
  if (next) {
    const day = dayjs(next.start).isSame(now, 'day') ? '' : `${dayjs(next.start).format('ddd')} · `;
    return { label: 'Next up', title: next.title, time: `${day}${dayjs(next.start).format('h:mm A')}`, doneText };
  }
  return { label: 'Next up', title: 'Nothing planned', time: 'Tap to add a task', doneText };
}

export const renderNextUp = (tasks: WidgetTask[]) => {
  const props = nextUpProps(tasks);
  return { light: <NextUpWidget {...props} />, dark: <NextUpWidget {...props} dark /> };
};

/** Redraws the home screen widget after tasks change. Does nothing off Android or when no widget is placed. */
export function refreshWidget(tasks: WidgetTask[]) {
  if (Platform.OS !== 'android') return;
  import('react-native-android-widget')
    .then(({ requestWidgetUpdate }) => requestWidgetUpdate({ widgetName: 'NextUp', renderWidget: () => renderNextUp(tasks) }))
    .catch(() => {
      // The widget module is missing in Expo Go; the app works without it.
    });
}
