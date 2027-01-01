import { useAuth } from "@clerk/expo";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { marketplaceApi } from "../lib/api";

export default function AdminPayoutsScreen() {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  const [phones, setPhones] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const list = await marketplaceApi.adminOwed(getToken);
      setRows(list);
    } catch (e) {
      Alert.alert("Could not load", e instanceof Error ? e.message : "Try again");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const pay = async (row: any) => {
    const phone = (phones[row.owner_id] || "").trim();
    if (!phone) return Alert.alert("Phone required", "Enter the owner's M-Pesa phone.");
    if (!row.owed || row.owed <= 0) return Alert.alert("Nothing owed");
    setPaying(row.owner_id);
    try {
      await marketplaceApi.adminPayout(getToken, {
        ownerId: row.owner_id,
        amount: Number(row.owed),
        phone,
      });
      Alert.alert("Payout started", "M-Pesa B2C request submitted.");
      await load();
    } catch (e) {
      Alert.alert("Payout failed", e instanceof Error ? e.message : "Try again");
    } finally {
      setPaying(null);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <View className="flex-row items-center px-4 py-3 border-b border-[#efefef]">
        <Pressable
          onPress={() => router.back()}
          className="items-center justify-center rounded-full w-9 h-9"
        >
          <Ionicons name="arrow-back" size={22} color="#171717" />
        </Pressable>
        <Text className="ml-2 text-xl font-bold text-[#171717]">Admin payouts</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor="#171717"
          />
        }
      >
        {loading ? (
          <View className="items-center mt-10">
            <ActivityIndicator color="#171717" />
          </View>
        ) : rows.length === 0 ? (
          <View className="items-center px-8 py-16">
            <Text className="text-lg font-bold text-[#171717]">No payouts due</Text>
            <Text className="mt-2 text-center text-sm text-[#8e8e93]">
              Once orders and bookings are paid, owner balances will appear here.
            </Text>
          </View>
        ) : (
          <View className="gap-3 px-4 pt-4">
            {rows.map((row) => (
              <View
                key={row.owner_id}
                className="p-4 border rounded-2xl border-[#efefef] bg-white"
              >
                <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                  {row.owner_id}
                </Text>
                <View className="flex-row items-center justify-between mt-1">
                  <Text className="text-xs text-[#8e8e93]">Earned</Text>
                  <Text className="text-xs font-semibold text-[#171717]">
                    KES {Number(row.earned || 0).toLocaleString()}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between mt-1">
                  <Text className="text-xs text-[#8e8e93]">Paid out</Text>
                  <Text className="text-xs font-semibold text-[#171717]">
                    KES {Number(row.paid_out || 0).toLocaleString()}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between mt-1">
                  <Text className="text-xs text-[#8e8e93]">Owed</Text>
                  <Text className="text-sm font-bold text-[#171717]">
                    KES {Number(row.owed || 0).toLocaleString()}
                  </Text>
                </View>

                <TextInput
                  value={phones[row.owner_id] || ""}
                  onChangeText={(v) =>
                    setPhones((p) => ({ ...p, [row.owner_id]: v }))
                  }
                  keyboardType="phone-pad"
                  placeholder="07XX XXX XXX"
                  placeholderTextColor="#a1a1aa"
                  className="mt-3 rounded-xl border border-[#e5e5e5] bg-[#fafafa] px-4 py-3 text-base text-[#171717]"
                />

                <Pressable
                  disabled={paying === row.owner_id || !row.owed || row.owed <= 0}
                  onPress={() => void pay(row)}
                  className={`mt-3 flex-row items-center justify-center gap-2 rounded-full px-5 py-3 ${
                    paying === row.owner_id || !row.owed || row.owed <= 0
                      ? "bg-[#d4d4d8]"
                      : "bg-[#171717]"
                  }`}
                >
                  {paying === row.owner_id ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Ionicons name="cash-outline" size={16} color="#ffffff" />
                  )}
                  <Text className="text-sm font-bold text-white">
                    {paying === row.owner_id ? "Sending..." : "Pay out via M-Pesa"}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}