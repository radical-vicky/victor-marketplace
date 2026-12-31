import { useAuth } from "@clerk/expo";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image as RNImage,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Share } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { marketplaceApi } from "../../lib/api";
import { SkeletonBlock } from "../../components/skeleton";
import { type Provider } from "../../lib/marketplace";

type Booking = {
  id: string;
  slot: string;
  phone: string;
  status: string;
  amount: number | null;
  created_at: string;
  customer_id?: string;
};

const { width: winW } = Dimensions.get("window");
const AUTOPLAY_MS = 4000;

function buildSlots(days: string, start: string, end: string) {
  const dayList = days ? days.split(",") : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const [sh] = (start || "09:00").split(":").map(Number);
  const [eh, em] = (end || "18:00").split(":").map(Number);
  const slots: string[] = [];
  const now = new Date();
  for (let offset = 0; offset < 7; offset++) {
    const d = new Date(now);
    d.setDate(now.getDate() + offset);
    const dayShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    if (!dayList.includes(dayShort)) continue;
    for (let h = sh; h <= eh; h++) {
      if (h === eh && em === 0) break;
      slots.push(
        `${offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : dayShort} · ${String(h).padStart(2, "0")}:00`,
      );
    }
  }
  return slots.slice(0, 6);
}

export default function ProviderScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { getToken } = useAuth();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showOwnerPanel, setShowOwnerPanel] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const galleryH = Math.min(winW * 1.15, 520);

  const load = useCallback(async () => {
    if (!id) {
      setErrorMsg("Missing id parameter");
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setErrorMsg(null);
    try {
      const found = await marketplaceApi.providerById(getToken, String(id)).catch(() => null);
      setProvider(found);
      if (found) {
        try {
          const mine = await marketplaceApi.myListings(getToken);
          const owns = mine.providers.some((p) => String(p.id) === String(found.id));
          setIsOwner(owns);
          if (owns) {
            const b = await marketplaceApi.providerBookings(getToken, found.id);
            setBookings(b);
          }
        } catch {}
      } else {
        setErrorMsg("Provider not found");
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const gallery =
    provider?.images && provider.images.length > 0
      ? provider.images
      : provider
        ? [provider.image]
        : [];
  const hasMultiple = gallery.length > 1;

  useEffect(() => {
    if (!hasMultiple || paused) return;
    const t = setInterval(() => {
      setPage((prev) => {
        const next = (prev + 1) % gallery.length;
        scrollRef.current?.scrollTo({ x: next * winW, animated: true });
        return next;
      });
    }, AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [hasMultiple, paused, gallery.length]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const w = e.nativeEvent.layoutMeasurement.width || winW;
    const p = Math.round(e.nativeEvent.contentOffset.x / w);
    if (p !== page) setPage(p);
    setTimeout(() => setPaused(false), 1500);
  };

  const changeBooking = async (
    bookingId: string,
    status: "confirmed" | "completed" | "cancelled",
  ) => {
    try {
      await marketplaceApi.updateBookingStatus(getToken, bookingId, status);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status } : b)));
    } catch (e) {
      Alert.alert("Could not update", e instanceof Error ? e.message : "Try again");
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
        <View className="flex-row items-center justify-between px-4 pt-3">
          <SkeletonBlock width={40} height={40} borderRadius={20} />
        </View>
        <View className="mt-3">
          <SkeletonBlock height={galleryH} borderRadius={0} />
        </View>
        <View className="p-5 gap-3">
          <View className="flex-row items-center gap-3">
            <SkeletonBlock width={44} height={44} borderRadius={22} />
            <View className="flex-1 gap-2">
              <SkeletonBlock width={140} height={14} />
              <SkeletonBlock width={90} height={10} />
            </View>
          </View>
          <View className="mt-3 rounded-2xl bg-[#fafafa] p-4">
            <SkeletonBlock width={80} height={10} />
            <SkeletonBlock width={120} height={22} style={{ marginTop: 10 }} />
          </View>
          <View className="rounded-2xl bg-white p-4">
            <SkeletonBlock width={100} height={12} />
            <SkeletonBlock width={180} height={10} style={{ marginTop: 8 }} />
            <SkeletonBlock width={140} height={10} style={{ marginTop: 6 }} />
          </View>
          <SkeletonBlock width="90%" height={12} style={{ marginTop: 12 }} />
          <SkeletonBlock width="75%" height={12} />
        </View>
      </SafeAreaView>
    );
  }

  if (!provider) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-white px-5">
        <Text className="text-lg font-bold text-[#171717]">Service not found</Text>
        <Text className="mt-2 text-xs text-[#71717a]">id: {String(id ?? "undefined")}</Text>
        {errorMsg ? (
          <Text className="mt-3 text-center text-xs text-[#b42318]">{errorMsg}</Text>
        ) : null}
        <Pressable
          onPress={() => router.back()}
          className="mt-5 rounded-full bg-[#171717] px-6 py-3"
        >
          <Text className="font-bold text-white">Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const daysLabel = provider.available_days
    ? provider.available_days.split(",").join(" · ")
    : "Mon–Sat";
  const hoursLabel = `${provider.available_start ?? "09:00"} – ${provider.available_end ?? "18:00"}`;
  const slots = buildSlots(
    provider.available_days || "Mon,Tue,Wed,Thu,Fri,Sat",
    provider.available_start || "09:00",
    provider.available_end || "18:00",
  );

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-28"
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
        <View className="relative w-full bg-black" style={{ height: galleryH }}>
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={{ height: galleryH }}
            onScrollBeginDrag={() => setPaused(true)}
            onMomentumScrollEnd={onScrollEnd}
          >
            {gallery.map((uri, idx) => (
              <View
                key={`${uri}-${idx}`}
                className="items-center justify-center bg-black"
                style={{ width: winW, height: galleryH }}
              >
                <ExpoImage
                  source={{ uri }}
                  style={{ width: winW, height: galleryH }}
                  contentFit="cover"
                />
              </View>
            ))}
          </ScrollView>

          <View className="absolute left-4 right-4 top-4 flex-row items-center justify-between">
            <Pressable
              onPress={() => router.back()}
              className="h-10 w-10 items-center justify-center rounded-full bg-black/60"
            >
              <Ionicons name="arrow-back" size={20} color="#ffffff" />
            </Pressable>
            <Pressable
              onPress={async () => {
                if (!provider) return;
                try {
                  await Share.share({
                    title: provider.name,
                    message: `Book ${provider.name} on Victor — ${provider.category} in ${provider.location || "Kenya"}.\nvictorapp://provider/${provider.id}`,
                  });
                } catch (e) {
                  Alert.alert("Could not share", e instanceof Error ? e.message : "Try again");
                }
              }}
              className="h-10 w-10 items-center justify-center rounded-full bg-black/60"
            >
              <Ionicons name="share-outline" size={18} color="#ffffff" />
            </Pressable>
          </View>

          {hasMultiple ? (
            <View className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2 py-1">
              <Text className="text-[10px] font-bold text-white">
                {page + 1}/{gallery.length}
              </Text>
            </View>
          ) : null}

          {hasMultiple ? (
            <View className="absolute bottom-3 flex-row self-center rounded-full bg-black/50 px-2 py-1">
              {gallery.map((_, idx) => (
                <View
                  key={idx}
                  className={`mx-0.5 h-1.5 rounded-full ${
                    idx === page ? "w-4 bg-white" : "w-1.5 bg-white/50"
                  }`}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View className="flex-row items-center px-5 py-4">
          <RNImage
            source={{ uri: provider.image }}
            style={{ width: 44, height: 44, borderRadius: 22 }}
            resizeMode="cover"
          />
          <View className="ml-3 flex-1">
            <Text className="text-base font-bold text-[#171717]">{provider.name}</Text>
            <Text className="mt-0.5 text-xs text-[#71717a]">
              {provider.category}
              {provider.location ? ` · ${provider.location}` : ""}
            </Text>
          </View>
          {provider.rating != null ? (
            <View className="flex-row items-center gap-1 rounded-full bg-[#fef3c7] px-3 py-1.5">
              <Ionicons name="star" size={12} color="#92400e" />
              <Text className="text-xs font-bold text-[#92400e]">{provider.rating}</Text>
            </View>
          ) : null}
        </View>

        <View className="mx-5 rounded-2xl bg-[#fafafa] p-4">
          <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#a1a1aa]">
            Session price
          </Text>
          <Text className="mt-1 text-3xl font-bold text-[#171717]">
            KES 1,500
            <Text className="text-sm font-medium text-[#71717a]"> / session</Text>
          </Text>
        </View>

        <View className="mx-5 mt-3 rounded-2xl bg-white p-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold text-[#171717]">Availability</Text>
            <Ionicons name="time-outline" size={16} color="#71717a" />
          </View>
          <Text className="mt-2 text-sm text-[#52525b]">{daysLabel}</Text>
          <Text className="mt-1 text-sm text-[#52525b]">{hoursLabel}</Text>
        </View>

        {provider.description ? (
          <View className="mt-5 px-5">
            <Text className="text-base leading-6 text-[#52525b]">{provider.description}</Text>
          </View>
        ) : null}

        {!isOwner ? (
          <>
            <Text className="mt-8 px-5 text-xl font-bold text-[#171717]">
              Available sessions
            </Text>
            {slots.length === 0 ? (
              <Text className="mt-3 px-5 text-sm text-[#71717a]">
                No open sessions in the next 7 days.
              </Text>
            ) : (
              <View className="mt-3 gap-3 px-5">
                {slots.map((slot) => (
                  <Pressable
                    key={slot}
                    onPress={() =>
                      router.push({
                        pathname: "/checkout",
                        params: {
                          kind: "booking",
                          itemId: provider.id,
                          title: provider.name,
                          amount: "1500",
                          slot,
                        },
                      })
                    }
                    className="flex-row items-center justify-between rounded-2xl bg-white p-4"
                  >
                    <View className="flex-row items-center gap-3">
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-[#171717]">
                        <Ionicons name="calendar" size={16} color="#ffffff" />
                      </View>
                      <View>
                        <Text className="text-sm font-bold text-[#171717]">{slot}</Text>
                        <Text className="text-xs text-[#71717a]">KES 1,500 · Book session</Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
                  </Pressable>
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            <Pressable
              onPress={() => setShowOwnerPanel((v) => !v)}
              className="mx-5 mt-6 flex-row items-center justify-between rounded-2xl border border-[#e5e5e5] bg-white p-4"
            >
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-[#171717]">
                  <Ionicons name="briefcase" size={16} color="#ffffff" />
                </View>
                <View>
                  <Text className="text-sm font-bold text-[#171717]">Incoming bookings</Text>
                  <Text className="text-xs text-[#71717a]">{bookings.length} total</Text>
                </View>
              </View>
              <Ionicons
                name={showOwnerPanel ? "chevron-up" : "chevron-down"}
                size={18}
                color="#71717a"
              />
            </Pressable>

            {showOwnerPanel && (
              <View className="mt-3 gap-3 px-5">
                {bookings.length === 0 ? (
                  <View className="rounded-2xl bg-[#fafafa] p-4">
                    <Text className="text-sm text-[#71717a]">
                      No bookings yet. When customers book a slot, they'll appear here.
                    </Text>
                  </View>
                ) : (
                  bookings.map((b) => (
                    <View key={b.id} className="rounded-2xl border border-[#e5e5e5] p-4">
                      <View className="flex-row items-center justify-between">
                        <Text className="text-sm font-bold text-[#171717]">{b.slot}</Text>
                        <Text
                          className={`text-xs font-semibold ${
                            b.status === "confirmed"
                              ? "text-[#15803d]"
                              : b.status === "completed"
                                ? "text-[#3730a3]"
                                : b.status === "cancelled"
                                  ? "text-[#b42318]"
                                  : "text-[#92400e]"
                          }`}
                        >
                          {b.status}
                        </Text>
                      </View>
                      <Text className="mt-1 text-sm text-[#52525b]">Phone: {b.phone}</Text>
                      <Text className="mt-1 text-sm text-[#52525b]">
                        KES {(b.amount ?? 1500).toLocaleString()}
                      </Text>
                      {b.status === "pending" && (
                        <View className="mt-3 flex-row gap-2">
                          <Pressable
                            onPress={() => void changeBooking(b.id, "confirmed")}
                            className="flex-1 rounded-lg bg-[#171717] px-3 py-2"
                          >
                            <Text className="text-center text-xs font-bold text-white">Confirm</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => void changeBooking(b.id, "cancelled")}
                            className="flex-1 rounded-lg border border-[#e5e5e5] px-3 py-2"
                          >
                            <Text className="text-center text-xs font-semibold text-[#b42318]">Cancel</Text>
                          </Pressable>
                        </View>
                      )}
                      {b.status === "confirmed" && (
                        <Pressable
                          onPress={() => void changeBooking(b.id, "completed")}
                          className="mt-3 rounded-lg bg-[#171717] px-3 py-2"
                        >
                          <Text className="text-center text-xs font-bold text-white">Mark completed</Text>
                        </Pressable>
                      )}
                    </View>
                  ))
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {!isOwner && (
        <View className="absolute inset-x-0 bottom-0 border-t border-[#e5e5e5] bg-white px-5 py-3">
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => Alert.alert("Save", "Saved services coming soon")}
              className="h-12 w-12 items-center justify-center rounded-full border border-[#e5e5e5]"
            >
              <Ionicons name="heart-outline" size={20} color="#171717" />
            </Pressable>
            <Pressable
              onPress={() => {
                if (slots.length > 0) {
                  router.push({
                    pathname: "/checkout",
                    params: {
                      kind: "booking",
                      itemId: provider.id,
                      title: provider.name,
                      amount: "1500",
                      slot: slots[0],
                    },
                  });
                } else {
                  Alert.alert("No sessions", "No open sessions in the next 7 days.");
                }
              }}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-full bg-[#171717] px-5 py-3.5"
            >
              <Text className="text-sm font-bold text-white">Book session</Text>
              <Ionicons name="arrow-forward" size={14} color="#ffffff" />
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}



