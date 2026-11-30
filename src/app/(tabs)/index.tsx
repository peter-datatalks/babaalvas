import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Difficulty, SleepMethod } from '../../domain/types';
import { DIFFICULTY_LABELS, SLEEP_METHOD_LABELS, SLEEP_METHODS } from '../../domain/labels';
import { statusFor } from '../../logic/calculator';
import {
  backToSleep, endNap, morningWake, nightWaking, staleRecords, startNap, startNight, updateNap,
} from '../../logic/commands';
import { buildDay, napMinutes } from '../../logic/dayModel';
import {
  babyAge, floorToMinute, formatAge, formatCountdown, formatDuration, formatLongDate, formatTime, MINUTE,
} from '../../lib/time';
import { guarded, useNow, useToday } from '../../state/hooks';
import { useStore } from '../../state/store';
import { AdviceCard } from '../../ui/components/AdviceCard';
import { BigButton, Button, Card, ChipGroup, Muted, Row, Screen, SectionLabel, Stat } from '../../ui/components/basics';
import { TimeEditorModal } from '../../ui/components/TimeEditor';
import { colors, font, radius, space } from '../../ui/theme';

type EditTarget = null | 'morningWake' | 'napStartPast' | 'napEndPast' | 'napStart' | 'bedtimePast';

