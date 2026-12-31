import { useAuth } from "@clerk/expo";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { Image as RNImage, Text, View } from "react-native";

const SPLASH_ICON = require("../../assets/images/splash-icon.png");
const ONBOARDING_KEY = "onboarding_seen_v2";

// How long the in-app splash stays visible. Set to 0 for production —
// the splash then disappears the moment routing is ready.
const SPLASH_HOLD_MS = 30000;

export default function Entry() {
  const { isLoaded, isSignedIn } = useAuth();
  const [ready, setReady] = useState(false);
  const [seenOnboarding, setSeenOnboarding] = useState<boolean | null>(null);

  // Hide the native splash immediately — we use our own white splash view
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Load onboarding flag + start the minimum hold timer in parallel
  useEffect(() => {
    let mounted = true;
    (async () => {
      let seen = false;
      try {
        seen = (await AsyncStorage.getItem(ONBOARDING_KEY)) === "1";
      } catch {}
      if (mounted) setSeenOnboarding(seen);
    })();

    const t = setTimeout(() => {
      if (mounted) setReady(true);
    }, SPLASH_HOLD_MS);

    return () => {
      mounted = false;
      clearTimeout(t);
    };
  }, []);

  // Route once: splash hold elapsed + onboarding flag loaded + Clerk loaded (or not needed)
  useEffect(() => {
    if (!ready || seenOnboarding === null) return;

    // Always onboard first if the flag is missing
    if (!seenOnboarding) {
      router.replace("/onboarding");
      return;
    }

    // Onboarding done → wait for Clerk to decide sign-in vs home
    if (!isLoaded) return;

    if (isSignedIn) {
      router.replace("/(home)");
    } else {
      router.replace("/(auth)/sign-in");
    }
  }, [ready, seenOnboarding, isLoaded, isSignedIn]);

  return (
    <View className="flex-1 items-center justify-center bg-white">
      <View
        style={{
          width: 110,
          height: 110,
          borderRadius: 55,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#ffffff",
        }}
      >
        <RNImage
          source={SPLASH_ICON}
          style={{ width: 110, height: 110 }}
          resizeMode="cover"
        />
      </View>
      <Text className="mt-5 text-2xl font-black tracking-tight text-[#171717]">victor</Text>
      <Text className="mt-1 text-[10px] font-semibold uppercase tracking-[3px] text-[#a1a1aa]">
        Marketplace
      </Text>
    </View>
  );
}

