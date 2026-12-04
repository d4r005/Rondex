import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../../src/theme';
import { useApp } from '../../src/lib/store';
import { AUTOLOGIN } from '../../src/lib/config';
import { useBreakpoint } from '../../src/lib/layout';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session, ready, login } = useApp();
  const { wide } = useBreakpoint();
  const bottom = Platform.OS === 'web' ? 10 : Math.max(insets.bottom, 8);

  // Sin sesión: al login. Con EXPO_PUBLIC_AUTOLOGIN se entra solo (capturas).
  useEffect(() => {
    if (!ready || session) return;
    if (AUTOLOGIN === 'admin') login('d4r005@gmail.com', process.env.EXPO_PUBLIC_ADMIN_PASS ?? '');
    else if (AUTOLOGIN === 'guard') login('1187', '1187');
    else router.replace('/login');
  }, [ready, session, login, router]);

  if (!session) return null;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.mutedSoft,
        tabBarStyle: wide
          ? { display: 'none' }
          : {
            backgroundColor: '#071022',
            borderTopColor: C.lineSoft,
            borderTopWidth: 1,
            height: 58 + bottom,
            paddingTop: 7,
            paddingBottom: bottom,
          },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Turno',
          tabBarIcon: ({ color, size }) => <Ionicons name="shield-half" size={size - 3} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="ronda"
        options={{
          title: 'Ronda',
          tabBarIcon: ({ color, size }) => <Ionicons name="navigate" size={size - 3} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="bitacora"
        options={{
          title: 'Bitácora',
          tabBarIcon: ({ color, size }) => <Ionicons name="book" size={size - 3} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="caseta"
        options={{
          title: 'Caseta',
          tabBarIcon: ({ color, size }) => <Ionicons name="people" size={size - 3} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="mas"
        options={{
          title: 'Más',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size - 3} color={String(color)} />,
        }}
      />
    </Tabs>
  );
}
