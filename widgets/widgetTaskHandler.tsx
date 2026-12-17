import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { getTasks, initDataBase } from '@/database/db';
import { beginSession, endSession, readSession } from '@/services/focusSession';
import { START_FOCUS, STOP_FOCUS, renderNextUp } from '@/services/widget';

/**
 * Runs in the background when Android asks the widget to redraw or a widget button is tapped.
 * It works straight on the database, so Start and Stop work without opening the app.
 */
export async function widgetTaskHandler({ widgetAction, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return;
  try {
    await initDataBase();

    if (widgetAction === 'WIDGET_CLICK' && clickAction === START_FOCUS) {
      const running = await readSession();
      if (running) await endSession(running, false);
      const data = clickActionData ?? {};
      const taskId = typeof data.taskId === 'number' ? data.taskId : null;
      const title = typeof data.title === 'string' ? data.title : 'Quick focus';
      const minutes = typeof data.minutes === 'number' ? data.minutes : 25;
      await beginSession(taskId, title, minutes);
    } else if (widgetAction === 'WIDGET_CLICK' && clickAction === STOP_FOCUS) {
      const running = await readSession();
      if (running) await endSession(running, false);
    }

    const rows = await getTasks();
    const tasks = rows.map((r) => ({
      id: r.id,
      title: r.title,
      start: r.start_datetime,
      end: r.end_datetime,
      completed: r.completed === 1,
      isInbox: r.is_inbox === 1,
    }));
    renderWidget(renderNextUp(tasks, await readSession()));
  } catch (error) {
    console.warn('[WIDGET] Could not handle the widget:', error);
  }
}