export default function Home() {
  const store = useStore();
  const { baby, data, index, apply } = store;
  const now = useNow(1000);
  const { state, todayKey, recommendation: rec, lastNight } = useToday(now);
  const [edit, setEdit] = useState<EditTarget>(null);
  const [sleepKind, setSleepKind] = useState<'nap' | 'night' | null>(null);
  const [whyOpen, setWhyOpen] = useState(false);
  if (!baby) return null;

  const age = babyAge(baby.birthDate, now);
  const today = buildDay(index, todayKey);
  const doneNaps = today.naps.filter((n) => n.end != null);
  const napTotal = doneNaps.reduce((s, n) => s + napMinutes(n), 0);
  const stale = staleRecords(index, now);
  const t = floorToMinute(now);
  const kind = sleepKind ?? (rec?.kind === 'bedtime' ? 'night' : 'nap');

  const fallAsleep = (at: number) =>
    guarded(async () => {
      await apply(kind === 'night' ? startNight(data, baby.id, at, Date.now()) : startNap(data, baby.id, at, Date.now()));
      setSleepKind(null);
    });

  const save = async (ts: number | null) => {
    const target = edit;
    setEdit(null);
    if (ts == null) return;
    await guarded(async () => {
      if (target === 'morningWake') await apply(morningWake(data, baby.id, ts, Date.now()));
      if (target === 'napStartPast') await fallAsleep(ts);
      if (target === 'bedtimePast') await apply(startNight(data, baby.id, ts, Date.now()));
      if (state.kind === 'napping') {
        if (target === 'napEndPast') await apply(endNap(state.nap, ts, Date.now()));
        if (target === 'napStart') await apply(updateNap(state.nap, { start: ts }, Date.now()));
      }
    });
  };

  const editorTitle: Record<Exclude<EditTarget, null>, string> = {
    morningWake: 'Reggeli kelés időpontja',
    napStartPast: 'Mikor aludt el?',
    napEndPast: 'Mikor ébredt fel?',
    napStart: 'Elalvás időpontja',
    bedtimePast: 'Esti elalvás időpontja',
  };
  const editorValue =
    edit === 'morningWake' ? today.wakeTime ?? t
      : edit === 'napStart' && state.kind === 'napping' ? state.nap.start
        : t;

  return (
    <Screen>
      <View style={{ marginBottom: space.m }}>
        <Text style={styles.date}>{formatLongDate(todayKey)}</Text>
        <Text style={styles.babyLine}>{baby.name} · {formatAge(age)}</Text>
      </View>

      {(stale.staleNap || stale.staleNight) && (
        <Card tone={colors.butterSoft}>
          <Text style={styles.warnTitle}>Nyitva maradt egy alvás</Text>
          <Muted>
            {stale.staleNap
              ? `Egy nappali alvás ${formatTime(stale.staleNap.start)} óta nincs lezárva. `
              : `Egy éjszakai alvás ${formatTime(stale.staleNight!.bedtime)} óta nincs lezárva. `}
            Javítsd ki a {stale.staleNap ? 'Alvásnaplóban' : 'Éjszaka fülön'}, hogy pontos legyen a számítás.
          </Muted>
          <Button small label="Javítás" onPress={() => router.push(stale.staleNap ? '/naplo' : '/ejszaka')} style={{ alignSelf: 'flex-start', marginTop: space.s }} />
        </Card>
      )}

      {state.kind === 'needsMorningWake' && (
        <>
          <Card tone={colors.wakeSoft}>
            <Text style={styles.cardTitle}>Jó reggelt! ☀️</Text>
            <Text style={styles.cardText}>A nap a reggeli keléssel indul. Mikor ébredt {baby.name}?</Text>
          </Card>
          <BigButton label="FELÉBREDT" sub="Reggeli kelés most" color={colors.wake} onPress={() => guarded(() => apply(morningWake(data, baby.id, t, Date.now())))} />
          <Button label="Korábban ébredt – időpont megadása" kind="ghost" onPress={() => setEdit('morningWake')} />
          <Muted style={{ textAlign: 'center', marginTop: space.l }}>
            Szokásos kelés: {baby.usualWakeTime}. A reggeli kelés után azonnal számoljuk az első altatás idejét.
          </Muted>
          <Button label="Már alszik napközben? Elalvás rögzítése" kind="ghost" small onPress={() => setEdit('napStartPast')} style={{ marginTop: space.l }} />
        </>
      )}

      {state.kind === 'awake' && rec && (
        <>
          <NextSleepCard rec={rec} now={now} />
          <Row style={{ gap: space.s, marginBottom: space.m }}>
            <Pressable style={{ flex: 1 }} onPress={() => setEdit('morningWake')} accessibilityLabel="Reggeli kelés szerkesztése">
              <Stat label="Reggeli kelés ✎" value={formatTime(state.wakeTime)} tone={colors.wakeSoft} />
            </Pressable>
            <Stat label="Ébren" value={formatDuration(now - state.since)} />
            <Stat label={`${doneNaps.length} alvás ma`} value={formatDuration(napTotal * MINUTE)} tone={colors.sleepSoft} />
          </Row>

          <Row style={{ gap: space.s, marginBottom: space.s, justifyContent: 'center' }}>
            <ChipGroup allowNone={false} value={kind} onChange={(v) => v && setSleepKind(v)} color={colors.sleep}
              options={[{ value: 'nap', label: 'Nappali alvás' }, { value: 'night', label: 'Esti lefekvés' }]} />
          </Row>
          <BigButton label="ELALUDT" sub={kind === 'night' ? 'Éjszakai alvás indítása' : 'Nappali alvás indítása'} color={kind === 'night' ? colors.night : colors.sleep}
            onPress={() => fallAsleep(t)} />
          <Button label="Elfelejtetted? Elalvás időpontjának megadása" kind="ghost" small onPress={() => setEdit('napStartPast')} />

          <View style={{ height: space.l }} />
          <AdviceCard rec={rec} ageWeeks={age.weeks} feeding={baby.feedingType} lastNight={lastNight} now={now} />

          <Card>
            <Pressable onPress={() => setWhyOpen((o) => !o)} accessibilityRole="button">
              <Text style={{ color: colors.lavender, fontWeight: '700' }}>Miért ez az ajánlás? {whyOpen ? '▲' : '▼'}</Text>
            </Pressable>
            {whyOpen && (
              <View style={{ marginTop: space.s }}>
                <Muted>Korcsoport: {rec.profile.label} · napszak: {rec.periodLabel}</Muted>
                <Muted>Kiinduló ébrenléti ablak: {rec.baseWindow.min}–{rec.baseWindow.max} perc</Muted>
                {rec.adjustments.map((a) => (
                  <Muted key={a.label}>• {a.label}{a.minutes ? ` (${a.minutes > 0 ? '+' : ''}${a.minutes} perc)` : ''}</Muted>
                ))}
                <Muted>Végső ablak: {rec.window.min}–{rec.window.max} perc ébrenlét</Muted>
                <Muted>Szokásos napi alvásszám ebben a korban: {rec.profile.napsPerDay.min}–{rec.profile.napsPerDay.max}</Muted>
                {rec.historySamples ? <Muted>Felhasznált korábbi minták: {rec.historySamples}</Muted> : <Muted>Pár nap naplózás után a korábbi napok mintázatát is figyelembe vesszük.</Muted>}
                <Muted style={{ marginTop: space.s }}>Az egyéni korrekciót a Beállításokban módosíthatod.</Muted>
              </View>
            )}
          </Card>
        </>
      )}

      {state.kind === 'napping' && (
        <>
          <Card tone={colors.sleepSoft}>
            <Text style={styles.cardTitle}>💤 Alszik</Text>
            <Text style={styles.bigTimer}>{formatCountdown(now - state.nap.start)}</Text>
            <Pressable onPress={() => setEdit('napStart')} accessibilityLabel="Elalvás időpontjának szerkesztése">
              <Text style={styles.cardText}>Elaludt: <Text style={{ fontWeight: '700' }}>{formatTime(state.nap.start)}</Text> ✎</Text>
            </Pressable>
            <Muted style={{ marginTop: 4 }}>Ma eddig: {doneNaps.length} alvás · {formatDuration(napTotal * MINUTE)}</Muted>
          </Card>
          <BigButton label="FELÉBREDT" sub="Az alvás vége most" color={colors.wake} onPress={() => guarded(() => apply(endNap(state.nap, Math.max(t, state.nap.start + MINUTE), Date.now())))} />
          <Button label="Korábban ébredt – időpont megadása" kind="ghost" small onPress={() => setEdit('napEndPast')} />
          <Card style={{ marginTop: space.l }}>
            <SectionLabel>Hogyan aludt el?</SectionLabel>
            <ChipGroup<SleepMethod> value={state.nap.method} onChange={(m) => guarded(() => apply(updateNap(state.nap, { method: m }, Date.now())))}
              options={SLEEP_METHODS.map((m) => ({ value: m, label: SLEEP_METHOD_LABELS[m] }))} />
            <SectionLabel>Elalvás</SectionLabel>
            <ChipGroup<Difficulty> value={state.nap.difficulty} onChange={(d) => guarded(() => apply(updateNap(state.nap, { difficulty: d }, Date.now())))}
              options={(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTY_LABELS[d] }))} />
          </Card>
        </>
      )}

      {state.kind === 'nightSleep' && (
        <NightNow state={state} now={now} onMorning={() => guarded(() => apply(morningWake(data, baby.id, t, Date.now())))}
          onWaking={() => guarded(() => apply(nightWaking(index, state.night, t, Date.now())))}
          onBack={() => guarded(() => apply(backToSleep(index, state.night, t, null, Date.now())))}
          onMorningPast={() => setEdit('morningWake')} />
      )}

      <TimeEditorModal visible={edit != null} title={edit ? editorTitle[edit] : ''} value={editorValue} onClose={() => setEdit(null)} onSave={save} />
    </Screen>
  );
}

