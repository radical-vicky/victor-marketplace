import { useEffect, useRef } from "react";
import * as Linking from "expo-linking";
import * as SplashScreen from "expo-splash-screen";
import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack, router, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "../../global.css";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

if (!publishableKey) {
  throw new Error("Add your Clerk Publishable Key to the .env file");
}

// Prevent the splash screen from auto-hiding until we explicitly hide it.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

const SPLASH_DURATION_MS = 10000; // 10 seconds

function AuthGate() {
  const { isLoaded, isSignedIn } = useAuth();
  const segments = useSegments();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isLoaded) return;

    const root = segments[0];
    const inAuthGroup = root === "(auth)";
    const inHomeGroup = root === "(home)";

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (isSignedIn && inAuthGroup) {
        router.replace("/(home)");
      } else if (!isSignedIn && inHomeGroup) {
        router.replace("/(auth)/sign-in");
      }
    }, 400);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isLoaded, isSignedIn, segments]);

  return null;
}

export default function RootLayout() {
  useEffect(() => {
    // Deep link listener
    Linking.getInitialURL()
      .then((url) => {
        if (url) console.log("[deep link] initial:", url);
      })
      .catch(() => undefined);

    const sub = Linking.addEventListener("url", (e) => {
      console.log("[deep link] received:", e.url);
    });

    // Hide the splash screen after 10 seconds
    const hideTimer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => undefined);
    }, SPLASH_DURATION_MS);

    return () => {
      sub.remove();
      clearTimeout(hideTimer);
    };
  }, []);

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <StatusBar hidden={false} style="dark" />
      <AuthGate />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(home)" />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="provider/[id]" />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="saved" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="admin-payouts" />
        <Stack.Screen name="sso-callback" />
      </Stack>
    </ClerkProvider>
  );
}