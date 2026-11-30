import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { Alert } from '../dialog';
import type { FeedingKind, Night, NightEvent, SleepMethod } from '../../domain/types';
import { FEEDING_KIND_LABELS, SLEEP_METHOD_LABELS, SLEEP_METHODS } from '../../domain/labels';
import { addManualNightEvent, deleteNightEvent, updateNightEvent } from '../../logic/commands';
import { formatDuration, formatTime, MINUTE } from '../../lib/time';
import { guarded } from '../../state/hooks';
import { useStore } from '../../state/store';
import { colors, space } from '../theme';
import { Button, Chip, ChipGroup, Field, Row, SectionLabel } from './basics';
import { Sheet, TimeAdjuster } from './TimeEditor';

export function EventEditor({ visible, event, night, newType, onClose }: {
  visible: boolean; event: NightEvent | null; night: Night; newType?: NightEvent['type']; onClose: () => void;
}) {
  const { apply } = useStore();
  const type = event?.type ?? newType ?? 'waking';
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState<number | null>(null);
  const [field, setField] = useState<'start' | 'end'>('start');
  const [kind, setKind] = useState<FeedingKind | null>(null);
  const [method, setMethod] = useState<SleepMethod | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!visible) return;
    const s = event?.start ?? (night.bedtime ?? Date.now()) + 3 * 60 * MINUTE;
    setStart(s);
    setEnd(event ? event.end : s + 20 * MINUTE);
    setKind(event?.feedingKind ?? (type === 'feeding' ? 'active' : null));
    setMethod(event?.backToSleepMethod ?? null);
    setNote(event?.note ?? '');
    setField('start');
  }, [visible, event, night, type]);

  const save = () => guarded(async () => {
    const now = Date.now();
    if (event) await apply(updateNightEvent(event, { start, end, feedingKind: kind, backToSleepMethod: method, note }, now));
    else {
      const cs = addManualNightEvent(night, type, start, end, kind, now);
      cs.events![0] = { ...cs.events![0], backToSleepMethod: method, note };
      await apply(cs);
    }
    onClose();
  });

  const remove = () => {
    if (!event) return;
    Alert.alert('Esemény törlése', 'Biztosan törlöd ezt az éjszakai eseményt?', [
      { text: 'Mégse', style: 'cancel' },
      { text: 'Törlés', style: 'destructive', onPress: () => guarded(async () => { await apply(deleteNightEvent(event, Date.now())); onClose(); }) },
    ]);
  };

  const isFeeding = type === 'feeding';
  return (
    <Sheet visible={visible} onClose={onClose} title={isFeeding ? (event ? 'Etetés szerkesztése' : 'Etetés hozzáadása') : (event ? 'Ébredés szerkesztése' : 'Ébredés hozzáadása')}>
      <Row style={{ gap: space.s, justifyContent: 'center', marginBottom: space.s }}>
        <Chip label={`${isFeeding ? 'Kezdete' : 'Felébredt'} ${formatTime(start)}`} selected={field === 'start'} onPress={() => setField('start')} color={colors.wake} />
        <Chip label={`${isFeeding ? 'Vége' : 'Visszaaludt'} ${end ? formatTime(end) : '–'}`} selected={field === 'end'} onPress={() => { setField('end'); if (end == null) setEnd(start + 15 * MINUTE); }} color={colors.night} />
      </Row>
      {field === 'start'
        ? <TimeAdjuster value={start} onChange={setStart} baseKey={night.nightKey} />
        : <TimeAdjuster value={end ?? start} onChange={setEnd} baseKey={night.nightKey} />}
      <Text style={{ textAlign: 'center', color: colors.muted, marginTop: space.s }}>{end != null ? `Időtartam: ${formatDuration(end - start)}` : 'Folyamatban'}</Text>
      {isFeeding ? (
        <>
          <SectionLabel>Jellege</SectionLabel>
          <ChipGroup<FeedingKind> value={kind} onChange={setKind} options={(['active', 'comfort'] as FeedingKind[]).map((k) => ({ value: k, label: FEEDING_KIND_LABELS[k] }))} />
        </>
      ) : (
        <>
          <SectionLabel>Visszaalvás módja</SectionLabel>
          <ChipGroup<SleepMethod> value={method} onChange={setMethod} options={SLEEP_METHODS.map((m) => ({ value: m, label: SLEEP_METHOD_LABELS[m] }))} />
        </>
      )}
      <Field label="Megjegyzés" value={note} onChangeText={setNote} style={{ marginTop: space.m }} />
      <Row style={{ gap: space.s }}>
        <Button label="Mégse" kind="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Mentés" kind="solid" onPress={save} style={{ flex: 1 }} />
      </Row>
      {event ? <Button label="Törlés" kind="ghost" color={colors.danger} onPress={remove} style={{ marginTop: space.s }} /> : null}
    </Sheet>
  );
}
