import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Alert } from '../dialog';
import type { Difficulty, Nap, SleepMethod } from '../../domain/types';
import { DIFFICULTY_LABELS, SLEEP_METHOD_LABELS, SLEEP_METHODS } from '../../domain/labels';
import { addManualNap, deleteNap, overlappingNaps, updateNap, validateNapTimes } from '../../logic/commands';
import { atTimeOnDay, formatDuration, formatTime, MINUTE } from '../../lib/time';
import { guarded } from '../../state/hooks';
import { useStore } from '../../state/store';
import { colors, font, space } from '../theme';
import { Button, Chip, ChipGroup, Field, Row, SectionLabel } from './basics';
import { Sheet, TimeAdjuster } from './TimeEditor';

/** Edit an existing nap, or create one manually (nap = null). */
export function NapEditor({ visible, nap, dayKey, onClose }: { visible: boolean; nap: Nap | null; dayKey: string; onClose: () => void }) {
  const { baby, data, apply } = useStore();
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState<number | null>(null);
  const [field, setField] = useState<'start' | 'end'>('start');
  const [method, setMethod] = useState<SleepMethod | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!visible) return;
    const s = nap?.start ?? atTimeOnDay(dayKey, '10:00');
    setStart(s);
    setEnd(nap ? nap.end : s + 45 * MINUTE);
    setMethod(nap?.method ?? null);
    setDifficulty(nap?.difficulty ?? null);
    setNote(nap?.note ?? '');
    setField('start');
  }, [visible, nap, dayKey]);

  if (!baby) return null;
  const overlaps = overlappingNaps(data.naps, start, end, nap?.id);

  const save = () => guarded(async () => {
    validateNapTimes(start, end);
    const now = Date.now();
    if (nap) await apply(updateNap(nap, { start, end, method, difficulty, note }, now));
    else await apply(addManualNap(baby.id, start, end ?? start + MINUTE, { method, difficulty, note }, now));
    onClose();
  });

  const remove = () => {
    if (!nap) return;
    Alert.alert('Alvás törlése', `Biztosan törlöd a ${formatTime(nap.start)}-kor kezdődő alvást?`, [
      { text: 'Mégse', style: 'cancel' },
      { text: 'Törlés', style: 'destructive', onPress: () => guarded(async () => { await apply(deleteNap(nap, Date.now())); onClose(); }) },
    ]);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={nap ? 'Alvás szerkesztése' : 'Alvás hozzáadása'}>
      <Row style={{ gap: space.s, justifyContent: 'center', marginBottom: space.s }}>
        <Chip label={`Elaludt ${formatTime(start)}`} selected={field === 'start'} onPress={() => setField('start')} color={colors.sleep} />
        <Chip label={`Felébredt ${end ? formatTime(end) : '–'}`} selected={field === 'end'} onPress={() => { setField('end'); if (end == null) setEnd(start + 30 * MINUTE); }} color={colors.wake} />
      </Row>
      {field === 'start'
        ? <TimeAdjuster value={start} onChange={setStart} baseKey={dayKey} />
        : <TimeAdjuster value={end ?? start} onChange={setEnd} baseKey={dayKey} />}
      <Text style={{ textAlign: 'center', color: colors.muted, marginTop: space.s }}>
        {end != null && end > start ? `Időtartam: ${formatDuration(end - start)}` : end == null ? 'Folyamatban' : 'Az ébredésnek az elalvás után kell lennie'}
      </Text>
      {overlaps.length ? <Text style={{ textAlign: 'center', color: colors.danger, fontSize: font.small, marginTop: 4 }}>Figyelem: átfedés egy másik alvással ({formatTime(overlaps[0].start)}).</Text> : null}
      <SectionLabel>Elalvás módja</SectionLabel>
      <ChipGroup<SleepMethod> value={method} onChange={setMethod} options={SLEEP_METHODS.map((m) => ({ value: m, label: SLEEP_METHOD_LABELS[m] }))} />
      <SectionLabel>Elalvás</SectionLabel>
      <ChipGroup<Difficulty> value={difficulty} onChange={setDifficulty} options={(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTY_LABELS[d] }))} />
      <View style={{ height: space.m }} />
      <Field label="Megjegyzés" value={note} onChangeText={setNote} multiline placeholder="pl. fogzik, zajos volt" />
      <Row style={{ gap: space.s }}>
        <Button label="Mégse" kind="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Mentés" kind="solid" onPress={save} style={{ flex: 1 }} />
      </Row>
      {nap ? <Button label="Alvás törlése" kind="ghost" color={colors.danger} onPress={remove} style={{ marginTop: space.s }} /> : null}
    </Sheet>
  );
}
