import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useClerk } from "@clerk/expo";
import { View, ActivityIndicator, Text } from "react-native";

export default function SSOCallback() {
  const { created_session_id } = useLocalSearchParams<{
    created_session_id?: string;
    rotating_token_nonce?: string;
  }>();
  const { setActive, loaded } = useClerk();

  useEffect(() => {
    if (!loaded) return;

    const finish = async () => {
      try {
        if (created_session_id) {
          await setActive({ session: created_session_id });
        }
        router.replace("/(home)");
      } catch (e) {
        console.error("[sso-callback] error", e);
        router.replace("/(auth)/sign-in");
      }
    };

    void finish();
  }, [loaded, created_session_id, setActive]);

  return (
    <View className="items-center justify-center flex-1 bg-white">
      <ActivityIndicator color="#171717" />
      <Text className="mt-3 text-xs text-[#8e8e93]">Finishing sign in…</Text>
    </View>
  );
}