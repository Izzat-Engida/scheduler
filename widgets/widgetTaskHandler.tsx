import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { getTasks, initDataBase } from '@/database/db';
import { renderNextUp } from '@/services/widget';

/** Runs in the background when Android asks the widget to redraw. Reads tasks straight from the database. */
export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return;
  try {
    await initDataBase();
    const rows = await getTasks();
    const tasks = rows.map((r) => ({
      title: r.title,
      start: r.start_datetime,
      end: r.end_datetime,
      completed: r.completed === 1,
      isInbox: r.is_inbox === 1,
    }));
    renderWidget(renderNextUp(tasks));
  } catch (error) {
    console.warn('[WIDGET] Could not draw the widget:', error);
  }
}
