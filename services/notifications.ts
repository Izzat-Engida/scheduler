import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const trigger = (date: Date) => ({ type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'default' as const });

const describeOffset = (minutes: number) => {
  if (minutes === 0) return 'is starting now.';
  if (minutes % 60 === 0) return `starts in ${minutes / 60} hour${minutes === 60 ? '' : 's'}.`;
  return `starts in ${minutes} minutes.`;
};

/** Schedules one notification per reminder, each `offset` minutes before the start. */
export const scheduleTaskNotification = async (id: number, title: string, startTime: string, reminders: number[]) => {
  try {
    await cancelTaskNotifications(id);
    const start = new Date(startTime);
    if (Number.isNaN(start.getTime()) || start.getTime() <= Date.now()) return;

    for (const offset of reminders) {
      const at = new Date(start.getTime() - offset * 60 * 1000);
      if (at.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: 'izzat.time', body: `${title} ${describeOffset(offset)}`, sound: 'default', data: { taskId: id } },
        trigger: trigger(at),
      });
    }
  } catch (error) {
    console.warn('[NOTIF] Could not schedule task reminder:', error);
  }
};

export const cancelTaskNotifications = async (taskId: number) => {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((request) => Number(request.content.data?.taskId) === taskId)
        .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier))
    );
  } catch (error) {
    console.warn('[NOTIF] Could not cancel task reminders:', error);
  }
};

/* ---------------- focus timer ---------------- */

const FOCUS_ONGOING = 'focus-ongoing';
const FOCUS_DONE = 'focus-done';

/** Shows a notification that stays while the timer runs, and schedules one for when it ends. */
export const showFocusNotifications = async (title: string, endsAt: number, isBreak: boolean) => {
  try {
    await clearFocusNotifications();
    const end = new Date(endsAt);
    const time = end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    await Notifications.scheduleNotificationAsync({
      identifier: FOCUS_ONGOING,
      content: {
        title: isBreak ? 'On a break' : `Focusing: ${title}`,
        body: `Ends at ${time}`,
        sticky: true,
        autoDismiss: false,
        data: { focus: true },
      },
      trigger: null,
    });
    if (endsAt > Date.now()) {
      await Notifications.scheduleNotificationAsync({
        identifier: FOCUS_DONE,
        content: {
          title: isBreak ? 'Break is over' : 'Block finished',
          body: isBreak ? 'Ready for the next block?' : `${title} is done. Take a 5-minute break?`,
          sound: 'default',
          data: { focus: true },
        },
        trigger: trigger(end),
      });
    }
  } catch (error) {
    console.warn('[NOTIF] Could not show focus notification:', error);
  }
};

export const clearFocusNotifications = async () => {
  try {
    await Notifications.cancelScheduledNotificationAsync(FOCUS_DONE);
    await Notifications.dismissNotificationAsync(FOCUS_ONGOING);
  } catch {
    // Nothing to clear.
  }
};

export const configureNotifications = async () => {
  try {
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) await Notifications.requestPermissionsAsync();

    // Expo Go's Android client does not expose the native channel manager.
    if (Platform.OS === 'android' && Constants.appOwnership !== 'expo') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'izzat.time reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 200, 250],
        lightColor: '#2D5DA1',
        sound: 'default',
      });
    }
  } catch (error) {
    console.warn('[NOTIF] Notification setup is unavailable in this client:', error);
  }
};
