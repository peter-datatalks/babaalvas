import React from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleProp, StyleSheet, Switch, Text, TextInput, TextInputProps,
  View, ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors, font, radius, space } from '../theme';

export function tap() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function Screen({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenContent, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <View style={{ marginBottom: space.m }}>
      <Text style={styles.title} accessibilityRole="header">{children}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

export function Card({ children, style, tone }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: string }) {
  return <View style={[styles.card, tone ? { backgroundColor: tone } : null, style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

export function Label({ children }: { children: React.ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Muted({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function BigButton({
  label, sub, color, onPress, disabled, icon,
}: { label: string; sub?: string; color: string; onPress: () => void; disabled?: boolean; icon?: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [styles.bigButton, { backgroundColor: color, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      {icon}
      <Text style={styles.bigButtonText}>{label}</Text>
      {sub ? <Text style={styles.bigButtonSub}>{sub}</Text> : null}
    </Pressable>
  );
}

export function Button({
  label, onPress, kind = 'soft', color = colors.lavender, small, disabled, style,
}: { label: string; onPress: () => void; kind?: 'solid' | 'soft' | 'ghost'; color?: string; small?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = kind === 'solid' ? color : kind === 'soft' ? colors.lavenderSoft : 'transparent';
  const fg = kind === 'solid' ? '#fff' : color;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [
        styles.button, small && styles.buttonSmall, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        kind === 'ghost' && { borderWidth: 1, borderColor: colors.border }, style,
      ]}
    >
      <Text style={[styles.buttonText, small && { fontSize: font.small }, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color = colors.lavender }: { label: string; selected?: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => { tap(); onPress(); }}
      style={[styles.chip, selected && { backgroundColor: color, borderColor: color }]}
    >
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipGroup<T extends string>({
  options, value, onChange, allowNone = true, color,
}: { options: { value: T; label: string }[]; value: T | null; onChange: (v: T | null) => void; allowNone?: boolean; color?: string }) {
  return (
    <View style={styles.chipRow}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} color={color} selected={value === o.value}
          onPress={() => onChange(value === o.value && allowNone ? null : o.value)} />
      ))}
    </View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: space.m }}>
      <Label>{label}</Label>
      <TextInput placeholderTextColor={colors.faint} {...props} style={[styles.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={[styles.stat, tone ? { backgroundColor: tone } : null]}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function ToggleRow({ label, value, onChange, sub }: { label: string; value: boolean; onChange: (v: boolean) => void; sub?: string }) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, paddingRight: space.m }}>
        <Text style={styles.body}>{label}</Text>
        {sub ? <Muted>{sub}</Muted> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.lavender, false: colors.border }} thumbColor="#fff" />
    </View>
  );
}

export function Stepper({ label, value, onChange, step = 5, min = -Infinity, max = Infinity, format = (v: number) => `${v} perc` }: {
  label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; format?: (v: number) => string;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={[styles.body, { flex: 1 }]}>{label}</Text>
      <Row style={{ gap: space.s }}>
        <Button small label="–" onPress={() => onChange(Math.max(min, value - step))} />
        <Text style={[styles.body, { minWidth: 70, textAlign: 'center', fontWeight: '600' }]}>{format(value)}</Text>
        <Button small label="+" onPress={() => onChange(Math.min(max, value + step))} />
      </Row>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.lavender} size="large" />
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { padding: space.l, paddingBottom: space.xxl * 2 },
  title: { fontSize: font.title, fontWeight: '700', color: colors.text },
  sub: { fontSize: font.small, color: colors.muted, marginTop: 2 },
  card: {
    backgroundColor: colors.card, borderRadius: radius.l, padding: space.l, marginBottom: space.m,
    shadowColor: '#5B4B8A', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1,
  },
  sectionLabel: { fontSize: font.small, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: space.s, marginTop: space.s },
  label: { fontSize: font.small, color: colors.muted, marginBottom: space.xs, fontWeight: '600' },
  muted: { fontSize: font.small, color: colors.muted },
  body: { fontSize: font.body, color: colors.text },
  bigButton: { borderRadius: radius.l, paddingVertical: 26, alignItems: 'center', justifyContent: 'center', marginBottom: space.m, minHeight: 96 },
  bigButtonText: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: 1.5 },
  bigButtonSub: { color: 'rgba(255,255,255,0.9)', fontSize: font.small, marginTop: 4 },
  button: { borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  buttonSmall: { paddingVertical: 6, paddingHorizontal: 12, minHeight: 36, minWidth: 40 },
  buttonText: { fontSize: font.body, fontWeight: '700' },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: '#fff' },
  chipText: { fontSize: font.small, color: colors.text, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.m, padding: space.m, fontSize: font.body, backgroundColor: '#fff', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.m, padding: space.m, minWidth: 96 },
  statValue: { fontSize: font.h2, fontWeight: '700', color: colors.text },
  statLabel: { fontSize: font.tiny, color: colors.muted, marginTop: 2 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.s, minHeight: 48 },
});
