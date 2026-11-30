import React from 'react';
import { Text, View } from 'react-native';
import type { Segment } from '../../logic/stats';
import { startOfDayKey, weekdayShort } from '../../lib/time';
import { colors, font, radius, space } from '../theme';

export interface StackedBar {
  key: string;
  label: string;
  values: number[]; // minutes per series
}

/** Simple stacked bar chart (hours on the axis). */
export function StackedBarChart({ bars, series, height = 160 }: { bars: StackedBar[]; series: { label: string; color: string }[]; height?: number }) {
  const max = Math.max(60, ...bars.map((b) => b.values.reduce((a, c) => a + c, 0)));
  const maxH = Math.ceil(max / 60 / 2) * 2;
  const dense = bars.length > 10;
  return (
    <View>
      <View style={{ flexDirection: 'row', height, alignItems: 'flex-end', gap: dense ? 2 : 6 }}>
        <View style={{ width: 22, height, justifyContent: 'space-between' }}>
          <Text style={axis}>{maxH} ó</Text>
          <Text style={axis}>{maxH / 2}</Text>
          <Text style={axis}>0</Text>
        </View>
        {bars.map((b) => (
          <View key={b.key} style={{ flex: 1, height, justifyContent: 'flex-end' }} accessibilityLabel={`${b.label}: ${series.map((s, i) => `${s.label} ${Math.round(b.values[i])} perc`).join(', ')}`}>
            {[...b.values].map((v, i) => ({ v, i })).reverse().map(({ v, i }) => (
              <View key={i} style={{ height: (v / (maxH * 60)) * height, backgroundColor: series[i].color, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
            ))}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: dense ? 2 : 6, marginTop: 4 }}>
        <View style={{ width: 22 }} />
        {bars.map((b, i) => (
          <Text key={b.key} style={[axis, { flex: 1, textAlign: 'center' }]} numberOfLines={1}>{dense ? (i % 5 === 0 ? b.label : '') : b.label}</Text>
        ))}
      </View>
      <Legend series={series} />
    </View>
  );
}

export function SimpleBarChart({ bars, color, unit, height = 100 }: { bars: { key: string; label: string; value: number | null }[]; color: string; unit: string; height?: number }) {
  const max = Math.max(1, ...bars.map((b) => b.value ?? 0));
  const dense = bars.length > 10;
  return (
    <View>
      <View style={{ flexDirection: 'row', height, alignItems: 'flex-end', gap: dense ? 2 : 6 }}>
        {bars.map((b) => (
          <View key={b.key} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height }} accessibilityLabel={`${b.label}: ${b.value ?? 'nincs adat'} ${unit}`}>
            {!dense && b.value != null ? <Text style={[axis, { marginBottom: 2 }]}>{b.value}</Text> : null}
            <View style={{ width: '100%', height: b.value ? (b.value / max) * (height - 16) : 2, backgroundColor: b.value == null ? colors.border : color, borderRadius: 3 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: dense ? 2 : 6, marginTop: 4 }}>
        {bars.map((b, i) => <Text key={b.key} style={[axis, { flex: 1, textAlign: 'center' }]} numberOfLines={1}>{dense ? (i % 5 === 0 ? b.label : '') : b.label}</Text>)}
      </View>
    </View>
  );
}

/** One row per day showing when the baby slept (00–24 h). */
export function PatternTimeline({ rows }: { rows: { key: string; segments: Segment[] }[] }) {
  const thin = rows.length > 10;
  const rowH = thin ? 10 : 22;
  return (
    <View>
      <View style={{ flexDirection: 'row', marginLeft: 34, justifyContent: 'space-between', marginBottom: 4 }}>
        {['0', '6', '12', '18', '24'].map((h) => <Text key={h} style={axis}>{h}</Text>)}
      </View>
      {rows.map((r) => {
        const from = startOfDayKey(r.key);
        const span = 24 * 3600_000;
        return (
          <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: thin ? 2 : 6 }}>
            <Text style={[axis, { width: 34 }]}>{thin ? '' : weekdayShort(r.key)}</Text>
            <View style={{ flex: 1, height: rowH, backgroundColor: colors.wakeSoft, borderRadius: radius.s / 2, overflow: 'hidden' }}>
              {r.segments.map((s) => (
                <View key={`${s.start}-${s.kind}`} style={{
                  position: 'absolute', top: 0, bottom: 0, left: `${((s.start - from) / span) * 100}%`, width: `${((s.end - s.start) / span) * 100}%`,
                  backgroundColor: s.kind === 'nap' ? colors.sleep : colors.night,
                }} />
              ))}
            </View>
          </View>
        );
      })}
      <Legend series={[{ label: 'Nappali alvás', color: colors.sleep }, { label: 'Éjszakai alvás', color: colors.night }, { label: 'Ébren', color: colors.wakeSoft }]} />
    </View>
  );
}

function Legend({ series }: { series: { label: string; color: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m, marginTop: space.s }}>
      {series.map((s) => (
        <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: s.color }} />
          <Text style={{ fontSize: font.tiny, color: colors.muted }}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

const axis = { fontSize: 10, color: colors.muted } as const;
