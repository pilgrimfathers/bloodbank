import { Stack, useSegments, useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  AnekMalayalam_400Regular,
  AnekMalayalam_500Medium,
  AnekMalayalam_600SemiBold,
  AnekMalayalam_700Bold,
  AnekMalayalam_800ExtraBold,
} from '@expo-google-fonts/anek-malayalam';
import { palette } from '@/src/theme';
import { UserProvider, useCurrentUser } from '@/src/context/UserContext';
import { LanguageProvider, useI18n } from '@/src/i18n';
import LanguageChooser from '@/src/components/LanguageChooser';
import { scheduleCooloffReminder } from '@/src/utils/push';
import type { NotificationData } from '@/shared/notifications';

SplashScreen.preventAutoHideAsync();

const PROTECTED_SEGMENTS = ['(tabs)', 'request', 'donor', 'donation', 'profile', 'find-donors', 'notifications', 'tour'];

function RootNavigator() {
  const { authUser, profile, initializing } = useCurrentUser();
  const { language, loaded: languageLoaded } = useI18n();
  const isAuthenticated = !!authUser;
  const segments = useSegments();
  const router = useRouter();
  const [fontsLoaded, fontError] = useFonts({
    AnekMalayalam_400Regular,
    AnekMalayalam_500Medium,
    AnekMalayalam_600SemiBold,
    AnekMalayalam_700Bold,
    AnekMalayalam_800ExtraBold,
  });
  // Fall back to system fonts rather than blocking the app if loading fails.
  const ready = !initializing && languageLoaded && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (initializing) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inProtectedRoute = PROTECTED_SEGMENTS.includes(segments[0]);

    if (!isAuthenticated && inProtectedRoute) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)/home');
    }
  }, [isAuthenticated, initializing, segments[0]]);

  // Remind the donor on the day their cool-off ends. Waits for the language,
  // and reschedules when it changes, so the reminder is worded the way they read.
  const lastDonationTime = profile?.lastDonation?.getTime();
  const profileLoaded = !!profile;
  useEffect(() => {
    if (!profileLoaded || !language) return;
    scheduleCooloffReminder(lastDonationTime ? new Date(lastDonationTime) : null);
  }, [profileLoaded, lastDonationTime, language]);

  // First time in the app: walk through it once. Saved on the profile, so
  // it doesn't come back on other phones.
  const tourShown = useRef(false);
  const needsTour = !!profile && !profile.tourSeenAt;
  useEffect(() => {
    if (!ready || !language || !needsTour || tourShown.current || segments[0] !== '(tabs)') return;
    tourShown.current = true;
    router.push('/tour');
  }, [ready, language, needsTour, segments[0]]);

  // Open the request when a push is tapped, whether the app was running or not.
  // The hook and the listener can both report the same tap, so remember handled ones.
  const handledResponses = useRef(new Set<string>());
  const lastResponse = Notifications.useLastNotificationResponse();
  const openFromNotification = (response: Notifications.NotificationResponse | null | undefined) => {
    if (!response) return;
    const key = `${response.notification.request.identifier}:${response.notification.date}`;
    if (handledResponses.current.has(key)) return;
    handledResponses.current.add(key);
    const data = response.notification.request.content.data as Partial<NotificationData> | undefined;
    if (data?.type === 'request' && 'requestId' in data && data.requestId) {
      router.push({ pathname: '/request/[id]', params: { id: data.requestId } });
    } else if (data?.type === 'donor' && 'donorId' in data && data.donorId) {
      router.push({ pathname: '/donor/[id]', params: { id: data.donorId } });
    }
  };

  useEffect(() => {
    if (ready && isAuthenticated) openFromNotification(lastResponse);
  }, [ready, isAuthenticated, lastResponse]);

  useEffect(() => {
    if (!ready || !isAuthenticated) return;
    const subscription = Notifications.addNotificationResponseReceivedListener(openFromNotification);
    return () => subscription.remove();
  }, [ready, isAuthenticated]);

  if (!ready) return null;
  if (!language) return <LanguageChooser />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }}>
      {/* Auth Stack */}
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Main App Stack */}
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="request/[id]" />
        <Stack.Screen name="request/new" />
        <Stack.Screen name="donor/[id]" />
        <Stack.Screen name="donor/edit" />
        <Stack.Screen name="donation/new" />
        <Stack.Screen name="donation/poster" />
        <Stack.Screen name="profile/edit" />
        <Stack.Screen name="find-donors" />
        <Stack.Screen name="tour" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
      </Stack.Protected>
      {/* Readable signed in or out */}
      <Stack.Screen name="privacy" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <UserProvider>
      {/* Every screen opens with the red header band, so status bar icons stay light. */}
      <StatusBar style="light" />
      <LanguageProvider>
        <RootNavigator />
      </LanguageProvider>
    </UserProvider>
  );
}
