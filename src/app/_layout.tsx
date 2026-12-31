import { useEffect } from "react";
import * as Linking from "expo-linking";
import { ClerkProvider } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "../../global.css";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

if (!publishableKey) {
  throw new Error("Add your Clerk Publishable Key to the .env file");
}

export default function RootLayout() {
  // Deep link listener — logs the URL to Metro for debugging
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
      </Stack>
    </ClerkProvider>
  );
}
