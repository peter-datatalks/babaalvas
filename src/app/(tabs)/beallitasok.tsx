import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Alert } from '../../ui/dialog';
import { router } from 'expo-router';
import type { MinuteRange, Period } from '../../domain/types';
import { FEEDING_TYPE_LABELS, PERIOD_LABELS, PERIODS } from '../../domain/labels';
import { profileAt } from '../../logic/calculator';
import { buildCsv } from '../../logic/csv';
import { makeBackup, parseBackup } from '../../logic/backup';
import { babyAge, formatAge, formatDotDate } from '../../lib/time';
import { databaseLocation } from '../../data/db';
import { exportFileName, pickBackupText, shareTextFile } from '../../services/exporter';
import { requestNotificationPermission } from '../../services/notifications';
import { guarded } from '../../state/hooks';
import { useStore } from '../../state/store';
import { BabyForm } from '../../ui/components/BabyForm';
import { Button, Card, Chip, Muted, Row, Screen, SectionLabel, Stepper, Title, ToggleRow } from '../../ui/components/basics';
import { colors, font, space } from '../../ui/theme';

export default function Settings() {
  const store = useStore();
  const { baby, babies, settings, updateSettings, saveBaby, selectBaby, data } = store;
  const [editing, setEditing] = useState<'edit' | 'new' | null>(null);
  if (!baby) return null;
  const now = Date.now();
  const profile = profileAt(baby.birthDate, now);
  const n = settings.notifications;
  const c = settings.calculator;

  const setNotif = (patch: Partial<typeof n>) => guarded(() => updateSettings((s) => ({ ...s, notifications: { ...s.notifications, ...patch } })));
  const setCalc = (patch: Partial<typeof c>) => guarded(() => updateSettings((s) => ({ ...s, calculator: { ...s.calculator, ...patch } })));
  const setCustom = (p: Period, r: MinuteRange | null) => {
    const next = { ...c.customWindows };
    if (r) next[p] = r; else delete next[p];
    setCalc({ customWindows: next });
  };

  const enableNotifications = async (on: boolean) => {
    if (on) {
      const ok = await requestNotificationPermission();
      if (!ok) {
        Alert.alert('Értesítések', Platform.OS === 'web'
          ? 'A böngészős verzió nem küld értesítést.'
          : 'Az értesítések nincsenek engedélyezve. A telefon Beállítások → Értesítések menüjében engedélyezheted.');
        return;
      }
    }
    setNotif({ enabled: on });
  };

  const exportCsv = () => guarded(async () => {
    await shareTextFile(exportFileName(`alvasnaplo-${slug(baby.name)}`, 'csv'), buildCsv(baby, data, Date.now()), 'text/csv', 'public.comma-separated-values-text', 'Alvásnapló exportálása');
  });
  const exportBackup = () => guarded(async () => {
    const all = await store.exportAll();
    const json = JSON.stringify(makeBackup(all, Date.now()), null, 1);
    await shareTextFile(exportFileName('babaalvas-mentes', 'json'), json, 'application/json', 'public.json', 'Biztonsági mentés');
  });
  const importBackup = () => guarded(async () => {
    const text = await pickBackupText();
    if (text == null) return;
    const backup = parseBackup(text);
    const res = await store.importBackup(backup);
    Alert.alert('Visszaállítás kész', `${res.written} rekord betöltve${res.skipped ? `, ${res.skipped} kihagyva (a telefonon újabb változat van)` : ''}.`);
  });
  const purge = () => {
    Alert.alert(
      `${baby.name} összes adatának törlése`,
      'A profil és minden alvási adat véglegesen törlődik erről a telefonról. Ez nem vonható vissza. Előtte érdemes biztonsági mentést készíteni.',
      [
        { text: 'Mégse', style: 'cancel' },
        { text: 'Végleges törlés', style: 'destructive', onPress: () => guarded(() => store.purgeActiveBaby()) },
      ],
    );
  };

  if (editing) {
    return (
      <Screen>
        <Title>{editing === 'edit' ? 'Profil szerkesztése' : 'Új baba hozzáadása'}</Title>
        <Card>
          <BabyForm initial={editing === 'edit' ? baby : null} submitLabel="Mentés" onCancel={() => setEditing(null)}
            onSubmit={async (b) => { await guarded(() => saveBaby(b, editing === 'new')); setEditing(null); }} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Beállítások</Title>

      <SectionLabel>Baba profil</SectionLabel>
      <Card>
        <Text style={{ fontSize: font.title, fontWeight: '800', color: colors.text }}>{baby.name}</Text>
        <Muted>Született: {formatDotDate(baby.birthDate)} · {formatAge(babyAge(baby.birthDate, now))}</Muted>
        <Muted>Etetés: {FEEDING_TYPE_LABELS[baby.feedingType]} · kelés ~{baby.usualWakeTime} · lefekvés ~{baby.usualBedtime}</Muted>
        {baby.notes ? <Muted style={{ marginTop: 4 }}>„{baby.notes}”</Muted> : null}
        <Muted style={{ marginTop: 4 }}>Ajánlási korcsoport: {profile.label} (automatikusan frissül)</Muted>
        <Button label="Profil szerkesztése" onPress={() => setEditing('edit')} style={{ marginTop: space.m }} />
        {babies.length > 1 && (
          <View style={{ marginTop: space.m }}>
            <SectionLabel>Babák</SectionLabel>
            <Row style={{ flexWrap: 'wrap', gap: space.s }}>
              {babies.map((b) => <Chip key={b.id} label={b.name} selected={b.id === baby.id} onPress={() => guarded(() => selectBaby(b.id))} />)}
            </Row>
          </View>
        )}
        <Button label="+ Új baba hozzáadása" kind="ghost" small onPress={() => setEditing('new')} style={{ marginTop: space.s }} />
      </Card>

      <SectionLabel>Alváskalkulátor</SectionLabel>
      <Card>
        <Stepper label="Egyéni korrekció (minden ébrenléti ablak)" value={c.offsetMinutes} min={-45} max={45}
          format={(v) => `${v > 0 ? '+' : ''}${v} perc`} onChange={(v) => setCalc({ offsetMinutes: v })} />
        <Muted>Ha tapasztalatod szerint a babád rövidebb/hosszabb ébrenlét után alszik jobban, itt finomíthatod.</Muted>
        <ToggleRow label="Tanulás a korábbi napokból" sub="Az elmúlt 14 nap jól sikerült alvásai alapján finomít" value={c.useHistory} onChange={(v) => setCalc({ useHistory: v })} />
        <SectionLabel>Ébrenléti ablakok napszakonként</SectionLabel>
        {PERIODS.map((p) => {
          const custom = c.customWindows[p];
          const base = profile.windows[p];
          const r = custom ?? base;
          return (
            <View key={p} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: space.s }}>
              <ToggleRow label={`${PERIOD_LABELS[p]}: ${r.min}–${r.max} perc`} sub={custom ? `Egyéni (alapértelmezett: ${base.min}–${base.max})` : 'Életkor szerinti becslés'}
                value={!!custom} onChange={(on) => setCustom(p, on ? { ...base } : null)} />
              {custom && (
                <>
                  <Stepper label="Legkorábban" value={custom.min} min={15} max={custom.max - 10} onChange={(v) => setCustom(p, { ...custom, min: v })} />
                  <Stepper label="Legkésőbb" value={custom.max} min={custom.min + 10} max={600} onChange={(v) => setCustom(p, { ...custom, max: v })} />
                </>
              )}
            </View>
          );
        })}
      </Card>

      <SectionLabel>Értesítések</SectionLabel>
      <Card>
        <ToggleRow label="Értesítések bekapcsolása" value={n.enabled} onChange={enableNotifications} />
        {n.enabled && (
          <>
            <ToggleRow label="Emlékeztető az altatás előtt" value={n.beforeWindow} onChange={(v) => setNotif({ beforeWindow: v })} />
            {n.beforeWindow && <Stepper label="Ennyivel előtte" value={n.beforeWindowMinutes} min={5} max={60} onChange={(v) => setNotif({ beforeWindowMinutes: v })} />}
            <ToggleRow label="Amikor elkezdődik az ajánlott idő" value={n.windowStart} onChange={(v) => setNotif({ windowStart: v })} />
            <ToggleRow label="Esti rutin emlékeztető" value={n.eveningRoutine} onChange={(v) => setNotif({ eveningRoutine: v })} />
            {n.eveningRoutine && <Stepper label="Lefekvés előtt" value={n.eveningRoutineMinutes} min={10} max={90} onChange={(v) => setNotif({ eveningRoutineMinutes: v })} />}
            <Muted>Az értesítések minden ébredés után automatikusan újraütemeződnek, és alvás közben nem jönnek.</Muted>
          </>
        )}
      </Card>

      <SectionLabel>Adatok</SectionLabel>
      <Card>
        <Button label="Exportálás CSV-be (Excel)" onPress={exportCsv} />
        <Button label="Biztonsági mentés készítése" onPress={exportBackup} style={{ marginTop: space.s }} />
        <Button label="Visszaállítás mentésből" kind="ghost" onPress={importBackup} style={{ marginTop: space.s }} />
        <Muted style={{ marginTop: space.m }}>
          Az adatok a telefonon, egy helyi SQLite adatbázisban tárolódnak (offline is működik). A mentést elküldheted magadnak e-mailben, vagy mentheted iCloud Drive-ra / Google Drive-ra.
        </Muted>
        <Muted style={{ fontSize: font.tiny, marginTop: 4 }}>{databaseLocation()}</Muted>
        <Button label={`${baby.name} összes adatának törlése`} kind="ghost" color={colors.danger} onPress={purge} style={{ marginTop: space.m }} />
      </Card>

      <SectionLabel>Tudnivalók</SectionLabel>
      <Card>
        <Button label="Alvási tanácsok" kind="soft" onPress={() => router.push('/tanacsok')} />
        <Muted style={{ marginTop: space.m }}>
          Az alkalmazás ajánlásai becslések, nem orvosi diagnózisok. Minden baba más, és eltérő mennyiségű alvást igényel. Ha aggódsz a babád alvása, evése vagy fejlődése miatt, fordulj védőnőhöz vagy gyermekorvoshoz.
        </Muted>
      </Card>
    </Screen>
  );
}

function slug(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() || 'baba';
}