function NextSleepCard({ rec, now }: { rec: NonNullable<ReturnType<typeof useToday>['recommendation']>; now: number }) {
  const status = statusFor(now, rec.earliest, rec.latest);
  const tone = status === 'overdue' ? colors.roseSoft : status === 'inWindow' ? colors.mintSoft : colors.lavenderSoft;
  let line: string;
  if (status === 'early' || status === 'soon') line = `még ${formatCountdown(rec.earliest - now)} a kezdetéig`;
  else if (status === 'inWindow') line = `Most ideális · még ${formatCountdown(rec.latest - now)}`;
  else line = `Túl a becsült időn (+${formatDuration(now - rec.latest)}) – figyeld a jeleit`;
  return (
    <View style={[styles.nextCard, { backgroundColor: tone }]}>
      <Text style={styles.nextLabel}>{rec.kind === 'bedtime' ? '🌙 Esti lefekvés' : 'Következő altatás'}</Text>
      <Text style={styles.nextRange} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Ajánlott időszak ${formatTime(rec.earliest)} és ${formatTime(rec.latest)} között`}>
        {formatTime(rec.earliest)} – {formatTime(rec.latest)}
      </Text>
      <Text style={styles.countdown}>{line}</Text>
      <Text style={styles.nextMeta}>{rec.periodLabel} · {rec.window.min}–{rec.window.max} perc ébrenlét · becslés</Text>
    </View>
  );
}

function NightNow({ state, now, onMorning, onWaking, onBack, onMorningPast }: {
  state: Extract<ReturnType<typeof useToday>['state'], { kind: 'nightSleep' }>; now: number;
  onMorning: () => void; onWaking: () => void; onBack: () => void; onMorningPast: () => void;
}) {
  const hour = new Date(now).getHours();
  const morningish = hour >= 4 && hour < 12;
  const awake = state.openWaking != null;
  return (
    <>
      <Card tone={colors.nightSoft}>
        <Text style={styles.cardTitle}>🌙 Éjszakai alvás</Text>
        <Text style={styles.cardText}>Elaludt: <Text style={{ fontWeight: '700' }}>{formatTime(state.night.bedtime)}</Text> · {formatDuration(now - (state.night.bedtime ?? now))}</Text>
        {awake ? <Text style={[styles.cardText, { marginTop: 4 }]}>Most ébren van ({formatTime(state.openWaking!.start)} óta){state.openFeeding ? ' · etetés folyamatban' : ''}</Text> : null}
      </Card>
      {awake ? (
        <BigButton label="VISSZAALUDT" sub="Az éjszakai ébredés vége" color={colors.night} onPress={onBack} />
      ) : morningish ? (
        <BigButton label="FELÉBREDT" sub="Reggeli kelés – indul a nap" color={colors.wake} onPress={onMorning} />
      ) : (
        <BigButton label="FELÉBREDT" sub="Éjszakai ébredés" color={colors.wake} onPress={onWaking} />
      )}
      <Row style={{ gap: space.s }}>
        {!morningish || awake ? <Button label="Reggeli kelés" kind="ghost" small onPress={onMorning} style={{ flex: 1 }} /> : <Button label="Csak éjszakai ébredés" kind="ghost" small onPress={onWaking} style={{ flex: 1 }} />}
        <Button label="Korábbi kelés…" kind="ghost" small onPress={onMorningPast} style={{ flex: 1 }} />
      </Row>
      <Button label="Részletes éjszakai napló (etetés, visszaalvás) →" kind="soft" onPress={() => router.push('/ejszaka')} style={{ marginTop: space.l }} />
    </>
  );
}

const styles = StyleSheet.create({
  date: { fontSize: font.small, color: colors.muted, fontWeight: '600' },
  babyLine: { fontSize: font.title, color: colors.text, fontWeight: '800', marginTop: 2 },
  cardTitle: { fontSize: font.h2, fontWeight: '800', color: colors.text, marginBottom: 4 },
  cardText: { fontSize: font.body, color: colors.text },
  warnTitle: { fontSize: font.body, fontWeight: '700', color: colors.text, marginBottom: 4 },
  bigTimer: { fontSize: font.huge, fontWeight: '800', color: colors.night, fontVariant: ['tabular-nums'], marginVertical: space.s },
  nextCard: { borderRadius: radius.l, padding: space.xl, marginBottom: space.m, alignItems: 'center' },
  nextLabel: { fontSize: font.body, fontWeight: '700', color: colors.muted },
  nextRange: { fontSize: 36, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'], marginVertical: space.xs },
  countdown: { fontSize: font.h2, fontWeight: '700', color: colors.lavender, fontVariant: ['tabular-nums'] },
  nextMeta: { fontSize: font.tiny, color: colors.muted, marginTop: space.s, textAlign: 'center' },
});
