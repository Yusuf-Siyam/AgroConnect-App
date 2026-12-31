import '../../global.css';

import { useEffect } from 'react';
import {
  AnekBangla_400Regular,
  AnekBangla_500Medium,
  AnekBangla_600SemiBold,
  AnekBangla_700Bold,
} from '@expo-google-fonts/anek-bangla';
import {
  HindSiliguri_400Regular,
  HindSiliguri_500Medium,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
} from '@expo-google-fonts/hind-siliguri';
import { useFonts } from 'expo-font';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationBridge } from '@/components/chat/NotificationBridge';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { SplashScreen } from '@/components/common/SplashScreen';
import { AndroidBackHandler } from '@/components/navigation/AndroidBackHandler';
import { AppLocaleProvider } from '@/providers/AppLocaleProvider';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { LanguagePreferenceSync } from '@/providers/LanguagePreferenceSync';
import { queryClient, queryPersistenceOptions } from '@/services/offlineCache';

function AppNavigator() {
  const { status } = useAuth();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F3F5F1' } }}>
      {/* /login is inside (auth); redirecting there when authenticated would loop. */}
      <Stack.Protected guard={status === 'unauthenticated'} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      {/* Role areas own their guards so a deep link can remember its return path. */}
      <Stack.Screen name="farmer" />
      <Stack.Screen name="buyer" />
      <Stack.Screen name="transporter" />
      <Stack.Screen name="admin" />

      <Stack.Protected guard={status === 'authenticated'} redirectTo="/login">
        <Stack.Screen name="chat" />
        <Stack.Screen name="profile" />
      </Stack.Protected>

      <Stack.Screen name="index" />
    </Stack>
  );
}

function RootContent() {
  const { status } = useAuth();

  return (
    <>
      <OfflineBanner />
      {status === 'loading' ? <SplashScreen /> : null}
      {status !== 'loading' ? (
        <>
          <LanguagePreferenceSync />
          <NotificationBridge />
          <AppNavigator />
          <AndroidBackHandler />
        </>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  // Load fonts but never block the app if they fail. A failed font load falls back to system fonts.
  const [fontsLoaded, fontError] = useFonts({
    AnekBangla_400Regular,
    AnekBangla_500Medium,
    AnekBangla_600SemiBold,
    AnekBangla_700Bold,
    HindSiliguri_400Regular,
    HindSiliguri_500Medium,
    HindSiliguri_600SemiBold,
    HindSiliguri_700Bold,
  });

  useEffect(() => {
    if (fontError) console.warn('Font load failed; using system fallback.', fontError);
  }, [fontError]);

  const fontsReady = fontsLoaded || !!fontError;

  if (!fontsReady) {
    // Brief wait for fonts; if they error we proceed immediately (handled above).
    return null;
  }

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={queryPersistenceOptions}>
      <AppLocaleProvider>
        <AuthProvider>
          <SafeAreaProvider>
            <StatusBar style="dark" />
            <RootContent />
          </SafeAreaProvider>
        </AuthProvider>
      </AppLocaleProvider>
    </PersistQueryClientProvider>
  );
}
