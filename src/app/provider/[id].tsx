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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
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

function splitSlot(slot: string) {
  const parts = slot.split(" · ");
  return { day: parts[0] ?? slot, time: parts[1] ?? "" };
}

export default function ProviderScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showOwnerPanel, setShowOwnerPanel] = useState(false);

  const [saved, setSaved] = useState(false);
  const [togglingSave, setTogglingSave] = useState(false);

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
          const s = await marketplaceApi.isProviderSaved(getToken, found.id);
          setSaved(!!s?.saved);
        } catch {}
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

  const toggleSave = async () => {
    if (!provider || togglingSave) return;
    setTogglingSave(true);
    const next = !saved;
    setSaved(next);
    try {
      if (next) {
        await marketplaceApi.saveProvider(getToken, provider.id);
      } else {
        await marketplaceApi.unsaveProvider(getToken, provider.id);
      }
    } catch (e) {
      setSaved(!next);
      Alert.alert("Could not save", e instanceof Error ? e.message : "Try again");
    } finally {
      setTogglingSave(false);
    }
  };

  const openSavedServices = () => {
    router.push({ pathname: "/saved", params: { tab: "services" } });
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
        <View className="gap-3 p-5">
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
          <View className="p-4 bg-white rounded-2xl">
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
      <SafeAreaView className="items-center justify-center flex-1 px-5 bg-white">
        <Text className="text-lg font-bold text-[#171717]">Service not found</Text>
        <Text className="mt-2 text-xs text-[#71717a]">id: {String(id ?? "undefined")}</Text>
        {errorMsg ? (
          <Text className="mt-3 text-center text-xs text-[#52525b]">{errorMsg}</Text>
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
  const price =
    typeof provider.price === "number" &&
    Number.isFinite(provider.price) &&
    provider.price >= 0
      ? provider.price
      : null;
  const slots = buildSlots(
    provider.available_days || "Mon,Tue,Wed,Thu,Fri,Sat",
    provider.available_start || "09:00",
    provider.available_end || "18:00",
  );

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
      <View className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: isOwner ? 32 : 120 }}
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
                    transition={200}
                  />
                </View>
              ))}
            </ScrollView>

            <View className="absolute flex-row items-center justify-between left-4 right-4 top-4">
              <Pressable
                onPress={() => router.back()}
                className="items-center justify-center w-10 h-10 rounded-full bg-black/60"
              >
                <Ionicons name="arrow-back" size={20} color="#ffffff" />
              </Pressable>

              <View className="flex-row items-center gap-2">
                {saved ? (
                  <Pressable
                    onPress={openSavedServices}
                    className="flex-row items-center gap-1 px-3 py-2 rounded-full bg-black/60"
                  >
                    <Ionicons name="bookmark" size={14} color="#ffffff" />
                    <Text className="text-[11px] font-bold text-white">Saved</Text>
                  </Pressable>
                ) : null}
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
                  className="items-center justify-center w-10 h-10 rounded-full bg-black/60"
                >
                  <Ionicons name="share-outline" size={18} color="#ffffff" />
                </Pressable>
              </View>
            </View>

            {hasMultiple ? (
              <View className="absolute px-2 py-1 rounded-full right-3 bottom-3 bg-black/60">
                <Text className="text-[10px] font-bold text-white">
                  {page + 1}/{gallery.length}
                </Text>
              </View>
            ) : null}

            {hasMultiple ? (
              <View className="absolute flex-row self-center px-2 py-1 rounded-full bottom-3 bg-black/50">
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
            <View className="p-0.5 border-2 rounded-full border-[#efefef]">
              <RNImage
                source={{ uri: provider.image }}
                style={{ width: 48, height: 48, borderRadius: 24 }}
                resizeMode="cover"
              />
            </View>
            <View className="flex-1 ml-3">
              <Text className="text-base font-bold text-[#171717]">{provider.name}</Text>
              <Text className="mt-0.5 text-xs text-[#8e8e93]">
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

          <View className="flex-row gap-2 px-5">
            <View className="flex-1 p-4 border rounded-2xl border-[#efefef] bg-[#fafafa]">
              <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#8e8e93]">
                Session price
              </Text>
              <Text className="mt-1 text-2xl font-bold text-[#171717]">
                {price === null ? (
                  "Price not set"
                ) : (
                  <>
                    KES {price.toLocaleString()}
                    <Text className="text-xs font-medium text-[#8e8e93]"> / session</Text>
                  </>
                )}
              </Text>
            </View>
            <View className="items-center justify-center px-4 border rounded-2xl border-[#efefef] bg-[#fafafa]">
              <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#8e8e93]">
                Hours
              </Text>
              <Text className="mt-1 text-sm font-bold text-[#171717]">{hoursLabel}</Text>
            </View>
          </View>

          <View className="p-4 mx-5 mt-3 border bg-white rounded-2xl border-[#efefef]">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-bold text-[#171717]">Availability</Text>
              <Ionicons name="time-outline" size={16} color="#8e8e93" />
            </View>
            <Text className="mt-2 text-sm text-[#52525b]">{daysLabel}</Text>
          </View>

          {saved ? (
            <Pressable
              onPress={openSavedServices}
              className="flex-row items-center justify-between p-3.5 mx-5 mt-3 border rounded-2xl border-[#efefef] bg-[#fafafa]"
            >
              <View className="flex-row items-center gap-2.5">
                <View className="items-center justify-center rounded-full w-8 h-8 bg-[#171717]">
                  <Ionicons name="heart" size={14} color="#ffffff" />
                </View>
                <View>
                  <Text className="text-sm font-bold text-[#171717]">Saved to your services</Text>
                  <Text className="text-[11px] text-[#8e8e93]">
                    Tap to view all saved services
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#8e8e93" />
            </Pressable>
          ) : null}

          {provider.description ? (
            <View className="px-5 mt-5">
              <Text className="text-base leading-6 text-[#52525b]">{provider.description}</Text>
            </View>
          ) : null}

          {!isOwner ? (
            <>
              <View className="flex-row items-center justify-between px-5 mt-8">
                <View className="flex-row items-center gap-2">
                  <Text className="text-lg font-bold text-[#171717]">Available sessions</Text>
                  <View className="rounded-full bg-[#f4f4f5] px-2 py-0.5">
                    <Text className="text-[10px] font-bold text-[#52525b]">{slots.length}</Text>
                  </View>
                </View>
                <Ionicons name="calendar-outline" size={18} color="#8e8e93" />
              </View>

              {slots.length === 0 ? (
                <View className="p-5 mx-5 mt-3 border border-dashed rounded-2xl border-[#e5e5e5]">
                  <Text className="text-sm text-center text-[#71717a]">
                    No open sessions in the next 7 days.
                  </Text>
                </View>
              ) : (
                <View className="px-5 mt-3">
                  <View className="flex-row flex-wrap justify-between">
                    {slots.map((slot) => {
                      const { day, time } = splitSlot(slot);
                      return (
                        <Pressable
                          key={slot}
                          disabled={price === null}
                          onPress={() =>
                            price !== null &&
                            router.push({
                              pathname: "/checkout",
                              params: {
                                kind: "booking",
                                itemId: provider.id,
                                title: provider.name,
                                amount: String(price),
                                slot,
                              },
                            })
                          }
                          accessibilityState={{ disabled: price === null }}
                          style={{ width: "48%", opacity: price === null ? 0.55 : 1 }}
                          className="p-3.5 mb-2.5 border rounded-2xl border-[#efefef] bg-white"
                        >
                          <View className="flex-row items-center justify-between">
                            <Text className="text-[11px] font-bold uppercase tracking-wide text-[#8e8e93]">
                              {day}
                            </Text>
                            <View className="items-center justify-center rounded-full w-6 h-6 bg-[#f4f4f5]">
                              <Ionicons name="arrow-forward" size={11} color="#171717" />
                            </View>
                          </View>
                          <Text className="mt-1 text-lg font-bold text-[#171717]">{time}</Text>
                          <Text className="mt-0.5 text-[11px] text-[#8e8e93]">
                            {price === null
                              ? "Price not set"
                              : `KES ${price.toLocaleString()} · 1 session`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </>
          ) : (
            <>
              <Pressable
                onPress={() => setShowOwnerPanel((v) => !v)}
                className="flex-row items-center justify-between p-4 mx-5 mt-6 bg-white border rounded-2xl border-[#efefef]"
              >
                <View className="flex-row items-center gap-3">
                  <View className="items-center justify-center w-10 h-10 rounded-full bg-[#171717]">
                    <Ionicons name="briefcase" size={16} color="#ffffff" />
                  </View>
                  <View>
                    <Text className="text-sm font-bold text-[#171717]">Incoming bookings</Text>
                    <Text className="text-xs text-[#8e8e93]">{bookings.length} total</Text>
                  </View>
                </View>
                <Ionicons
                  name={showOwnerPanel ? "chevron-up" : "chevron-down"}
                  size={18}
                  color="#8e8e93"
                />
              </Pressable>

              {showOwnerPanel && (
                <View className="gap-2.5 px-5 mt-3">
                  {bookings.length === 0 ? (
                    <View className="p-4 border rounded-2xl border-[#efefef] bg-[#fafafa]">
                      <Text className="text-sm text-[#71717a]">
                        No bookings yet. When customers book a slot, they'll appear here.
                      </Text>
                    </View>
                  ) : (
                    bookings.map((b) => (
                      <View key={b.id} className="p-4 border rounded-2xl border-[#efefef]">
                        <View className="flex-row items-center justify-between">
                          <Text className="text-sm font-bold text-[#171717]">{b.slot}</Text>
                          <Text
                            className={`text-xs font-semibold ${
                              b.status === "confirmed"
                                ? "text-[#15803d]"
                                : b.status === "completed"
                                  ? "text-[#3730a3]"
                                  : b.status === "cancelled"
                                    ? "text-[#52525b]"
                                    : "text-[#92400e]"
                            }`}
                          >
                            {b.status}
                          </Text>
                        </View>
                        <Text className="mt-1 text-sm text-[#52525b]">Phone: {b.phone}</Text>
                        <Text className="mt-1 text-sm text-[#52525b]">
                          {b.amount !== null
                            ? `KES ${b.amount.toLocaleString()}`
                            : price === null
                              ? "Price unavailable"
                              : `KES ${price.toLocaleString()}`}
                        </Text>
                        {b.status === "pending" && (
                          <View className="flex-row gap-2 mt-3">
                            <Pressable
                              onPress={() => void changeBooking(b.id, "confirmed")}
                              className="flex-1 px-3 py-2 rounded-lg bg-[#171717]"
                            >
                              <Text className="text-xs font-bold text-center text-white">Confirm</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => void changeBooking(b.id, "cancelled")}
                              className="flex-1 px-3 py-2 border rounded-lg border-[#efefef]"
                            >
                              <Text className="text-xs font-semibold text-center text-[#52525b]">Cancel</Text>
                            </Pressable>
                          </View>
                        )}
                        {b.status === "confirmed" && (
                          <Pressable
                            onPress={() => void changeBooking(b.id, "completed")}
                            className="px-3 py-2 mt-3 rounded-lg bg-[#171717]"
                          >
                            <Text className="text-xs font-bold text-center text-white">Mark completed</Text>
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
          <View
            className="px-5 pt-3 bg-white border-t border-[#efefef]"
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          >
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => void toggleSave()}
                disabled={togglingSave}
                className="items-center justify-center border rounded-full w-12 h-12 border-[#efefef]"
                style={{ opacity: togglingSave ? 0.6 : 1 }}
              >
                <Ionicons
                  name={saved ? "heart" : "heart-outline"}
                  size={20}
                  color="#171717"
                />
              </Pressable>
              <Pressable
                disabled={price === null}
                onPress={() => {
                  if (price === null) return;
                  if (slots.length > 0) {
                    router.push({
                      pathname: "/checkout",
                      params: {
                        kind: "booking",
                        itemId: provider.id,
                        title: provider.name,
                        amount: String(price),
                        slot: slots[0],
                      },
                    });
                  } else {
                    Alert.alert("No sessions", "No open sessions in the next 7 days.");
                  }
                }}
                accessibilityState={{ disabled: price === null }}
                style={{ opacity: price === null ? 0.55 : 1 }}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-full bg-[#171717] px-5 py-3.5"
              >
                <Text className="text-sm font-bold text-white">
                  {price === null ? "Price unavailable" : "Book session"}
                </Text>
                {price !== null ? (
                  <Ionicons name="arrow-forward" size={14} color="#ffffff" />
                ) : null}
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}