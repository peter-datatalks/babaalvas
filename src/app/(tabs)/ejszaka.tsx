import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Alert } from '../../ui/dialog';
import type { FeedingKind, NightEvent, SleepMethod } from '../../domain/types';
import { FEEDING_KIND_LABELS, SLEEP_METHOD_LABELS, SLEEP_METHODS } from '../../domain/labels';
import {
  addManualNight, backToSleep, deleteNight, feedingEnd, feedingStart, morningWake, nightWaking, openEvents, startNight, updateNight,
} from '../../logic/commands';
import { summarizeNight } from '../../logic/night';
import { addDaysToKey, atTimeOnDay, dayKey, floorToMinute, formatDuration, formatTime, MINUTE } from '../../lib/time';
import { guarded, useNow } from '../../state/hooks';
import { useStore } from '../../state/store';
import { BigButton, Button, Card, ChipGroup, Muted, Row, Screen, SectionLabel, Stat, Title } from '../../ui/components/basics';
import { DayNav } from '../../ui/components/DayNav';
import { EventEditor } from '../../ui/components/EventEditor';
import { TimeEditorModal } from '../../ui/components/TimeEditor';
import { colors, font, space } from '../../ui/theme';

type TimeTarget = null | 'bedtime' | 'wake' | 'newNight';

