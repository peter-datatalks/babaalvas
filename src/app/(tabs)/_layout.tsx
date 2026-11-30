import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../ui/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const icon = (name: IconName) => ({ color, size }: { color: unknown; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.lavender,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Főoldal', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="naplo" options={{ title: 'Alvásnapló', tabBarIcon: icon('list') }} />
      <Tabs.Screen name="ejszaka" options={{ title: 'Éjszaka', tabBarIcon: icon('moon') }} />
      <Tabs.Screen name="statisztika" options={{ title: 'Statisztikák', tabBarIcon: icon('stats-chart') }} />
      <Tabs.Screen name="beallitasok" options={{ title: 'Beállítások', tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
