import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { FeedingType } from '../../domain/types';
import type { Recommendation } from '../../logic/calculator';
import { buildAdvice, DISCLAIMER, tipLibrary, ageBand } from '../../logic/tips';
import type { NightSummary } from '../../logic/night';
import { colors, font, space } from '../theme';
import { Card, Muted, SectionLabel } from './basics';

export function AdviceCard({ rec, ageWeeks, feeding, lastNight, now }: {
  rec: Recommendation; ageWeeks: number; feeding: FeedingType; lastNight: NightSummary | null; now: number;
}) {
  const [open, setOpen] = useState(false);
  const advice = buildAdvice(rec, { ageWeeks, feeding, now, lastNight });
  const topics = tipLibrary(ageBand(ageWeeks), feeding).filter((t) => advice.topicIds.includes(t.id));
  return (
    <Card>
      <Text style={{ fontSize: font.h2, fontWeight: '700', color: colors.text, marginBottom: space.xs }}>{advice.headline}</Text>
      <Text style={{ fontSize: font.body, color: colors.text, lineHeight: 22 }}>{advice.summary}</Text>

      <SectionLabel>Álmosság jelei</SectionLabel>
      <Text style={{ color: colors.text, lineHeight: 21 }}>{advice.cues.early.join(' · ')}</Text>
      <Muted style={{ marginTop: 4 }}>Késői jelek (már túlfáradt lehet): {advice.cues.late.join(', ')}</Muted>

      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" style={{ paddingVertical: space.m }}>
        <Text style={{ color: colors.lavender, fontWeight: '700' }}>{open ? 'Kevesebb ▲' : 'Altatási ötletek és tanácsok ▼'}</Text>
      </Pressable>
      {open ? (
        <View>
          <SectionLabel>Ami most beválhat</SectionLabel>
          {advice.methods.map((m) => <Text key={m} style={{ color: colors.text, lineHeight: 22 }}>• {m}</Text>)}
          {topics.map((t) => (
            <View key={t.id} style={{ marginTop: space.m }}>
              <SectionLabel>{t.title}</SectionLabel>
              {t.body.map((b) => <Text key={b} style={{ color: colors.text, lineHeight: 22 }}>• {b}</Text>)}
            </View>
          ))}
          <Pressable onPress={() => router.push('/tanacsok')} style={{ paddingVertical: space.m }}>
            <Text style={{ color: colors.lavender, fontWeight: '700' }}>Összes tanács →</Text>
          </Pressable>
        </View>
      ) : null}
      <Muted style={{ fontSize: font.tiny, lineHeight: 16 }}>{DISCLAIMER}</Muted>
    </Card>
  );
}