export default function NightScreen() {
  const { baby, index, data, apply } = useStore();
  const now = useNow(1000);
  const defaultKey = index.openNight?.nightKey ?? (new Date(now).getHours() < 14 ? addDaysToKey(dayKey(now), -1) : dayKey(now));
  const [key, setKey] = useState<string | null>(null);
  const nightKey = key ?? defaultKey;
  const [timeTarget, setTimeTarget] = useState<TimeTarget>(null);
  const [editEvent, setEditEvent] = useState<NightEvent | null>(null);
  const [newEventType, setNewEventType] = useState<NightEvent['type'] | null>(null);
  const [backMethod, setBackMethod] = useState<SleepMethod | null>(null);
  if (!baby) return null;

  const night = index.nightByKey.get(nightKey) ?? null;
  const events = night ? index.eventsByNight.get(night.id) ?? [] : [];
  const summary = night ? summarizeNight(night, events, now) : null;
  const isOpen = night != null && night.bedtime != null && night.wakeTime == null && index.openNight?.id === night.id;
  const { openWaking, openFeeding } = night ? openEvents(index, night.id) : { openWaking: null, openFeeding: null };
  const t = floorToMinute(now);
  const run = (fn: () => Promise<void>) => guarded(fn);

  const saveTime = (ts: number | null) => {
    const target = timeTarget;
    setTimeTarget(null);
    run(async () => {
      const n = Date.now();
      if (target === 'newNight') {
        if (ts == null) return;
        const isTonight = nightKey === dayKey(n) || (ts > n - 12 * 60 * MINUTE && !index.openNight);
        if (isTonight && ts <= n) await apply(startNight(data, baby.id, ts, n));
        else await apply(addManualNight(data, baby.id, ts, atTimeOnDay(addDaysToKey(nightKey, 1), baby.usualWakeTime), n));
      } else if (night && target === 'bedtime') {
        await apply(updateNight(night, { bedtime: ts }, n));
      } else if (night && target === 'wake') {
        if (ts != null && night.wakeTime == null && isOpen) await apply(morningWake(data, baby.id, ts, n));
        else await apply(updateNight(night, { wakeTime: ts }, n));
      }
    });
  };

  const confirmDelete = () => {
    if (!night) return;
    Alert.alert('Éjszaka törlése', 'Biztosan törlöd ezt az éjszakát az összes eseményével együtt? Ez nem vonható vissza.', [
      { text: 'Mégse', style: 'cancel' },
      { text: 'Törlés', style: 'destructive', onPress: () => run(() => apply(deleteNight(night, events, Date.now()))) },
    ]);
  };

  return (
    <Screen>
      <Title sub="Esti elalvás, éjszakai ébredések és etetések">Éjszaka</Title>
      <DayNav value={nightKey} onChange={setKey} label="ESTE →" />

      {!night ? (
        <Card>
          <Text style={{ fontSize: font.body, color: colors.text, marginBottom: space.m }}>Erre az estére még nincs rögzített éjszaka.</Text>
          <Button kind="solid" color={colors.night} label="Esti elalvás rögzítése" onPress={() => setTimeTarget('newNight')} />
          <Muted style={{ marginTop: space.s }}>Tipp: este a Főoldalon az „Esti lefekvés” + ELALUDT gomb egy érintéssel elindítja az éjszakát.</Muted>
        </Card>
      ) : (
        <>
          <Card tone={colors.nightSoft}>
            <Pressable onPress={() => setTimeTarget('bedtime')} accessibilityRole="button">
              <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text style={{ fontSize: font.body, color: colors.text, fontWeight: '600' }}>🌙 Esti elalvás</Text>
                <Text style={{ fontSize: font.title, fontWeight: '800', color: colors.text }}>{formatTime(night.bedtime)} ✎</Text>
              </Row>
            </Pressable>
            <Pressable onPress={() => setTimeTarget('wake')} accessibilityRole="button">
              <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text style={{ fontSize: font.body, color: colors.text, fontWeight: '600' }}>☀️ Reggeli kelés</Text>
                <Text style={{ fontSize: font.title, fontWeight: '800', color: colors.text }}>{night.wakeTime ? formatTime(night.wakeTime) : isOpen ? 'alszik' : '–'} ✎</Text>
              </Row>
            </Pressable>
            <SectionLabel>Esti elalvás módja</SectionLabel>
            <ChipGroup<SleepMethod> value={night.method} onChange={(m) => run(() => apply(updateNight(night, { method: m }, Date.now())))}
              options={SLEEP_METHODS.map((m) => ({ value: m, label: SLEEP_METHOD_LABELS[m] }))} />
          </Card>

          {isOpen && (
            <Card>
              {openWaking ? (
                <>
                  <Text style={{ fontSize: font.h2, fontWeight: '800', color: colors.text }}>Ébren van {formatTime(openWaking.start)} óta</Text>
                  <Muted>{formatDuration(now - openWaking.start)}{openFeeding ? ` · ${openFeeding.feedingKind ? FEEDING_KIND_LABELS[openFeeding.feedingKind].toLowerCase() : 'etetés'} ${formatTime(openFeeding.start)} óta` : ''}</Muted>
                </>
              ) : (
                <Text style={{ fontSize: font.h2, fontWeight: '800', color: colors.text }}>Alszik · {formatDuration(now - Math.max(night.bedtime ?? now, ...events.map((e) => e.end ?? 0)))} óta egyben</Text>
              )}
              <View style={{ height: space.m }} />
              {!openWaking && <BigButton label="FELÉBREDT" sub="Éjszakai ébredés" color={colors.wake} onPress={() => run(() => apply(nightWaking(index, night, t, Date.now())))} />}

              {openFeeding ? (
                <>
                  <SectionLabel>Etetés jellege</SectionLabel>
                  <ChipGroup<FeedingKind> allowNone={false} value={openFeeding.feedingKind} onChange={(k) => run(() => apply(feedingEnd(index, night, Math.max(t, openFeeding.start), k, Date.now())))}
                    options={(['active', 'comfort'] as FeedingKind[]).map((k) => ({ value: k, label: `${FEEDING_KIND_LABELS[k]} – vége` }))} />
                  <Button label="Szoptatás vége" color={colors.night} onPress={() => run(() => apply(feedingEnd(index, night, Math.max(t, openFeeding.start), null, Date.now())))} style={{ marginTop: space.s }} />
                </>
              ) : (
                <Row style={{ gap: space.s }}>
                  <Button label="Szoptatás: aktív evés" small onPress={() => run(() => apply(feedingStart(index, night, t, 'active', Date.now())))} style={{ flex: 1 }} />
                  <Button label="Komfortszopizás" small onPress={() => run(() => apply(feedingStart(index, night, t, 'comfort', Date.now())))} style={{ flex: 1 }} />
                </Row>
              )}

              {openWaking && (
                <>
                  <SectionLabel>Hogyan aludt vissza?</SectionLabel>
                  <ChipGroup<SleepMethod> value={backMethod} onChange={setBackMethod} options={SLEEP_METHODS.map((m) => ({ value: m, label: SLEEP_METHOD_LABELS[m] }))} />
                  <View style={{ height: space.m }} />
                  <BigButton label="VISSZAALUDT" color={colors.night} onPress={() => run(async () => { await apply(backToSleep(index, night, Math.max(t, openWaking.start), backMethod, Date.now())); setBackMethod(null); })} />
                </>
              )}
              <Button label="☀️ Reggeli kelés most" kind="ghost" onPress={() => run(() => apply(morningWake(data, baby.id, t, Date.now())))} style={{ marginTop: space.s }} />
            </Card>
          )}

          {summary && (
            <>
              <Row style={{ gap: space.s, marginBottom: space.s }}>
                <Stat label="Teljes alvás" value={summary.totalSleepMinutes != null ? formatDuration(summary.totalSleepMinutes * MINUTE) : '–'} tone={colors.nightSoft} />
                <Stat label="Leghosszabb szakasz" value={summary.longestStretchMinutes != null ? formatDuration(summary.longestStretchMinutes * MINUTE) : '–'} tone={colors.nightSoft} />
              </Row>
              <Row style={{ gap: space.s, marginBottom: space.m }}>
                <Stat label="Ébredések" value={String(summary.wakings)} />
                <Stat label="Etetések" value={`${summary.feedings}${summary.comfortFeedings ? ` (${summary.comfortFeedings} komfort)` : ''}`} />
                <Stat label="Ébren éjjel" value={formatDuration(summary.awakeMinutes * MINUTE)} />
              </Row>
              {summary.stretches.length > 0 && (
                <Card>
                  <SectionLabel>Alvási szakaszok (két ébredés között)</SectionLabel>
                  {summary.stretches.map((s) => (
                    <Row key={s.start} style={{ justifyContent: 'space-between', paddingVertical: 3 }}>
                      <Text style={{ color: colors.text }}>{formatTime(s.start)} – {formatTime(s.end)}</Text>
                      <Text style={{ color: colors.night, fontWeight: '700' }}>{formatDuration(s.end - s.start)}</Text>
                    </Row>
                  ))}
                </Card>
              )}
            </>
          )}

          <Card>
            <SectionLabel>Éjszakai események</SectionLabel>
            {events.length === 0 ? <Muted>Nincs rögzített ébredés vagy etetés.</Muted> : null}
            {events.map((e) => (
              <Pressable key={e.id} onPress={() => setEditEvent(e)} accessibilityRole="button">
                <Row style={{ justifyContent: 'space-between', paddingVertical: space.s, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>
                      {e.type === 'waking' ? '👀 Ébredés' : `🍼 ${e.feedingKind ? FEEDING_KIND_LABELS[e.feedingKind] : 'Etetés'}`} · {formatTime(e.start)}–{e.end ? formatTime(e.end) : 'most'}
                    </Text>
                    {e.backToSleepMethod || e.note ? <Muted>{[e.backToSleepMethod && `visszaalvás: ${SLEEP_METHOD_LABELS[e.backToSleepMethod].toLowerCase()}`, e.note].filter(Boolean).join(' · ')}</Muted> : null}
                  </View>
                  <Text style={{ color: colors.muted }}>{formatDuration((e.end ?? now) - e.start)} ✎</Text>
                </Row>
              </Pressable>
            ))}
            <Row style={{ gap: space.s, marginTop: space.m }}>
              <Button small label="+ Ébredés" onPress={() => setNewEventType('waking')} style={{ flex: 1 }} />
              <Button small label="+ Etetés" onPress={() => setNewEventType('feeding')} style={{ flex: 1 }} />
            </Row>
          </Card>
          <Button label="Éjszaka törlése" kind="ghost" color={colors.danger} onPress={confirmDelete} />
        </>
      )}

      <TimeEditorModal
        visible={timeTarget != null}
        title={timeTarget === 'wake' ? 'Reggeli kelés' : 'Esti elalvás'}
        value={timeTarget === 'bedtime' ? night?.bedtime ?? atTimeOnDay(nightKey, baby.usualBedtime)
          : timeTarget === 'wake' ? night?.wakeTime ?? t
            : nightKey === dayKey(now) ? t : atTimeOnDay(nightKey, baby.usualBedtime)}
        baseKey={timeTarget === 'wake' ? addDaysToKey(nightKey, 1) : nightKey}
        allowClear={timeTarget === 'wake' && night?.wakeTime != null}
        clearLabel="Reggeli kelés törlése (még alszik)"
        onClose={() => setTimeTarget(null)}
        onSave={saveTime}
      />
      {night && (
        <EventEditor visible={editEvent != null || newEventType != null} event={editEvent} night={night} newType={newEventType ?? undefined}
          onClose={() => { setEditEvent(null); setNewEventType(null); }} />
      )}
    </Screen>
  );
}
