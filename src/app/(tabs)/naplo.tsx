import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Nap } from '../../domain/types';
import { DIFFICULTY_LABELS, SLEEP_METHOD_LABELS } from '../../domain/labels';
import { morningWake, updateNight } from '../../logic/commands';
import { buildDay, napMinutes } from '../../logic/dayModel';
import { classifyNap, profileAt } from '../../logic/calculator';
import { atTimeOnDay, dayKey, formatDuration, formatTime, MINUTE } from '../../lib/time';
import { guarded, useNow } from '../../state/hooks';
import { useStore } from '../../state/store';
import { Button, Card, Muted, Row, Screen, Stat, Title } from '../../ui/components/basics';
import { DayNav } from '../../ui/components/DayNav';
import { NapEditor } from '../../ui/components/NapEditor';
import { TimeEditorModal } from '../../ui/components/TimeEditor';
import { colors, font, space } from '../../ui/theme';

export default function SleepLog() {
  const { baby, index, data, apply } = useStore();
  const now = useNow(30_000);
  const [key, setKey] = useState(dayKey(now));
  const [editing, setEditing] = useState<Nap | null>(null);
  const [adding, setAdding] = useState(false);
  const [editWake, setEditWake] = useState(false);
  if (!baby) return null;

  const day = buildDay(index, key);
  const done = day.naps.filter((n) => n.end != null);
  const total = done.reduce((s, n) => s + napMinutes(n), 0);
  const profile = profileAt(baby.birthDate, atTimeOnDay(key, '12:00'));

  const saveWake = (ts: number | null) => {
    setEditWake(false);
    if (ts == null) return;
    guarded(() => apply(day.morningNight ? updateNight(day.morningNight, { wakeTime: ts }, Date.now()) : morningWake(data, baby.id, ts, Date.now())));
  };

  return (
    <Screen>
      <Title sub="Koppints egy alvásra a szerkesztéshez">Alvásnapló</Title>
      <DayNav value={key} onChange={setKey} />

      <Row style={{ gap: space.s, marginBottom: space.m }}>
        <Stat label="Nappali alvások" value={String(done.length)} tone={colors.sleepSoft} />
        <Stat label="Összesen" value={formatDuration(total * MINUTE)} tone={colors.sleepSoft} />
        <Stat label="Átlag" value={done.length ? formatDuration((total / done.length) * MINUTE) : '–'} />
      </Row>

      <Pressable onPress={() => setEditWake(true)} accessibilityRole="button">
        <Card tone={colors.wakeSoft}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: font.body, fontWeight: '700', color: colors.text }}>☀️ Reggeli kelés</Text>
            <Text style={{ fontSize: font.h2, fontWeight: '800', color: colors.text }}>{formatTime(day.wakeTime)} ✎</Text>
          </Row>
        </Card>
      </Pressable>

      {day.naps.length === 0 ? <Muted style={{ textAlign: 'center', marginVertical: space.l }}>Ezen a napon még nincs rögzített nappali alvás.</Muted> : null}

      {day.naps.map((n, i) => {
        const mins = napMinutes(n, now);
        const q = n.end != null ? classifyNap(mins, profile) : null;
        return (
          <Pressable key={n.id} onPress={() => setEditing(n)} accessibilityRole="button" accessibilityLabel={`${i + 1}. alvás szerkesztése`}>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ fontSize: font.small, color: colors.muted, fontWeight: '700' }}>{i + 1}. alvás{q === 'short' ? ' · rövid' : q === 'long' ? ' · hosszú' : ''}</Text>
                  <Text style={{ fontSize: font.title, fontWeight: '800', color: colors.text }}>{formatTime(n.start)} – {n.end ? formatTime(n.end) : 'alszik'}</Text>
                </View>
                <Text style={{ fontSize: font.h2, fontWeight: '700', color: colors.sleep }}>{formatDuration(mins * MINUTE)}</Text>
              </Row>
              {(n.method || n.difficulty || n.note) ? (
                <Muted style={{ marginTop: 4 }}>{[n.method && SLEEP_METHOD_LABELS[n.method], n.difficulty && DIFFICULTY_LABELS[n.difficulty], n.note].filter(Boolean).join(' · ')}</Muted>
              ) : null}
            </Card>
          </Pressable>
        );
      })}

      <Button label="+ Alvás hozzáadása" onPress={() => setAdding(true)} />

      <Card tone={colors.nightSoft} style={{ marginTop: space.l }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontSize: font.body, fontWeight: '700', color: colors.text }}>🌙 Esti elalvás</Text>
          <Text style={{ fontSize: font.h2, fontWeight: '800', color: colors.text }}>{formatTime(day.bedtime)}</Text>
        </Row>
        <Button small kind="ghost" label="Éjszaka részletei →" onPress={() => router.push('/ejszaka')} style={{ alignSelf: 'flex-start', marginTop: space.s }} />
      </Card>

      <NapEditor visible={editing != null || adding} nap={editing} dayKey={key} onClose={() => { setEditing(null); setAdding(false); }} />
      <TimeEditorModal visible={editWake} title="Reggeli kelés" value={day.wakeTime ?? atTimeOnDay(key, baby.usualWakeTime)} baseKey={key} onClose={() => setEditWake(false)} onSave={saveWake} />
    </Screen>
  );
}
