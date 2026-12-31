import { useAuth } from "@clerk/expo";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { marketplaceApi } from "../lib/api";

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link_type: string | null;
  link_id: string | null;
  read: boolean;
  created_at: string;
  role?: "buyer" | "seller" | "both";
};

type Filter = "all" | "buying" | "selling" | "reminders" | "payments";

function detectRole(n: Notification): "buyer" | "seller" | "both" {
  const t = n.type;
  if (
    t === "booking_received" ||
    t === "order_received" ||
    t === "booking_pending_reminder"
  ) {
    return "seller";
  }
  if (
    t === "payment_failed" ||
    t === "payment_paid" ||
    t === "booking_reminder_customer" ||
    t === "order_shipped"
  ) {
    return "buyer";
  }
  return "buyer";
}

export default function NotificationsScreen() {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await marketplaceApi.notifications(getToken);
      setItems((res.notifications ?? []).map((n: any) => ({ ...n, role: detectRole(n) })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load notifications");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
  };

  const markRead = async (n: Notification) => {
    if (!n.read) {
      try {
        await marketplaceApi.markNotificationRead(getToken, n.id);
        setItems((prev) =>
          prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)),
        );
      } catch {
        // proceed anyway
      }
    }
    navigate(n);
  };

  const markAllRead = async () => {
    try {
      await marketplaceApi.markAllNotificationsRead(getToken);
      setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    } catch {
      Alert.alert("Could not mark all as read");
    }
  };

  const deleteItem = async (n: Notification) => {
    try {
      await marketplaceApi.deleteNotification(getToken, n.id);
      setItems((prev) => prev.filter((x) => x.id !== n.id));
    } catch {
      Alert.alert("Could not delete");
    }
  };

  const navigate = async (n: Notification) => {
    if (n.link_type === "provider" && n.link_id) {
      router.push({ pathname: "/provider/[id]", params: { id: n.link_id } });
      return;
    }
    if (n.link_type === "product" && n.link_id) {
      router.push({ pathname: "/product/[id]", params: { id: n.link_id } });
      return;
    }
    if (n.link_type === "checkout" && n.link_id) {
      try {
        const product = await marketplaceApi.productById(getToken, n.link_id);
        router.push({
          pathname: "/checkout",
          params: {
            kind: "order",
            itemId: product.id,
            title: product.name,
            amount: String(product.price),
          },
        });
      } catch {
        router.push({ pathname: "/product/[id]", params: { id: n.link_id } });
      }
      return;
    }
    if (n.type === "booking_pending_reminder" && n.link_id) {
      router.push({ pathname: "/provider/[id]", params: { id: n.link_id } });
    }
  };

  const timeAgo = (iso: string) => {
    const t = new Date(iso).getTime();
    const diff = Math.floor((Date.now() - t) / 1000);
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return new Date(iso).toLocaleDateString();
  };

  const iconForType = (n: Notification) => {
    const t = n.type;
    if (t.includes("payment_paid"))
      return { bg: "bg-[#dcfce7]", icon: "checkmark-circle", color: "#15803d" as const };
    if (t.includes("payment_failed"))
      return { bg: "bg-[#fee2e2]", icon: "alert-circle", color: "#b42318" as const };
    if (t.includes("booking_reminder") || t === "booking_pending_reminder")
      return { bg: "bg-[#fef3c7]", icon: "time-outline", color: "#92400e" as const };
    if (t.includes("booking"))
      return { bg: "bg-[#fef3c7]", icon: "calendar-outline", color: "#92400e" as const };
    if (t.includes("order"))
      return { bg: "bg-[#e0e7ff]", icon: "bag-handle-outline", color: "#3730a3" as const };
    return { bg: "bg-[#f4f4f5]", icon: "notifications-outline", color: "#52525b" as const };
  };

  const unreadCount = items.filter((n) => !n.read).length;

  const filtered = useMemo(() => {
    return items.filter((n) => {
      if (showUnreadOnly && n.read) return false;
      if (filter === "all") return true;
      if (filter === "buying") return n.role === "buyer" || n.role === "both";
      if (filter === "selling") return n.role === "seller" || n.role === "both";
      if (filter === "reminders") return n.type.includes("reminder");
      if (filter === "payments") return n.type.includes("payment");
      return true;
    });
  }, [items, filter, showUnreadOnly]);

  const grouped = useMemo(() => {
    const today: Notification[] = [];
    const yesterday: Notification[] = [];
    const earlier: Notification[] = [];
    const now = new Date();
    for (const n of filtered) {
      const d = new Date(n.created_at);
      const dayDiff = Math.floor(
        (now.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
          (1000 * 60 * 60 * 24),
      );
      if (dayDiff === 0) today.push(n);
      else if (dayDiff === 1) yesterday.push(n);
      else earlier.push(n);
    }
    return { today, yesterday, earlier };
  }, [filtered]);

  const renderGroup = (title: string, list: Notification[]) => {
    if (list.length === 0) return null;
    return (
      <>
        <Text className="mb-2 mt-5 px-5 text-[11px] font-bold uppercase tracking-widest text-[#8e8e93]">
          {title}
        </Text>
        {list.map((n) => {
          const m = iconForType(n);
          return (
            <Pressable
              key={n.id}
              onPress={() => void markRead(n)}
              onLongPress={() => deleteItem(n)}
              className="mx-4 mb-2 flex-row items-start rounded-2xl bg-white p-3.5"
            >
              {/* Avatar / icon circle */}
              <View
                className={`mr-3 h-11 w-11 items-center justify-center rounded-full ${m.bg}`}
              >
                <Ionicons name={m.icon as any} size={20} color={m.color} />
              </View>

              <View className="flex-1">
                {/* Role + unread dot */}
                <View className="flex-row items-center gap-2 mb-1">
                  {n.role === "buyer" ? (
                    <View className="rounded-full bg-[#e0e7ff] px-2 py-0.5">
                      <Text className="text-[9px] font-bold text-[#3730a3]">BUYING</Text>
                    </View>
                  ) : n.role === "seller" ? (
                    <View className="rounded-full bg-[#fef3c7] px-2 py-0.5">
                      <Text className="text-[9px] font-bold text-[#92400e]">SELLING</Text>
                    </View>
                  ) : null}
                  <Text className="text-[10px] font-semibold uppercase tracking-wide text-[#8e8e93]">
                    {timeAgo(n.created_at)}
                  </Text>
                  {!n.read ? (
                    <View className="h-2 w-2 rounded-full bg-[#0095f6]" />
                  ) : null}
                </View>

                <Text
                  className={`text-sm ${
                    n.read ? "font-semibold text-[#171717]" : "font-bold text-[#171717]"
                  }`}
                >
                  {n.title}
                </Text>
                {n.body ? (
                  <Text className="mt-1 text-xs leading-5 text-[#52525b]" numberOfLines={3}>
                    {n.body}
                  </Text>
                ) : null}

                {n.link_type ? (
                  <Pressable
                    onPress={() => void markRead(n)}
                    className="mt-2.5 self-start flex-row items-center gap-1 rounded-full bg-[#f4f4f5] px-3 py-1.5"
                  >
                    <Text className="text-[11px] font-bold text-[#171717]">
                      {n.link_type === "checkout"
                        ? "Try again"
                        : n.role === "seller"
                          ? "Manage"
                          : "View"}
                    </Text>
                    <Ionicons name="arrow-forward" size={11} color="#171717" />
                  </Pressable>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#fafafa]" edges={["top"]}>
      {/* Instagram-style header */}
      <View className="flex-row items-center justify-between border-b border-[#efefef] bg-white px-4 py-3">
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="items-center justify-center rounded-full h-9 w-9"
          >
            <Ionicons name="arrow-back" size={22} color="#171717" />
          </Pressable>
          <Text className="text-base font-bold text-[#171717]">Notifications</Text>
          {unreadCount > 0 ? (
            <View className="rounded-full bg-[#0095f6] px-2 py-0.5">
              <Text className="text-[10px] font-bold text-white">{unreadCount}</Text>
            </View>
          ) : null}
        </View>
        {unreadCount > 0 ? (
          <Pressable onPress={() => void markAllRead()}>
            <Text className="text-xs font-semibold text-[#0095f6]">Mark all read</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Horizontal filter pills — Instagram story/segment feel */}
      <View className="bg-white">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
        >
          {(["all", "buying", "selling", "reminders", "payments"] as const).map((f) => (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              className={`rounded-full px-3.5 py-1.5 ${
                filter === f ? "bg-[#171717]" : "border border-[#efefef] bg-[#fafafa]"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  filter === f ? "text-white" : "text-[#52525b]"
                }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Count + unread toggle */}
      <View className="flex-row items-center justify-between px-5 pt-3">
        <Text className="text-xs text-[#8e8e93]">
          {filtered.length} {filtered.length === 1 ? "notification" : "notifications"}
        </Text>
        <Pressable
          onPress={() => setShowUnreadOnly((v) => !v)}
          className={`flex-row items-center gap-1.5 rounded-full border px-3 py-1 ${
            showUnreadOnly
              ? "border-[#171717] bg-[#171717]"
              : "border-[#efefef] bg-white"
          }`}
        >
          <Ionicons
            name={showUnreadOnly ? "funnel" : "funnel-outline"}
            size={12}
            color={showUnreadOnly ? "#ffffff" : "#52525b"}
          />
          <Text
            className={`text-[10px] font-bold ${
              showUnreadOnly ? "text-white" : "text-[#52525b]"
            }`}
          >
            Unread only
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor="#171717"
          />
        }
      >
        {loading ? (
          <View className="items-center mt-10">
            <ActivityIndicator color="#171717" />
          </View>
        ) : error ? (
          <View className="mx-5 mt-4 rounded-xl bg-[#fff1f2] p-4">
            <Text className="text-sm text-[#b42318]">{error}</Text>
            <Pressable
              onPress={() => void load()}
              className="mt-3 self-start rounded-lg bg-[#171717] px-4 py-2"
            >
              <Text className="text-sm font-semibold text-white">Try again</Text>
            </Pressable>
          </View>
        ) : filtered.length === 0 ? (
          <View className="items-center px-5 mt-16">
            <View className="items-center justify-center w-16 h-16 bg-white rounded-full">
              <Ionicons name="notifications-outline" size={28} color="#71717a" />
            </View>
            <Text className="mt-4 text-lg font-bold text-[#171717]">
              {filter === "all" ? "No notifications yet" : `No ${filter} notifications`}
            </Text>
            <Text className="mt-2 text-center text-sm text-[#71717a]">
              {filter === "buying"
                ? "When you book a service or buy a product, you'll see order updates here."
                : filter === "selling"
                  ? "When someone books your service or buys your product, you'll see it here."
                  : filter === "reminders"
                    ? "Upcoming booking reminders will appear here."
                    : filter === "payments"
                      ? "Payment confirmations and failures appear here."
                      : "When something happens with your bookings or orders, you'll see it here."}
            </Text>
          </View>
        ) : (
          <>
            {renderGroup("Today", grouped.today)}
            {renderGroup("Yesterday", grouped.yesterday)}
            {renderGroup("Earlier", grouped.earlier)}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}