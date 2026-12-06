import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { isDueOn, scheduledAt } from '@/lib/schedule';
import { DAY_MS, fmtNumber, startOfDay } from '@/lib/util';
import type { Protocol } from '@/store/types';

const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

/**
 * Rebuilds all local dose reminders. Daily and weekday schedules repeat natively;
 * interval schedules get the next 20 occurrences (refreshed every app open).
 */
export async function syncReminders(protocols: Protocol[], enabled: boolean): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;

  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- enum is exported; plugin can't see it in .d.ts
    await Notifications.setNotificationChannelAsync('doses', { name: 'Dose reminders', importance: Notifications.AndroidImportance.HIGH });
  }

  for (const p of protocols.filter((x) => x.active)) {
    const [hour, minute] = p.time.split(':').map(Number);
    const content: Notifications.NotificationContentInput = {
      title: `Time for ${p.name}`,
      body: `${fmtNumber(p.dose)} ${p.unit} · tap to log it`,
      data: { protocolId: p.id },
    };
    const channelId = Platform.OS === 'android' ? 'doses' : undefined;
    const startsInFuture = startOfDay(new Date(p.startDate + 'T00:00:00')).getTime() > Date.now();

    if ((p.schedule.kind === 'daily' || (p.schedule.kind === 'interval' && (p.schedule.intervalDays ?? 1) === 1)) && !startsInFuture) {
      await Notifications.scheduleNotificationAsync({ content, trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId } });
    } else if (p.schedule.kind === 'weekdays' && !startsInFuture) {
      for (const wd of p.schedule.weekdays ?? []) {
        await Notifications.scheduleNotificationAsync({
          content,
          // expo weekday: 1 = Sunday ... 7 = Saturday
          trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: wd + 1, hour, minute, channelId },
        });
      }
    } else {
      let scheduled = 0;
      for (let i = 0; i < 120 && scheduled < 20; i++) {
        const day = new Date(startOfDay().getTime() + i * DAY_MS);
        if (!isDueOn(p, day)) continue;
        const at = scheduledAt(p, day);
        if (at.getTime() <= Date.now()) continue;
        await Notifications.scheduleNotificationAsync({ content, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId } });
        scheduled++;
      }
    }
  }
}
