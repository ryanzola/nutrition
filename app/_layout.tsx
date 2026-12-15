import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppProvider } from '@/context/AppContext';
import { theme } from '@/constants/theme';
import { useWidgetSync } from '@/hooks/useWidgetSync';

/** Keeps the Home Screen widget updated; rendered inside AppProvider for its context. */
function WidgetSync() {
  useWidgetSync();
  return null;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppProvider>
        <WidgetSync />
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors.background },
            animation: 'slide_from_right',
          }}
        />
      </AppProvider>
    </GestureHandlerRootView>
  );
}
