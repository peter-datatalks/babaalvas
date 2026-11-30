import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { NotificationSettings } from '../domain/types';
import type { Recommendation } from '../logic/calculator';
import { formatTime, MINUTE } from '../lib/time';

export const CHANNEL_ID = 'altatas';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Altatási emlékeztetők',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

/** Ask for permission. Returns true when notifications may be shown. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

export interface PlannedNotification {
  id: string;
  at: number;
  title: string;
  body: string;
}

/** Pure planning step (unit-testable): which reminders to show for a recommendation. */
export function planNotifications(rec: Recommendation | null, s: NotificationSettings, babyName: string, now: number): PlannedNotification[] {
  if (!rec || !s.enabled) return [];
  const out: PlannedNotification[] = [];
  const range = `${formatTime(rec.earliest)}–${formatTime(rec.latest)}`;
  if (rec.kind === 'bedtime') {
    if (s.eveningRoutine) {
      out.push({
        id: 'evening-routine', at: rec.earliest - s.eveningRoutineMinutes * MINUTE,
        title: 'Ideje elkezdeni az esti rutint 🌙',
        body: `${babyName} becsült lefekvése: ${range}. Figyeld az álmosság jeleit.`,
      });
    }
  } else if (s.beforeWindow) {
    out.push({
      id: 'before-window', at: rec.earliest - s.beforeWindowMinutes * MINUTE,
      title: 'Hamarosan altatás',
      body: `${babyName} következő ajánlott altatása: ${range}.`,
    });
  }
  if (s.windowStart) {
    out.push({
      id: 'window-start', at: rec.earliest,
      title: rec.kind === 'bedtime' ? 'Közeledik a lefekvés ideje' : 'Elkezdődött az ajánlott altatási idő',
      body: `Ajánlott időszak: ${range}. Az álmosság jelei fontosabbak az óránál.`,
    });
  }
  return out.filter((n) => n.at > now + 30_000);
}

let lastSignature = '';

/** Replace all scheduled reminders with the given plan (idempotent). */
export async function syncNotifications(plan: PlannedNotification[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const signature = plan.map((p) => `${p.id}@${p.at}`).join('|');
  if (signature === lastSignature) return;
  lastSignature = signature;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!plan.length) return;
  await ensureChannel();
  for (const p of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.at), channelId: CHANNEL_ID },
    });
  }
}
