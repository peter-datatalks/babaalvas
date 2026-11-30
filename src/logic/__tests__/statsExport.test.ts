import type { Baby, BabyData } from '../../domain/types';
import { indexData } from '../dayModel';
import { periodStats, rangeKeys } from '../stats';
import { buildCsv } from '../csv';
import { makeBackup, parseBackup } from '../backup';
import { ev, nap, night, t } from '../../test/helpers';

const baby: Baby = {
  id: 'b1', name: 'Lili', birthDate: '2026-08-17', feedingType: 'breast', usualWakeTime: '07:00', usualBedtime: '19:30',
  notes: '', createdAt: 0, updatedAt: 0, deletedAt: null,
};

function sample(): BabyData {
  const n1 = night('2026-11-28', '2026-11-28 19:30', '2026-11-29 06:30');
  const n2 = night('2026-11-29', '2026-11-29 20:30', '2026-11-30 07:30');
  return {
    naps: [nap('2026-11-29 08:00', '2026-11-29 09:00'), nap('2026-11-29 11:00', '2026-11-29 11:30'), nap('2026-11-30 09:00', '2026-11-30 10:30', { note: 'zajos; "nyűgös"' })],
    nights: [n1, n2],
    nightEvents: [ev(n1.id, 'waking', '2026-11-29 01:00', '2026-11-29 01:30'), ev(n2.id, 'feeding', '2026-11-30 02:00', '2026-11-30 02:20', { feedingKind: 'active' })],
  };
}

describe('period statistics', () => {
  test('averages over a range', () => {
    const idx = indexData(sample());
    const s = periodStats(idx, rangeKeys('2026-11-30', 7), t('2026-11-30 12:00'));
    expect(s.days).toHaveLength(7);
    expect(s.avgNapMinutesPerDay).toBe((90 + 90) / 2);
    expect(s.avgNapLengthMinutes).toBe(60);
    expect(s.avgNightSleepMinutes).toBe((660 - 30 + 660) / 2);
    expect(s.avgNightWakings).toBe(0.5);
    expect(s.avgWakeTime).toBe(((6 * 60 + 30) + (7 * 60 + 30)) / 2);
    expect(s.avgBedtime).toBe(((19 * 60 + 30) + (20 * 60 + 30)) / 2);
    expect(s.longestStretchMinutes).toBe(660);
  });
});

describe('CSV export', () => {
  test('contains a row per sleep and escapes values', () => {
    const csv = buildCsv(baby, sample(), t('2026-11-30 12:00'));
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('Típus;Nap / éjszaka;Kezdet');
    expect(csv.match(/Nappali alvás/g)).toHaveLength(3);
    expect(csv.match(/Éjszakai alvás/g)).toHaveLength(2);
    expect(csv).toContain('"zajos; ""nyűgös"""');
    expect(csv).toContain('2026.11.29. 08:00;2026.11.29. 09:00;60');
  });
});

describe('backup', () => {
  test('round trip and validation', () => {
    const d = sample();
    const b = makeBackup({ babies: [baby], naps: d.naps, nights: d.nights, nightEvents: d.nightEvents }, t('2026-11-30 12:00'));
    const parsed = parseBackup(JSON.stringify(b));
    expect(parsed.naps).toHaveLength(3);
    expect(() => parseBackup('{}')).toThrow('Ez nem a Babaalvás alkalmazás mentése.');
    expect(() => parseBackup('nem json')).toThrow('A fájl nem érvényes JSON.');
  });
});

describe('sleep segments', () => {
  test('a day shows the end of last night, naps and the start of tonight', () => {
    const { sleepSegments } = require('../stats');
    const segs = sleepSegments(indexData(sample()), '2026-11-29', t('2026-12-01 12:00'));
    expect(segs.map((s: { kind: string }) => s.kind)).toEqual(['night', 'night', 'nap', 'nap', 'night']);
    expect(segs[0].start).toBe(t('2026-11-29 00:00'));
    expect(segs[segs.length - 1].end).toBe(t('2026-11-30 00:00'));
  });
});
