import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { ageBand, DISCLAIMER, sleepyCues, suggestedMethods, tipLibrary } from '../logic/tips';
import { babyAge, formatAge } from '../lib/time';
import { useStore } from '../state/store';
import { Card, Muted, SectionLabel } from '../ui/components/basics';
import { colors, font, space } from '../ui/theme';

export default function Tips() {
  const { baby } = useStore();
  if (!baby) return null;
  const age = babyAge(baby.birthDate, Date.now());
  const band = ageBand(age.weeks);
  const cues = sleepyCues(band);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space.l, paddingBottom: space.xxl * 2 }} contentInsetAdjustmentBehavior="automatic">
      <Muted style={{ marginBottom: space.m }}>{baby.name} most {formatAge(age)} – a tanácsok ehhez az életkorhoz igazodnak. Kíméletes módszerek, sírni hagyás nélkül.</Muted>
      <Card>
        <SectionLabel>Az álmosság korai jelei</SectionLabel>
        {cues.early.map((c) => <Text key={c} style={line}>• {c}</Text>)}
        <SectionLabel>Késői jelek – ilyenkor már gyorsan segíts megnyugodni</SectionLabel>
        {cues.late.map((c) => <Text key={c} style={line}>• {c}</Text>)}
      </Card>
      <Card>
        <SectionLabel>Altatási módszerek, amelyek beválhatnak</SectionLabel>
        {suggestedMethods(band, baby.feedingType).map((m) => <Text key={m} style={line}>• {m}</Text>)}
      </Card>
      {tipLibrary(band, baby.feedingType).map((t) => (
        <Card key={t.id}>
          <Text style={{ fontSize: font.h2, fontWeight: '700', color: colors.text, marginBottom: space.s }}>{t.title}</Text>
          {t.body.map((b) => <Text key={b} style={line}>• {b}</Text>)}
        </Card>
      ))}
      <View style={{ paddingHorizontal: space.s }}><Muted>{DISCLAIMER}</Muted></View>
    </ScrollView>
  );
}

const line = { fontSize: font.body, color: colors.text, lineHeight: 23, marginBottom: 2 } as const;
