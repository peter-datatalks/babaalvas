import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addDaysToKey, dayKey, floorToMinute, formatShortDate, formatTime, MINUTE } from '../../lib/time';
import { colors, font, radius, space } from '../theme';
import { Button, Chip, Row } from './basics';

/** Bottom sheet wrapper used by all editors. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Bezárás" />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: Math.round(height * 0.78) }}>{children}</ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad2 = (n: number) => String(n).padStart(2, '0');

/** Same calendar day as `ts`, with the given hour and minute. */
export function withClock(ts: number, hour: number, minute: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute).getTime();
}

/** Grid of tappable cells; one row of `cols` cells per line. */
function PickGrid({ items, selected, onPick, cols, label }: {
  items: number[]; selected: number | null; onPick: (n: number) => void; cols: number; label: string;
}) {
  const rows: number[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return (
    <View style={{ gap: 6 }}>
      {rows.map((r, ri) => (
        <View key={ri} style={{ flexDirection: 'row', gap: 6 }}>
          {r.map((n) => {
            const on = n === selected;
            return (
              <Pressable key={n} onPress={() => onPick(n)} accessibilityRole="button" accessibilityState={{ selected: on }}
                accessibilityLabel={`${n} ${label}`} hitSlop={2}
                style={({ pressed }) => [styles.cell, on && styles.cellOn, pressed && !on && { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.cellText, on && styles.cellTextOn]}>{pad2(n)}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/**
 * Inline time picker: day choice, big HH:MM with ±1 minute,
 * then tap an hour (0–23) and a minute (5-minute steps). One-hand friendly,
 * no native dependency, identical on iOS, Android and web.
 */
export function TimeAdjuster({ value, onChange, now = Date.now(), baseKey }: { value: number; onChange: (ts: number) => void; now?: number; baseKey?: string }) {
  const todayKey = dayKey(now);
  const base = baseKey ?? todayKey;
  const valueKey = dayKey(value);
  const d = new Date(value);
  const hour = d.getHours();
  const minute = d.getMinutes();
  const setDay = (key: string) => {
    const [y, m, dd] = key.split('-').map(Number);
    onChange(new Date(y, m - 1, dd, hour, minute).getTime());
  };
  const shift = (minutes: number) => onChange(value + minutes * MINUTE);
  const days = (base === todayKey ? [-2, -1, 0] : [-1, 0, 1]).map((o) => addDaysToKey(base, o)).filter((k) => k <= addDaysToKey(todayKey, 0));
  const dayLabel = (k: string) => (k === todayKey ? 'Ma' : k === addDaysToKey(todayKey, -1) ? 'Tegnap' : k === addDaysToKey(todayKey, 1) ? 'Holnap' : formatShortDate(k));
  return (
    <View>
      <Row style={{ justifyContent: 'center', gap: space.s, marginBottom: space.s, flexWrap: 'wrap' }}>
        {days.map((k) => <Chip key={k} label={dayLabel(k)} selected={k === valueKey} onPress={() => setDay(k)} />)}
      </Row>
      <Row style={{ justifyContent: 'center', alignItems: 'center', gap: space.m }}>
        <Pressable onPress={() => shift(-1)} style={styles.nudge} accessibilityLabel="Egy perccel korábban" hitSlop={6}>
          <Text style={styles.nudgeText}>−1</Text>
        </Pressable>
        <Text style={styles.bigTime} accessibilityLabel={`Időpont ${formatTime(value)}`}>{formatTime(value)}</Text>
        <Pressable onPress={() => shift(1)} style={styles.nudge} accessibilityLabel="Egy perccel később" hitSlop={6}>
          <Text style={styles.nudgeText}>+1</Text>
        </Pressable>
      </Row>

      <Text style={styles.pickLabel}>Óra</Text>
      <PickGrid items={HOURS} cols={6} selected={hour} label="óra" onPick={(h) => onChange(withClock(value, h, minute))} />

      <Text style={styles.pickLabel}>Perc</Text>
      <PickGrid items={MINUTES} cols={6} selected={minute % 5 === 0 ? minute : null} label="perc"
        onPick={(m) => onChange(withClock(value, hour, m))} />
      <Text style={styles.hint}>Pontos perchez használd a −1 / +1 gombot.</Text>

      <Button label="Most" kind="ghost" onPress={() => onChange(floorToMinute(Date.now()))} style={{ marginTop: space.s }} />
    </View>
  );
}

export function TimeEditorModal({
  visible, title, value, onSave, onClose, allowClear, clearLabel = 'Időpont törlése', baseKey,
}: {
  visible: boolean; title: string; value: number | null; onSave: (ts: number | null) => void; onClose: () => void;
  allowClear?: boolean; clearLabel?: string; baseKey?: string;
}) {
  const [v, setV] = useState<number>(value ?? floorToMinute(Date.now()));
  useEffect(() => {
    if (visible) setV(value ?? floorToMinute(Date.now()));
  }, [visible, value]);
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <TimeAdjuster value={v} onChange={setV} baseKey={baseKey} />
      <Row style={{ gap: space.s, marginTop: space.l }}>
        <Button label="Mégse" kind="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Mentés" kind="solid" onPress={() => onSave(v)} style={{ flex: 1 }} />
      </Row>
      {allowClear ? <Button label={clearLabel} kind="ghost" color={colors.danger} onPress={() => onSave(null)} style={{ marginTop: space.s }} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(37,51,47,0.35)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.l, borderTopRightRadius: radius.l, padding: space.l, paddingTop: space.s },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: space.m },
  sheetTitle: { fontSize: font.h2, fontWeight: '700', color: colors.text, marginBottom: space.m, textAlign: 'center' },
  bigTime: { fontSize: 56, fontWeight: '800', color: colors.text, textAlign: 'center', marginVertical: space.xs, fontVariant: ['tabular-nums'], minWidth: 170 },
  nudge: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  nudgeText: { fontSize: font.h2, fontWeight: '700', color: colors.primary },
  pickLabel: { fontSize: font.small, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: space.m, marginBottom: space.xs },
  cell: { flex: 1, height: 42, borderRadius: radius.s, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  cellOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  cellText: { fontSize: font.body, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  cellTextOn: { color: '#FFFFFF' },
  hint: { fontSize: font.tiny, color: colors.muted, textAlign: 'center', marginTop: space.xs },
});
