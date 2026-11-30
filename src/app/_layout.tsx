import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider, useStore } from '../state/store';
import { useNow, useToday } from '../state/hooks';
import { planNotifications, syncNotifications } from '../services/notifications';
import { BabyForm } from '../ui/components/BabyForm';
import { Card, Loading, Screen, Title } from '../ui/components/basics';
import { colors, font, space } from '../ui/theme';

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <Gate />
    </StoreProvider>
  );
}

function Gate() {
  const { ready, error, baby, saveBaby } = useStore();
  if (error) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: colors.bg }}>
        <Text style={{ fontSize: font.h2, fontWeight: '700', color: colors.text, marginBottom: space.s }}>Nem sikerült megnyitni az adatbázist</Text>
        <Text style={{ color: colors.muted, textAlign: 'center' }}>{error}</Text>
      </View>
    );
  }
  if (!ready) return <Loading />;
  if (!baby) {
    return (
      <Screen>
        <Title sub="Hozd létre a baba profilját – az ajánlások az életkorához igazodnak.">Üdv a Babaalvásban! 🌙</Title>
        <Card>
          <BabyForm submitLabel="Profil létrehozása" onSubmit={(b) => saveBaby(b, true)} />
        </Card>
      </Screen>
    );
  }
  return (
    <>
      <NotificationSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="tanacsok" options={{ presentation: 'modal', headerShown: true, title: 'Tanácsok', headerTransparent: false }} />
      </Stack>
    </>
  );
}

/** Keeps scheduled reminders in sync with the latest recommendation. */
function NotificationSync() {
  const { baby, settings } = useStore();
  const now = useNow(60_000);
  const { recommendation } = useToday(now);
  const key = recommendation ? `${recommendation.kind}-${recommendation.earliest}` : 'none';
  useEffect(() => {
    const plan = planNotifications(recommendation, settings.notifications, baby?.name ?? 'A baba', Date.now());
    syncNotifications(plan).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, settings.notifications, baby?.name]);
  return null;
}
