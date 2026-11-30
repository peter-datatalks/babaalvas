import type { Baby, BabyData } from '../domain/types';
import { DIFFICULTY_LABELS, FEEDING_KIND_LABELS, SLEEP_METHOD_LABELS } from '../domain/labels';
import { dayKey, formatDotDate, formatTime, MINUTE } from '../lib/time';
import { indexData } from './dayModel';
import { summarizeNight } from './night';

/** Semicolon-separated (Hungarian Excel default), with UTF-8 BOM. */
const SEP = ';';

function cell(v: string | number | null | undefined): string {
  if (v == null) return '';
  const s = String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const dt = (ts: number | null) => (ts == null ? '' : `${formatDotDate(dayKey(ts))} ${formatTime(ts)}`);
const mins = (a: number | null, b: number | null) => (a == null || b == null ? '' : Math.round((b - a) / MINUTE));

export function buildCsv(baby: Baby, data: BabyData, now: number): string {
  const header = ['Típus', 'Nap / éjszaka', 'Kezdet', 'Vége', 'Időtartam (perc)', 'Elalvás módja', 'Elalvás', 'Etetés jellege', 'Megjegyzés'];
  const rows: (string | number | null)[][] = [];
  const idx = indexData(data);

  for (const nap of data.naps.filter((n) => n.deletedAt == null).sort((a, b) => a.start - b.start)) {
    rows.push([
      'Nappali alvás', formatDotDate(nap.dayKey), dt(nap.start), dt(nap.end), mins(nap.start, nap.end),
      nap.method ? SLEEP_METHOD_LABELS[nap.method] : '', nap.difficulty ? DIFFICULTY_LABELS[nap.difficulty] : '', '', nap.note,
    ]);
  }
  const nights = [...idx.nightByKey.values()].sort((a, b) => a.nightKey.localeCompare(b.nightKey));
  for (const night of nights) {
    const events = idx.eventsByNight.get(night.id) ?? [];
    const s = summarizeNight(night, events, now);
    rows.push([
      'Éjszakai alvás', formatDotDate(night.nightKey), dt(night.bedtime), dt(night.wakeTime),
      s.totalSleepMinutes ?? '', night.method ? SLEEP_METHOD_LABELS[night.method] : '',
      night.difficulty ? DIFFICULTY_LABELS[night.difficulty] : '', '',
      [night.note, `ébredések: ${s.wakings}`, `etetések: ${s.feedings}`, s.longestStretchMinutes != null ? `leghosszabb szakasz: ${s.longestStretchMinutes} perc` : ''].filter(Boolean).join(', '),
    ]);
    for (const e of events) {
      rows.push([
        e.type === 'waking' ? 'Éjszakai ébredés' : 'Éjszakai etetés', formatDotDate(night.nightKey), dt(e.start), dt(e.end), mins(e.start, e.end),
        e.backToSleepMethod ? SLEEP_METHOD_LABELS[e.backToSleepMethod] : '', '',
        e.feedingKind ? FEEDING_KIND_LABELS[e.feedingKind] : '', e.note,
      ]);
    }
  }
  rows.sort((a, b) => String(a[2]).localeCompare(String(b[2])));
  const lines = [`# ${baby.name} – alvásnapló (${baby.birthDate} születésű)`, header.map(cell).join(SEP), ...rows.map((r) => r.map(cell).join(SEP))];
  return '﻿' + lines.join('\r\n') + '\r\n';
}
