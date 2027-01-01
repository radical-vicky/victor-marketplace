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
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await marketplaceApi.adminOwed(getToken);
      setRows(list ?? []);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Try again";
      // Handle the Clerk session sync issue gracefully
      if (msg.toLowerCase().includes("session") || msg.includes("sess_")) {
        setError(
          "Your sign-in session is still syncing with the server. Please wait a few seconds and tap Retry.",
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const pay = async (row: any) => {
    const phone = (phones[row.owner_id] || row.owner_phone || "").trim();
    if (!phone) return Alert.alert("Phone required", "Enter the owner's M-Pesa phone.");
    if (!row.owed || Number(row.owed) <= 0) return Alert.alert("Nothing owed");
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
      const msg = e instanceof Error ? e.message : "Try again";
      if (msg.toLowerCase().includes("session") || msg.includes("sess_")) {
        Alert.alert(
          "Session syncing",
          "Your sign-in session is still syncing. Wait a moment, then try again.",
        );
      } else {
        Alert.alert("Payout failed", msg);
      }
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
        <View className="p-4 mx-4 mt-4 border rounded-2xl border-[#efefef] bg-[#fafafa]">
          <Text className="text-xs font-bold text-[#171717]">Only verified items count</Text>
          <Text className="mt-1 text-[11px] leading-4 text-[#8e8e93]">
            Balances include paid/delivered product orders and service bookings that the
            customer confirmed as done. Pending or unconfirmed bookings are excluded.
          </Text>
        </View>

        {loading ? (
          <View className="items-center mt-10">
            <ActivityIndicator color="#171717" />
            <Text className="mt-3 text-xs text-[#8e8e93]">Loading balances…</Text>
          </View>
        ) : error ? (
          <View className="items-center px-8 py-16">
            <View className="items-center justify-center w-16 h-16 rounded-full bg-[#fef3c7]">
              <Ionicons name="time-outline" size={28} color="#92400e" />
            </View>
            <Text className="mt-4 text-lg font-bold text-[#171717]">Could not load</Text>
            <Text className="mt-2 text-center text-sm text-[#8e8e93]">{error}</Text>
            <Pressable
              onPress={() => {
                setLoading(true);
                void load();
              }}
              className="mt-5 rounded-full bg-[#171717] px-5 py-2.5"
            >
              <Text className="text-xs font-bold text-white">Retry</Text>
            </Pressable>
          </View>
        ) : rows.length === 0 ? (
          <View className="items-center px-8 py-16">
            <View className="items-center justify-center w-16 h-16 rounded-full bg-[#f4f4f5]">
              <Ionicons name="cash-outline" size={26} color="#71717a" />
            </View>
            <Text className="mt-4 text-lg font-bold text-[#171717]">No payouts due</Text>
            <Text className="mt-2 text-center text-sm text-[#8e8e93]">
              Once orders are paid and customers confirm services as done, owner balances
              will appear here.
            </Text>
          </View>
        ) : (
          <View className="gap-3 px-4 pt-4">
            {rows.map((row) => {
              const owed = Number(row.owed || 0);
              const canPay = owed > 0;
              const displayName = row.owner_name || row.owner_email || row.owner_id;
              return (
                <View
                  key={row.owner_id}
                  className="p-4 border rounded-2xl border-[#efefef] bg-white"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                        {displayName}
                      </Text>
                      {row.owner_email ? (
                        <Text className="mt-0.5 text-[11px] text-[#8e8e93]" numberOfLines={1}>
                          {row.owner_email}
                        </Text>
                      ) : null}
                      {row.owner_phone ? (
                        <Text className="mt-0.5 text-[11px] text-[#8e8e93]">
                          {row.owner_phone}
                        </Text>
                      ) : null}
                    </View>
                    {canPay ? (
                      <View className="px-2 py-0.5 rounded-full bg-[#171717]">
                        <Text className="text-[10px] font-bold text-white">Owed</Text>
                      </View>
                    ) : (
                      <View className="px-2 py-0.5 rounded-full bg-[#f4f4f5]">
                        <Text className="text-[10px] font-bold text-[#52525b]">Settled</Text>
                      </View>
                    )}
                  </View>

                  <View className="flex-row items-center justify-between mt-2">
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
                  <View className="flex-row items-center justify-between pt-2 mt-2 border-t border-dashed border-[#e5e5e5]">
                    <Text className="text-sm font-bold text-[#171717]">Owed</Text>
                    <Text className="text-base font-bold text-[#171717]">
                      KES {owed.toLocaleString()}
                    </Text>
                  </View>

                  {canPay ? (
                    <>
                      <TextInput
                        value={phones[row.owner_id] ?? row.owner_phone ?? ""}
                        onChangeText={(v) =>
                          setPhones((p) => ({ ...p, [row.owner_id]: v }))
                        }
                        keyboardType="phone-pad"
                        placeholder="07XX XXX XXX"
                        placeholderTextColor="#a1a1aa"
                        className="mt-3 rounded-xl border border-[#e5e5e5] bg-[#fafafa] px-4 py-3 text-base text-[#171717]"
                      />

                      <Pressable
                        disabled={paying === row.owner_id}
                        onPress={() => void pay(row)}
                        className={`mt-3 flex-row items-center justify-center gap-2 rounded-full px-5 py-3 ${
                          paying === row.owner_id ? "bg-[#d4d4d8]" : "bg-[#171717]"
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
                    </>
                  ) : (
                    <Text className="mt-3 text-xs text-[#8e8e93]">
                      All earnings settled. New balances appear once customers confirm
                      completed services or orders are paid.
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}