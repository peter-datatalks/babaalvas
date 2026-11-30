import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { dayStats, periodStats, rangeKeys, sleepSegments } from '../../logic/stats';
import { addDaysToKey, dayKey, formatDuration, formatShortDate, formatTime, MINUTE, minutesToHHMM, weekdayShort } from '../../lib/time';
import { useNow } from '../../state/hooks';
import { useStore } from '../../state/store';
import { Card, ChipGroup, Muted, Row, Screen, SectionLabel, Stat, Title } from '../../ui/components/basics';
import { PatternTimeline, SimpleBarChart, StackedBarChart } from '../../ui/components/Charts';
import { DayNav } from '../../ui/components/DayNav';
import { colors, font, space } from '../../ui/theme';

type View_ = 'day' | 'week' | 'month';

const dur = (m: number | null | undefined) => (m == null ? '–' : formatDuration(m * MINUTE));
const clock = (m: number | null) => (m == null ? '–' : minutesToHHMM(m));

export default function Stats() {
  const { index } = useStore();
  const now = useNow(60_000);
  const today = dayKey(now);
  const [view, setView] = useState<View_>('week');
  const [endKey, setEndKey] = useState(today);

  const days = view === 'day' ? 1 : view === 'week' ? 7 : 30;
  const keys = useMemo(() => rangeKeys(endKey, days), [endKey, days]);
  const stats = useMemo(() => periodStats(index, keys, now), [index, keys, now]);
  const ds = view === 'day' ? dayStats(index, endKey, now) : null;

  const shift = (dir: number) => {
    const next = addDaysToKey(endKey, dir * days);
    setEndKey(next > today ? today : next);
  };

  return (
    <Screen>
      <Title sub="Az alvási mintázat változása">Statisztikák</Title>
      <Row style={{ justifyContent: 'center', marginBottom: space.m }}>
        <ChipGroup<View_> allowNone={false} value={view} onChange={(v) => v && setView(v)}
          options={[{ value: 'day', label: 'Napi' }, { value: 'week', label: 'Heti' }, { value: 'month', label: 'Havi' }]} />
      </Row>

      {view === 'day' ? (
        <DayNav value={endKey} onChange={setEndKey} />
      ) : (
        <Row style={{ justifyContent: 'space-between', marginBottom: space.m }}>
          <Text onPress={() => shift(-1)} style={{ color: colors.lavender, fontWeight: '700', padding: space.s }}>◀ Korábbi</Text>
          <Text style={{ fontWeight: '700', color: colors.text }}>{formatShortDate(keys[0])} – {formatShortDate(keys[keys.length - 1])}</Text>
          <Text onPress={() => shift(1)} style={{ color: endKey < today ? colors.lavender : colors.faint, fontWeight: '700', padding: space.s }}>Későbbi ▶</Text>
        </Row>
      )}

      {ds ? (
        <>
          <Row style={{ gap: space.s, marginBottom: space.s }}>
            <Stat label="Reggeli kelés" value={formatTime(ds.wakeTime)} tone={colors.wakeSoft} />
            <Stat label="Esti elalvás" value={formatTime(ds.bedtime)} tone={colors.nightSoft} />
          </Row>
          <Row style={{ gap: space.s, marginBottom: space.s }}>
            <Stat label="Nappali alvások" value={String(ds.napCount)} tone={colors.sleepSoft} />
            <Stat label="Összes nappali" value={dur(ds.napMinutes)} tone={colors.sleepSoft} />
            <Stat label="Átlagos hossz" value={ds.napCount ? dur(ds.napMinutes / ds.napCount) : '–'} />
          </Row>
          <Row style={{ gap: space.s, marginBottom: space.m }}>
            <Stat label="Éjszakai alvás" value={dur(ds.nightSleepMinutes)} tone={colors.nightSoft} />
            <Stat label="Éjszakai ébredések" value={ds.nightWakings == null ? '–' : String(ds.nightWakings)} />
            <Stat label="Leghosszabb szakasz" value={dur(ds.longestStretchMinutes || null)} />
          </Row>
          <Card>
            <SectionLabel>A nap alvásai (0–24 óra)</SectionLabel>
            <PatternTimeline rows={[{ key: endKey, segments: sleepSegments(index, endKey, now) }]} />
          </Card>
          <Muted>Az „Éjszakai alvás” a nap estéjén kezdődő éjszakát jelenti, így semmi sem számolódik kétszer.</Muted>
        </>
      ) : (
        <>
          {stats.activeDays === 0 ? <Card><Muted>Ebben az időszakban még nincs rögzített adat.</Muted></Card> : null}
          <Row style={{ gap: space.s, marginBottom: space.s }}>
            <Stat label="Átl. nappali alvás / nap" value={dur(stats.avgNapMinutesPerDay)} tone={colors.sleepSoft} />
            <Stat label="Átl. éjszakai alvás" value={dur(stats.avgNightSleepMinutes)} tone={colors.nightSoft} />
          </Row>
          <Row style={{ gap: space.s, marginBottom: space.s }}>
            <Stat label="Átl. alvásszám / nap" value={stats.avgNapCount == null ? '–' : stats.avgNapCount.toFixed(1).replace('.', ',')} />
            <Stat label="Átl. alváshossz" value={dur(stats.avgNapLengthMinutes)} />
            <Stat label="Átl. éjszakai ébredés" value={stats.avgNightWakings == null ? '–' : stats.avgNightWakings.toFixed(1).replace('.', ',')} />
          </Row>
          <Row style={{ gap: space.s, marginBottom: space.m }}>
            <Stat label="Átl. reggeli kelés" value={clock(stats.avgWakeTime)} tone={colors.wakeSoft} />
            <Stat label="Átl. esti elalvás" value={clock(stats.avgBedtime)} tone={colors.nightSoft} />
            <Stat label="Leghosszabb szakasz" value={dur(stats.longestStretchMinutes)} />
          </Row>

          <Card>
            <SectionLabel>Napi alvásmennyiség</SectionLabel>
            <StackedBarChart
              series={[{ label: 'Nappali', color: colors.sleep }, { label: 'Éjszakai', color: colors.night }]}
              bars={stats.days.map((d) => ({ key: d.dayKey, label: view === 'week' ? weekdayShort(d.dayKey) : String(Number(d.dayKey.slice(8))), values: [d.napMinutes, d.nightSleepMinutes ?? 0] }))}
            />
          </Card>
          <Card>
            <SectionLabel>Éjszakai ébredések</SectionLabel>
            <SimpleBarChart color={colors.wake} unit="ébredés"
              bars={stats.days.map((d) => ({ key: d.dayKey, label: view === 'week' ? weekdayShort(d.dayKey) : String(Number(d.dayKey.slice(8))), value: d.nightWakings }))} />
          </Card>
          <Card>
            <SectionLabel>Nappali alvások száma</SectionLabel>
            <SimpleBarChart color={colors.sleep} unit="alvás"
              bars={stats.days.map((d) => ({ key: d.dayKey, label: view === 'week' ? weekdayShort(d.dayKey) : String(Number(d.dayKey.slice(8))), value: d.napCount || null }))} />
          </Card>
          <Card>
            <SectionLabel>Alvási mintázat</SectionLabel>
            <PatternTimeline rows={keys.map((k) => ({ key: k, segments: sleepSegments(index, k, now) }))} />
          </Card>
          <View style={{ paddingHorizontal: space.s }}>
            <Muted style={{ fontSize: font.tiny }}>Az átlagok csak a rögzített napokból számolódnak. Minden baba alvásigénye más – a számok a saját babád változását mutatják, nem egy elvárt normát.</Muted>
          </View>
        </>
      )}
    </Screen>
  );
}
