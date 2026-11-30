import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addDaysToKey, dayKey, formatLongDate } from '../../lib/time';
import { colors, font, radius, space } from '../theme';
import { tap } from './basics';

export function DayNav({ value, onChange, label, maxKey = dayKey(Date.now()) }: {
  value: string; onChange: (k: string) => void; label?: string; maxKey?: string;
}) {
  const canNext = value < maxKey;
  const btn = (dir: -1 | 1, enabled: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={dir < 0 ? 'Előző nap' : 'Következő nap'} disabled={!enabled}
      onPress={() => { tap(); onChange(addDaysToKey(value, dir)); }}
      style={{ padding: space.m, opacity: enabled ? 1 : 0.25 }}>
      <Ionicons name={dir < 0 ? 'chevron-back' : 'chevron-forward'} size={26} color={colors.lavender} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.l, marginBottom: space.m }}>
      {btn(-1, true)}
      <Pressable style={{ flex: 1, alignItems: 'center' }} onPress={() => onChange(maxKey)} accessibilityLabel="Ugrás a mai napra">
        {label ? <Text style={{ fontSize: font.tiny, color: colors.muted, fontWeight: '700' }}>{label}</Text> : null}
        <Text style={{ fontSize: font.body, fontWeight: '700', color: colors.text, textAlign: 'center' }}>{formatLongDate(value)}</Text>
        {value !== maxKey ? <Text style={{ fontSize: font.tiny, color: colors.lavender }}>Vissza a mai naphoz</Text> : null}
      </Pressable>
      {btn(1, canNext)}
    </View>
  );
}
