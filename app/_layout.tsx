import React from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack, usePathname } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '../src/lib/store';
import { DesktopSidebar } from '../src/components/DesktopShell';
import { useBreakpoint } from '../src/lib/layout';
import { C } from '../src/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="light" />
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

/**
 * Armazón del sitio.
 *
 * En PC (ventana ancha) la navegación vive en una barra lateral fija y el
 * contenido se centra; en teléfono se queda el diseño de pestañas inferior.
 */
function Shell() {
  const { wide } = useBreakpoint();
  const pathname = usePathname();
  const showSidebar = wide && pathname !== '/login';

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.bg }}>
      {showSidebar ? <DesktopSidebar /> : null}
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: C.bg },
            animation: 'fade',
          }}
        />
      </View>
    </View>
  );
}
