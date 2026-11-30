import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addDaysToKey, dayKey, floorToMinute, formatShortDate, formatTime, MINUTE } from '../../lib/time';
import { colors, font, radius, space } from '../theme';
import { Button, Chip, Row } from './basics';

/** Bottom sheet wrapper used by all editors. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Bezárás" />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 560 }}>{children}</ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * Inline time adjuster (big HH:MM + step buttons + day choice).
 * Works the same on iOS and Android and is easy with one hand.
 */
export function TimeAdjuster({ value, onChange, now = Date.now(), baseKey }: { value: number; onChange: (ts: number) => void; now?: number; baseKey?: string }) {
  const todayKey = dayKey(now);
  const base = baseKey ?? todayKey;
  const valueKey = dayKey(value);
  const setDay = (key: string) => {
    const d = new Date(value);
    const [y, m, dd] = key.split('-').map(Number);
    onChange(new Date(y, m - 1, dd, d.getHours(), d.getMinutes()).getTime());
  };
  const shift = (minutes: number) => onChange(value + minutes * MINUTE);
  const days = (base === todayKey ? [-2, -1, 0] : [-1, 0, 1]).map((o) => addDaysToKey(base, o)).filter((k) => k <= addDaysToKey(todayKey, 0));
  const dayLabel = (k: string) => (k === todayKey ? 'Ma' : k === addDaysToKey(todayKey, -1) ? 'Tegnap' : k === addDaysToKey(todayKey, 1) ? 'Holnap' : formatShortDate(k));
  return (
    <View>
      <Row style={{ justifyContent: 'center', gap: space.s, marginBottom: space.s, flexWrap: 'wrap' }}>
        {days.map((k) => <Chip key={k} label={dayLabel(k)} selected={k === valueKey} onPress={() => setDay(k)} />)}
      </Row>
      <Text style={styles.bigTime} accessibilityLabel={`Időpont ${formatTime(value)}`}>{formatTime(value)}</Text>
      <View style={styles.grid}>
        {[-60, -15, -5, -1].map((m) => <Button key={m} small label={m === -60 ? '−1 óra' : `−${-m} p`} onPress={() => shift(m)} style={styles.gridBtn} />)}
      </View>
      <View style={styles.grid}>
        {[60, 15, 5, 1].map((m) => <Button key={m} small label={m === 60 ? '+1 óra' : `+${m} p`} onPress={() => shift(m)} style={styles.gridBtn} />)}
      </View>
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
  bigTime: { fontSize: 64, fontWeight: '800', color: colors.text, textAlign: 'center', marginVertical: space.s, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', gap: space.s, marginTop: space.s },
  gridBtn: { flex: 1 },
});
