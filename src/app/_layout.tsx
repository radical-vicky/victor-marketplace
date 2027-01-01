import { useEffect } from "react";
import * as Linking from "expo-linking";
import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack, router, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "../../global.css";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

if (!publishableKey) {
  throw new Error("Add your Clerk Publishable Key to the .env file");
}

/**
 * Watches Clerk auth state and keeps the user on the right side:
 * - signed in  → cannot stay on (auth); redirect to (home)
 * - signed out → cannot stay on (home); redirect to (auth)/sign-in
 */
function AuthGate() {
  const { isLoaded, isSignedIn } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (!isLoaded) return;

    const root = segments[0];
    const inAuthGroup = root === "(auth)";
    const inHomeGroup = root === "(home)";

    if (isSignedIn && inAuthGroup) {
      router.replace("/(home)");
    } else if (!isSignedIn && inHomeGroup) {
      router.replace("/(auth)/sign-in");
    }
  }, [isLoaded, isSignedIn, segments]);

  return null;
}

export default function RootLayout() {
  useEffect(() => {
    Linking.getInitialURL()
      .then((url) => {
        if (url) console.log("[deep link] initial:", url);
      })
      .catch(() => undefined);

    const sub = Linking.addEventListener("url", (e) => {
      console.log("[deep link] received:", e.url);
    });

    return () => sub.remove();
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
      </Stack>
    </ClerkProvider>
  );
}