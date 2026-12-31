import { useAuth } from "@clerk/expo";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { marketplaceApi } from "../../lib/api";

type Tab = "my-bookings" | "my-orders" | "sales";

export default function BookingsScreen() {
  const { getToken } = useAuth();
  const navigation = useNavigation();
  const [tab, setTab] = useState<Tab>("my-bookings");
  const [myBookings, setMyBookings] = useState<any[]>([]);
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [sales, setSales] = useState<{ bookings: any[]; orders: any[] }>({
    bookings: [],
    orders: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Update bottom tab label to match the active sub-tab
  useEffect(() => {
    const label =
      tab === "my-bookings" ? "Bookings" : tab === "my-orders" ? "Orders" : "Sales";
    try {
      navigation.setOptions({ tabBarLabel: label });
    } catch {}
  }, [tab, navigation]);

  const load = useCallback(async () => {
    try {
      const [b, o, s] = await Promise.all([
        marketplaceApi.myBookings(getToken).catch(() => []),
        marketplaceApi.myOrders(getToken).catch(() => []),
        marketplaceApi.mySales(getToken).catch(() => ({ bookings: [], orders: [] })),
      ]);
      setMyBookings(b);
      setMyOrders(o);
      setSales(s);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getToken]);

  // Reload whenever the sub-tab changes
  useEffect(() => {
    void load();
  }, [tab, load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const statusMeta = (status: string) => {
    if (status === "confirmed" || status === "paid")
      return { bg: "bg-[#dcfce7]", text: "text-[#15803d]", icon: "checkmark-circle" as const };
    if (status === "completed" || status === "delivered")
      return { bg: "bg-[#e0e7ff]", text: "text-[#3730a3]", icon: "checkmark-done-circle" as const };
    if (status === "cancelled")
      return { bg: "bg-[#fee2e2]", text: "text-[#b42318]", icon: "close-circle" as const };
    return { bg: "bg-[#fef3c7]", text: "text-[#92400e]", icon: "time" as const };
  };

  const hasAny = myBookings.length + myOrders.length > 0;

  return (
    <SafeAreaView className="flex-1 bg-[#fafafa]" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-24"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
      >
        {/* Header — title follows active sub-tab */}
        <View className="flex-row items-center justify-between px-5 pt-3">
          <View>
            <Text className="text-3xl font-bold text-[#171717]">
              {tab === "my-bookings" ? "Bookings" : tab === "my-orders" ? "Orders" : "Sales"}
            </Text>
            <Text className="mt-0.5 text-xs font-semibold uppercase tracking-widest text-[#a1a1aa]">
              {tab === "my-bookings"
                ? "Your upcoming service bookings"
                : tab === "my-orders"
                  ? "Your product orders"
                  : "Bookings and orders on your listings"}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/notifications")}
            className="h-10 w-10 items-center justify-center rounded-full border border-[#e5e5e5] bg-white"
          >
            <Ionicons name="notifications-outline" size={18} color="#171717" />
          </Pressable>
        </View>

        {/* Sub-tabs */}
        <View className="mt-4 flex-row border-b border-[#e5e5e5]">
          {[
            { key: "my-bookings" as Tab, label: "Bookings", icon: "calendar-outline" as const, count: myBookings.length },
            { key: "my-orders" as Tab, label: "Orders", icon: "bag-handle-outline" as const, count: myOrders.length },
            { key: "sales" as Tab, label: "Sales", icon: "pricetag-outline" as const, count: sales.bookings.length + sales.orders.length },
          ].map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              className={`flex-1 items-center py-3 ${tab === t.key ? "border-b-2 border-[#171717]" : ""}`}
            >
              <Ionicons name={t.icon} size={18} color={tab === t.key ? "#171717" : "#a1a1aa"} />
              <Text
                className={`mt-1 text-[10px] font-bold uppercase tracking-wider ${
                  tab === t.key ? "text-[#171717]" : "text-[#a1a1aa]"
                }`}
              >
                {t.label}
                {t.count > 0 ? ` (${t.count})` : ""}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? (
          <View className="mt-10 items-center">
            <ActivityIndicator color="#171717" />
          </View>
        ) : tab === "my-bookings" ? (
          myBookings.length === 0 ? (
            <EmptyBlock
              icon="calendar-outline"
              title="No bookings yet"
              body="Book a service and your upcoming sessions will appear here."
              cta="Find a service"
              onPress={() => router.push("/(home)/explore")}
            />
          ) : (
            <View className="gap-3 px-5 pt-4">
              {myBookings.map((b) => {
                const m = statusMeta(b.status);
                return (
                  <Pressable
                    key={b.id}
                    onPress={() =>
                      b.provider_id
                        ? router.push({ pathname: "/provider/[id]", params: { id: b.provider_id } })
                        : undefined
                    }
                    className="overflow-hidden rounded-2xl bg-white"
                  >
                    <View className="flex-row items-center p-3">
                      <ExpoImage
                        source={{ uri: b.provider_image }}
                        style={{ width: 56, height: 56, borderRadius: 28 }}
                        contentFit="cover"
                      />
                      <View className="ml-3 flex-1">
                        <Text className="text-sm font-bold text-[#171717]">{b.provider_name}</Text>
                        <Text className="mt-0.5 text-xs text-[#71717a]">{b.slot}</Text>
                        <Text className="mt-1 text-xs font-semibold text-[#52525b]">
                          KES {(b.amount ?? 1500).toLocaleString()}
                        </Text>
                      </View>
                      <View className={`flex-row items-center gap-1 rounded-full px-2 py-1 ${m.bg}`}>
                        <Ionicons
                          name={m.icon}
                          size={11}
                          color={
                            m.text.includes("15803d")
                              ? "#15803d"
                              : m.text.includes("b42318")
                                ? "#b42318"
                                : m.text.includes("3730a3")
                                  ? "#3730a3"
                                  : "#92400e"
                          }
                        />
                        <Text className={`text-[10px] font-bold ${m.text}`}>{b.status}</Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )
        ) : tab === "my-orders" ? (
          myOrders.length === 0 ? (
            <EmptyBlock
              icon="bag-handle-outline"
              title="No orders yet"
              body="Buy a product and your orders will appear here."
              cta="Shop products"
              onPress={() => router.push("/(home)/explore")}
            />
          ) : (
            <View className="gap-3 px-5 pt-4">
              {myOrders.map((o) => {
                const m = statusMeta(o.status);
                return (
                  <Pressable
                    key={o.id}
                    onPress={() =>
                      o.product_id
                        ? router.push({ pathname: "/product/[id]", params: { id: o.product_id } })
                        : undefined
                    }
                    className="overflow-hidden rounded-2xl bg-white"
                  >
                    <View className="flex-row items-center p-3">
                      <ExpoImage
                        source={{ uri: o.product_image }}
                        style={{ width: 56, height: 56, borderRadius: 28 }}
                        contentFit="cover"
                      />
                      <View className="ml-3 flex-1">
                        <Text className="text-sm font-bold text-[#171717]">{o.product_name}</Text>
                        <Text className="mt-0.5 text-xs text-[#71717a]">
                          Order #{o.id.slice(0, 6)}
                        </Text>
                        <Text className="mt-1 text-xs font-semibold text-[#52525b]">
                          KES {o.amount.toLocaleString()}
                        </Text>
                      </View>
                      <View className={`flex-row items-center gap-1 rounded-full px-2 py-1 ${m.bg}`}>
                        <Ionicons
                          name={m.icon}
                          size={11}
                          color={
                            m.text.includes("15803d")
                              ? "#15803d"
                              : m.text.includes("b42318")
                                ? "#b42318"
                                : m.text.includes("3730a3")
                                  ? "#3730a3"
                                  : "#92400e"
                          }
                        />
                        <Text className={`text-[10px] font-bold ${m.text}`}>{o.status}</Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )
        ) : (
          <SalesView bookings={sales.bookings} orders={sales.orders} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function EmptyBlock({
  icon,
  title,
  body,
  cta,
  onPress,
}: {
  icon: string;
  title: string;
  body: string;
  cta: string;
  onPress: () => void;
}) {
  return (
    <View className="items-center px-8 py-16">
      <View className="h-16 w-16 items-center justify-center rounded-full border border-[#171717]">
        <Ionicons name={icon as any} size={26} color="#171717" />
      </View>
      <Text className="mt-4 text-lg font-bold text-[#171717]">{title}</Text>
      <Text className="mt-2 text-center text-sm text-[#71717a]">{body}</Text>
      <Pressable onPress={onPress} className="mt-5 rounded-full bg-[#171717] px-5 py-2.5">
        <Text className="text-xs font-bold text-white">{cta}</Text>
      </Pressable>
    </View>
  );
}

function SalesView({ bookings, orders }: { bookings: any[]; orders: any[] }) {
  const hasAny = bookings.length + orders.length > 0;
  if (!hasAny) {
    return (
      <EmptyBlock
        icon="pricetag-outline"
        title="No sales yet"
        body="When customers book your service or buy your product, they'll appear here."
        cta="Go to Profile"
        onPress={() => router.push("/(home)/profile")}
      />
    );
  }

  const statusColor = (status: string) =>
    status === "confirmed" || status === "paid"
      ? "text-[#15803d]"
      : status === "completed" || status === "delivered"
        ? "text-[#3730a3]"
        : status === "cancelled"
          ? "text-[#b42318]"
          : "text-[#92400e]";

  return (
    <View className="px-5 pt-4">
      {bookings.length > 0 && (
        <>
          <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-[#a1a1aa]">
            Bookings on my services ({bookings.length})
          </Text>
          {bookings.map((b) => (
            <Pressable
              key={b.id}
              onPress={() =>
                b.provider_id
                  ? router.push({ pathname: "/provider/[id]", params: { id: b.provider_id } })
                  : undefined
              }
              className="mb-2 flex-row items-center rounded-2xl bg-white p-3"
            >
              <ExpoImage
                source={{ uri: b.listing_image }}
                style={{ width: 52, height: 52, borderRadius: 26 }}
                contentFit="cover"
              />
              <View className="ml-3 flex-1">
                <Text className="text-sm font-bold text-[#171717]">{b.listing_name}</Text>
                <Text className="text-xs text-[#71717a]">
                  {b.slot} · {b.phone}
                </Text>
                <Text className="mt-0.5 text-xs font-semibold text-[#52525b]">
                  KES {(b.amount ?? 1500).toLocaleString()}
                </Text>
              </View>
              <Text className={`text-xs font-semibold ${statusColor(b.status)}`}>{b.status}</Text>
            </Pressable>
          ))}
        </>
      )}

      {orders.length > 0 && (
        <>
          <Text className="mb-2 mt-4 text-xs font-bold uppercase tracking-widest text-[#a1a1aa]">
            Orders on my products ({orders.length})
          </Text>
          {orders.map((o) => (
            <Pressable
              key={o.id}
              onPress={() =>
                o.product_id
                  ? router.push({ pathname: "/product/[id]", params: { id: o.product_id } })
                  : undefined
              }
              className="mb-2 flex-row items-center rounded-2xl bg-white p-3"
            >
              <ExpoImage
                source={{ uri: o.listing_image }}
                style={{ width: 52, height: 52, borderRadius: 26 }}
                contentFit="cover"
              />
              <View className="ml-3 flex-1">
                <Text className="text-sm font-bold text-[#171717]">{o.listing_name}</Text>
                <Text className="text-xs text-[#71717a]">Phone: {o.phone}</Text>
                <Text className="mt-0.5 text-xs font-semibold text-[#52525b]">
                  KES {o.amount.toLocaleString()}
                </Text>
              </View>
              <Text className={`text-xs font-semibold ${statusColor(o.status)}`}>{o.status}</Text>
            </Pressable>
          ))}
        </>
      )}
    </View>
  );
}
