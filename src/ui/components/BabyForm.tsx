import React, { useState } from 'react';
import { Text, View } from 'react-native';
import type { Baby, FeedingType } from '../../domain/types';
import { FEEDING_TYPE_LABELS } from '../../domain/labels';
import { newId } from '../../lib/id';
import { babyAge, dayKey, formatAge, formatDotDate, parseDateInput, parseHHMM } from '../../lib/time';
import { colors, font, space } from '../theme';
import { Button, ChipGroup, Field, Label, Muted } from './basics';

export function BabyForm({ initial, onSubmit, submitLabel, onCancel }: {
  initial?: Baby | null; onSubmit: (b: Baby) => Promise<void> | void; submitLabel: string; onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [birth, setBirth] = useState(initial ? formatDotDate(initial.birthDate) : '');
  const [feeding, setFeeding] = useState<FeedingType>(initial?.feedingType ?? 'breast');
  const [wake, setWake] = useState(initial?.usualWakeTime ?? '07:00');
  const [bed, setBed] = useState(initial?.usualBedtime ?? '19:30');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const birthKey = parseDateInput(birth);
  const now = Date.now();
  const agePreview = birthKey && birthKey <= dayKey(now) ? formatAge(babyAge(birthKey, now)) : null;

  const submit = async () => {
    setError(null);
    if (!name.trim()) return setError('Add meg a baba nevét.');
    if (!birthKey) return setError('A születési dátumot ÉÉÉÉ.HH.NN formában add meg (pl. 2026.08.17).');
    if (birthKey > dayKey(now)) return setError('A születési dátum nem lehet a jövőben.');
    if (parseHHMM(wake) == null) return setError('A reggeli kelést ÓÓ:PP formában add meg (pl. 07:00).');
    if (parseHHMM(bed) == null) return setError('Az esti lefekvést ÓÓ:PP formában add meg (pl. 19:30).');
    const pad = (s: string) => s.padStart(5, '0');
    const ts = Date.now();
    const baby: Baby = {
      id: initial?.id ?? newId(), name: name.trim(), birthDate: birthKey, feedingType: feeding,
      usualWakeTime: pad(wake.trim()), usualBedtime: pad(bed.trim()), notes: notes.trim(),
      createdAt: initial?.createdAt ?? ts, updatedAt: ts, deletedAt: null,
    };
    setSaving(true);
    try {
      await onSubmit(baby);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <Field label="Baba neve" value={name} onChangeText={setName} placeholder="pl. Lili" autoCapitalize="words" returnKeyType="next" />
      <Field label="Születési dátum (ÉÉÉÉ.HH.NN)" value={birth} onChangeText={setBirth} placeholder="2026.08.17" keyboardType="numbers-and-punctuation" />
      {agePreview ? <Text style={{ color: colors.lavender, fontWeight: '700', marginTop: -space.s, marginBottom: space.m }}>Életkor: {agePreview}</Text> : null}
      <Label>Etetés</Label>
      <View style={{ marginBottom: space.m }}>
        <ChipGroup allowNone={false} value={feeding} onChange={(v) => v && setFeeding(v)}
          options={(Object.keys(FEEDING_TYPE_LABELS) as FeedingType[]).map((k) => ({ value: k, label: FEEDING_TYPE_LABELS[k] }))} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1 }}><Field label="Átlagos reggeli kelés" value={wake} onChangeText={setWake} placeholder="07:00" keyboardType="numbers-and-punctuation" /></View>
        <View style={{ flex: 1 }}><Field label="Átlagos esti lefekvés" value={bed} onChangeText={setBed} placeholder="19:30" keyboardType="numbers-and-punctuation" /></View>
      </View>
      <Field label="Egyéni megjegyzések" value={notes} onChangeText={setNotes} multiline placeholder="pl. fehér zajjal könnyebben alszik el" />
      {error ? <Text style={{ color: colors.danger, marginBottom: space.m, fontSize: font.small }}>{error}</Text> : null}
      <Button label={saving ? 'Mentés…' : submitLabel} kind="solid" onPress={submit} disabled={saving} />
      {onCancel ? <Button label="Mégse" kind="ghost" onPress={onCancel} style={{ marginTop: space.s }} /> : null}
      <Muted style={{ marginTop: space.m }}>Az adatok csak ezen a telefonon tárolódnak.</Muted>
    </View>
  );
}
