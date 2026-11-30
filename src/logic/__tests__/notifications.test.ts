jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn(), SchedulableTriggerInputTypes: { DATE: 'date' } }));
import { planNotifications } from '../../services/notifications';
import { calculateNextSleep } from '../calculator';
import { DEFAULT_SETTINGS } from '../../domain/types';
import { nap, t } from '../../test/helpers';

const on = { ...DEFAULT_SETTINGS.notifications, enabled: true };

describe('notification planning', () => {
  const base = { birthDate: '2026-08-17', usualBedtime: '19:30', history: [], settings: DEFAULT_SETTINGS.calculator, wakeTime: t('2026-11-30 07:00') };

  test('nap: reminder before window + window start', () => {
    const rec = calculateNextSleep({ ...base, now: t('2026-11-30 07:10'), naps: [] });
    const plan = planNotifications(rec, on, 'Lili', t('2026-11-30 07:10'));
    expect(plan.map((p) => p.id)).toEqual(['before-window', 'window-start']);
    expect(plan[0].at).toBe(t('2026-11-30 08:00'));
    expect(plan[0].body).toContain('Lili');
  });

  test('bedtime: evening routine reminder', () => {
    const naps = [nap('2026-11-30 16:55', '2026-11-30 17:30')];
    const rec = calculateNextSleep({ ...base, now: t('2026-11-30 17:35'), naps });
    expect(rec.kind).toBe('bedtime');
    const plan = planNotifications(rec, on, 'Lili', t('2026-11-30 17:35'));
    expect(plan[0].id).toBe('evening-routine');
    expect(plan[0].at).toBe(rec.earliest - 30 * 60000);
  });

  test('disabled or past reminders are skipped', () => {
    const rec = calculateNextSleep({ ...base, now: t('2026-11-30 08:10'), naps: [] });
    expect(planNotifications(rec, DEFAULT_SETTINGS.notifications, 'Lili', t('2026-11-30 08:10'))).toEqual([]);
    expect(planNotifications(rec, on, 'Lili', t('2026-11-30 08:10')).map((p) => p.id)).toEqual(['window-start']);
    expect(planNotifications(null, on, 'Lili', 0)).toEqual([]);
  });
});
