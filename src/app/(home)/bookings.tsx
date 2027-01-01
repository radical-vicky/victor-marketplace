import { useAuth } from "@clerk/expo";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { marketplaceApi } from "../../lib/api";
import { SkeletonBlock } from "../../components/skeleton";

type Tab = "my-bookings" | "my-orders" | "sales";

function RowSkeleton() {
  return (
    <View className="flex-row items-center p-3 mb-2.5 border rounded-2xl border-[#efefef] bg-white">
      <SkeletonBlock width={56} height={56} borderRadius={28} />
      <View className="flex-1 gap-2 ml-3">
        <SkeletonBlock width={140} height={12} />
        <SkeletonBlock width={90} height={10} />
        <SkeletonBlock width={70} height={10} />
      </View>
      <SkeletonBlock width={64} height={22} borderRadius={11} />
    </View>
  );
}

function ListSkeleton() {
  return (
    <View className="px-4 pt-3">
      <RowSkeleton />
      <RowSkeleton />
      <RowSkeleton />
      <RowSkeleton />
    </View>
  );
}

export default function BookingsScreen() {
  const { getToken } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("my-bookings");
  const [myBookings, setMyBookings] = useState<any[]>([]);
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [sales, setSales] = useState<{ bookings: any[]; orders: any[] }>({
    bookings: [],
    orders: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unread, setUnread] = useState(0);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    const label =
      tab === "my-bookings" ? "Bookings" : tab === "my-orders" ? "Orders" : "Sales";
    try {
      navigation.setOptions({ tabBarLabel: label });
    } catch {}
  }, [tab, navigation]);

  const load = useCallback(async () => {
    try {
      const [b, o, s, n] = await Promise.all([
        marketplaceApi.myBookings(getToken).catch(() => []),
        marketplaceApi.myOrders(getToken).catch(() => []),
        marketplaceApi.mySales(getToken).catch(() => ({ bookings: [], orders: [] })),
        marketplaceApi.notifications(getToken).catch(() => ({ unreadCount: 0 })),
      ]);
      setMyBookings(b);
      setMyOrders(o);
      setSales(s);
      setUnread(n?.unreadCount ?? 0);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [tab, load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useFocusEffect(
    useCallback(() => {
      const interval = setInterval(() => {
        void load();
      }, 5000);
      return () => clearInterval(interval);
    }, [load]),
  );

  const statusMeta = (status: string) => {
    if (status === "verified")
      return { bg: "bg-[#171717]", text: "text-white", icon: "shield-checkmark" as const };
    if (status === "confirmed" || status === "paid")
      return { bg: "bg-[#dcfce7]", text: "text-[#15803d]", icon: "checkmark-circle" as const };
    if (status === "completed" || status === "delivered")
      return { bg: "bg-[#e0e7ff]", text: "text-[#3730a3]", icon: "checkmark-done-circle" as const };
    if (status === "cancelled")
      return { bg: "bg-[#f4f4f5]", text: "text-[#52525b]", icon: "close-circle" as const };
    return { bg: "bg-[#fef3c7]", text: "text-[#92400e]", icon: "time" as const };
  };

  const confirmService = async (bookingId: string) => {
    if (confirmingId) return;
    setConfirmingId(bookingId);
    try {
      await marketplaceApi.confirmBooking(getToken, bookingId);
      setMyBookings((prev) =>
        prev.map((x) =>
          x.id === bookingId
            ? { ...x, status: "verified", customer_confirmed: true }
            : x,
        ),
      );
      Alert.alert(
        "Service confirmed",
        "Thanks! The provider has been notified and the amount will be released to them.",
      );
    } catch (e) {
      Alert.alert("Could not confirm", e instanceof Error ? e.message : "Try again");
    } finally {
      setConfirmingId(null);
    }
  };

  const activeTitle =
    tab === "my-bookings" ? "Bookings" : tab === "my-orders" ? "Orders" : "Sales";

  const tabs = useMemo(
    () => [
      { key: "my-bookings" as Tab, label: "Bookings", icon: "calendar-outline" as const, count: myBookings.length },
      { key: "my-orders" as Tab, label: "Orders", icon: "bag-handle-outline" as const, count: myOrders.length },
      { key: "sales" as Tab, label: "Sales", icon: "pricetag-outline" as const, count: sales.bookings.length + sales.orders.length },
    ],
    [myBookings.length, myOrders.length, sales.bookings.length, sales.orders.length],
  );

  const populatedTabs = tabs.filter((t) => t.count > 0);
  const showTabBar = !loading && populatedTabs.length > 1;

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#efefef]">
        <Text className="text-2xl font-bold text-[#171717]">{activeTitle}</Text>
        <Pressable
          onPress={() => router.push("/notifications")}
          className="relative items-center justify-center rounded-full h-9 w-9 bg-[#f4f4f5]"
        >
          <Ionicons name="notifications-outline" size={20} color="#171717" />
          {unread > 0 ? (
            <View className="absolute -right-0.5 -top-0.5 min-w-[16px] items-center justify-center rounded-full bg-[#171717] px-1">
              <Text className="text-[9px] font-bold text-white">
                {unread > 99 ? "99+" : unread}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {showTabBar ? (
        <View className="flex-row gap-2 px-4 pt-3 pb-2 bg-white">
          {tabs.map((t) => {
            const active = tab === t.key;
            const empty = t.count === 0;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2 ${
                  active
                    ? "bg-[#171717]"
                    : empty
                      ? "bg-[#fafafa] border border-[#efefef]"
                      : "bg-[#f4f4f5]"
                }`}
              >
                <Ionicons
                  name={t.icon}
                  size={15}
                  color={active ? "#ffffff" : empty ? "#8e8e93" : "#52525b"}
                />
                <Text
                  className={`text-[11px] font-bold ${
                    active ? "text-white" : empty ? "text-[#8e8e93]" : "text-[#52525b]"
                  }`}
                >
                  {t.label}
                  {t.count > 0 ? ` ${t.count}` : ""}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 32 }}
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
          <ListSkeleton />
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
            <View className="gap-2.5 px-4 pt-3">
              {myBookings.map((b) => {
                const m = statusMeta(b.status);
                const needsConfirm =
                  b.status === "completed" && !b.customer_confirmed;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() =>
                      b.provider_id
                        ? router.push({ pathname: "/provider/[id]", params: { id: b.provider_id } })
                        : undefined
                    }
                    className="p-3 border rounded-2xl border-[#efefef] bg-white"
                  >
                    <View className="flex-row items-center">
                      <ExpoImage
                        source={{ uri: b.provider_image }}
                        style={{ width: 56, height: 56, borderRadius: 28 }}
                        contentFit="cover"
                        transition={200}
                      />
                      <View className="flex-1 ml-3">
                        <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                          {b.provider_name}
                        </Text>
                        <Text className="mt-0.5 text-xs text-[#8e8e93]">{b.slot}</Text>
                        <Text className="mt-1 text-xs font-bold text-[#171717]">
                          KES {(b.amount ?? 1500).toLocaleString()}
                        </Text>
                      </View>
                      <View className={`flex-row items-center gap-1 rounded-full px-2 py-1 ${m.bg}`}>
                        <Ionicons
                          name={m.icon}
                          size={11}
                          color={
                            b.status === "verified"
                              ? "#ffffff"
                              : m.text.includes("15803d")
                                ? "#15803d"
                                : m.text.includes("52525b")
                                  ? "#52525b"
                                  : m.text.includes("3730a3")
                                    ? "#3730a3"
                                    : "#92400e"
                          }
                        />
                        <Text className={`text-[10px] font-bold ${m.text}`}>{b.status}</Text>
                      </View>
                    </View>

                    {needsConfirm ? (
                      <Pressable
                        disabled={confirmingId === b.id}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          void confirmService(b.id);
                        }}
                        className={`mt-3 flex-row items-center justify-center gap-2 rounded-xl py-2.5 ${
                          confirmingId === b.id ? "bg-[#d4d4d8]" : "bg-[#171717]"
                        }`}
                      >
                        <Ionicons name="shield-checkmark" size={14} color="#ffffff" />
                        <Text className="text-xs font-bold text-white">
                          {confirmingId === b.id ? "Confirming..." : "Confirm service done"}
                        </Text>
                      </Pressable>
                    ) : null}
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
            <View className="gap-2.5 px-4 pt-3">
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
                    className="flex-row items-center p-3 border rounded-2xl border-[#efefef] bg-white"
                  >
                    <ExpoImage
                      source={{ uri: o.product_image }}
                      style={{ width: 56, height: 56, borderRadius: 28 }}
                      contentFit="cover"
                      transition={200}
                    />
                    <View className="flex-1 ml-3">
                      <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                        {o.product_name}
                      </Text>
                      <Text className="mt-0.5 text-xs text-[#8e8e93]">
                        Order #{String(o.id).slice(0, 6)}
                      </Text>
                      <Text className="mt-1 text-xs font-bold text-[#171717]">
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
                            : m.text.includes("52525b")
                              ? "#52525b"
                              : m.text.includes("3730a3")
                                ? "#3730a3"
                                : "#92400e"
                        }
                      />
                      <Text className={`text-[10px] font-bold ${m.text}`}>{o.status}</Text>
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
      <View className="items-center justify-center bg-[#f4f4f5] rounded-full h-16 w-16">
        <Ionicons name={icon as any} size={26} color="#71717a" />
      </View>
      <Text className="mt-4 text-lg font-bold text-[#171717]">{title}</Text>
      <Text className="mt-2 text-center text-sm text-[#8e8e93]">{body}</Text>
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
    status === "verified"
      ? "text-[#171717]"
      : status === "confirmed" || status === "paid"
        ? "text-[#15803d]"
        : status === "completed" || status === "delivered"
          ? "text-[#3730a3]"
          : status === "cancelled"
            ? "text-[#52525b]"
            : "text-[#92400e]";

  return (
    <View className="px-4 pt-3">
      {bookings.length > 0 && (
        <>
          <Text className="mb-2 mt-2 text-[11px] font-bold uppercase tracking-widest text-[#8e8e93]">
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
              className="flex-row items-center p-3 mb-2 border rounded-2xl border-[#efefef] bg-white"
            >
              <ExpoImage
                source={{ uri: b.listing_image }}
                style={{ width: 52, height: 52, borderRadius: 26 }}
                contentFit="cover"
                transition={200}
              />
              <View className="flex-1 ml-3">
                <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                  {b.listing_name}
                </Text>
                <Text className="text-xs text-[#8e8e93]">
                  {b.slot} · {b.phone}
                </Text>
                <Text className="mt-0.5 text-xs font-bold text-[#171717]">
                  KES {(b.amount ?? 1500).toLocaleString()}
                </Text>
              </View>
              <Text className={`text-xs font-bold ${statusColor(b.status)}`}>{b.status}</Text>
            </Pressable>
          ))}
        </>
      )}

      {orders.length > 0 && (
        <>
          <Text className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-widest text-[#8e8e93]">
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
              className="flex-row items-center p-3 mb-2 border rounded-2xl border-[#efefef] bg-white"
            >
              <ExpoImage
                source={{ uri: o.listing_image }}
                style={{ width: 52, height: 52, borderRadius: 26 }}
                contentFit="cover"
                transition={200}
              />
              <View className="flex-1 ml-3">
                <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                  {o.listing_name}
                </Text>
                <Text className="text-xs text-[#8e8e93]">Phone: {o.phone}</Text>
                <Text className="mt-0.5 text-xs font-bold text-[#171717]">
                  KES {o.amount.toLocaleString()}
                </Text>
              </View>
              <Text className={`text-xs font-bold ${statusColor(o.status)}`}>{o.status}</Text>
            </Pressable>
          ))}
        </>
      )}
    </View>
  );
}