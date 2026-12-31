import { useAuth } from "@clerk/expo";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { marketplaceApi } from "../lib/api";

export default function CheckoutScreen() {
  const { getToken } = useAuth();
  const params = useLocalSearchParams<{
    kind?: string;
    itemId?: string;
    title?: string;
    amount?: string;
    slot?: string;
  }>();
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    marketplaceApi
      .getProfile(getToken)
      .then((p) => {
        if (mounted && p.phone) setPhone(p.phone);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [getToken]);

  const submit = async () => {
    if (!phone.trim())
      return Alert.alert(
        "Phone number required",
        "Enter the M-Pesa number to use for this payment.",
      );
    setBusy(true);
    try {
      if (params.kind === "booking") {
        await marketplaceApi.createBooking(getToken, {
          providerId: params.itemId,
          slot: params.slot,
          phone: phone.trim(),
        });
      } else {
        await marketplaceApi.createPayment(getToken, {
          productId: params.itemId,
          amount: Number(params.amount),
          phone: phone.trim(),
        });
      }
      Alert.alert(
        "Payment started",
        "Check your phone and enter your M-Pesa PIN. We'll notify you when it completes.",
        [
          { text: "Track order", onPress: () => router.replace("/(home)/bookings") },
          { text: "Keep shopping", onPress: () => router.back() },
        ],
      );
    } catch (error) {
      Alert.alert(
        "Payment failed",
        error instanceof Error ? error.message : "Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#fafafa] px-5" edges={["top"]}>
      <Text className="pt-4 text-3xl font-bold text-[#171717]">Checkout</Text>
      <View className="mt-7 rounded-2xl bg-white p-5">
        <Text className="text-lg font-bold text-[#171717]">{params.title}</Text>
        {params.slot ? (
          <Text className="mt-2 text-sm text-[#71717a]">{params.slot}</Text>
        ) : null}
        <Text className="mt-4 text-2xl font-bold text-[#171717]">
          KES {Number(params.amount || 0).toLocaleString()}
        </Text>
        <Text className="mt-7 text-base font-bold text-[#171717]">
          M-Pesa phone number
        </Text>
        <Text className="mt-1 text-xs text-[#71717a]">
          Used to complete this payment and settle the seller or provider.
        </Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="07XX XXX XXX"
          className="mt-3 rounded-xl border border-[#e5e5e5] px-4 py-4 text-[#171717]"
        />
        <Pressable
          disabled={busy}
          onPress={submit}
          className="mt-5 rounded-xl bg-[#171717] px-4 py-4"
        >
          <Text className="text-center font-bold text-white">
            {busy ? "Starting payment..." : "Pay with M-Pesa"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

