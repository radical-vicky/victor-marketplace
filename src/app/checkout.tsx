import { useAuth } from "@clerk/expo";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image as RNImage,
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Share } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { marketplaceApi } from "../lib/api";
import { type Product, type Provider } from "../lib/marketplace";

const { width: winW } = Dimensions.get("window");
const AUTOPLAY_MS = 4000;
const POLL_MS = 3000;

export default function CheckoutScreen() {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    kind?: string;
    itemId?: string;
    title?: string;
    amount?: string;
    slot?: string;
  }>();

  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loadingItem, setLoadingItem] = useState(true);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

  const [waiting, setWaiting] = useState(false);
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);
  const [waitStatus, setWaitStatus] = useState<string>("pending");
  const [cancelling, setCancelling] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const galleryH = Math.min(winW * 1.15, 520);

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

  useEffect(() => {
    let mounted = true;
    if (!params.itemId) {
      setLoadingItem(false);
      return;
    }
    if (params.kind === "booking") {
      marketplaceApi
        .providerById(getToken, String(params.itemId))
        .then((p) => {
          if (mounted) setProvider(p);
        })
        .catch(() => undefined)
        .finally(() => {
          if (mounted) setLoadingItem(false);
        });
    } else {
      marketplaceApi
        .productById(getToken, String(params.itemId))
        .then((p) => {
          if (mounted) setProduct(p);
        })
        .catch(() => undefined)
        .finally(() => {
          if (mounted) setLoadingItem(false);
        });
    }
    return () => {
      mounted = false;
    };
  }, [getToken, params.itemId, params.kind]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const gallery: string[] = provider
    ? provider.images && provider.images.length > 0
      ? provider.images
      : provider.image
        ? [provider.image]
        : []
    : product
      ? product.images && product.images.length > 0
        ? product.images
        : product.image
          ? [product.image]
          : []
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

  const startPolling = (checkoutId: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const { status } = await marketplaceApi.paymentStatus(getToken, checkoutId);
        setWaitStatus(status);
        if (status === "paid" || status === "failed" || status === "cancelled") {
          if (pollRef.current) clearInterval(pollRef.current);
          if (status === "paid") {
            Alert.alert(
              "Payment confirmed",
              "Your payment was received. We'll notify you when the order is fulfilled.",
              [
                {
                  text: "View orders",
                  onPress: () => {
                    setWaiting(false);
                    router.replace("/(home)/bookings");
                  },
                },
              ],
            );
          } else if (status === "failed") {
            setWaiting(false);
            setCheckoutRequestId(null);
            Alert.alert(
              "Payment failed",
              "Your M-Pesa payment did not complete. You can try again.",
            );
          }
        }
      } catch {
      }
    }, POLL_MS);
  };

  const submit = async () => {
    if (!phone.trim()) {
      Alert.alert(
        "Phone number required",
        "Enter the M-Pesa number to use for this payment.",
      );
      return;
    }

    const token = await getToken();
    if (!token) {
      Alert.alert(
        "Session expired",
        "Please sign out and sign in again, then retry the payment.",
      );
      return;
    }

    setBusy(true);
    try {
      let response: any;

      if (params.kind === "booking") {
        const amount = bookingPrice;
        if (amount === null) {
          Alert.alert(
            "Price unavailable",
            "This service has not set a price yet. Please contact the provider.",
          );
          return;
        }

        const booking: any = await marketplaceApi.createBooking(getToken, {
          providerId: params.itemId,
          slot: params.slot,
          phone: phone.trim(),
        });

        response = await marketplaceApi.createPayment(getToken, {
          phone: phone.trim(),
          amount,
          bookingId: booking?.id,
        });
      } else {
        response = await marketplaceApi.createPayment(getToken, {
          phone: phone.trim(),
          amount: Number(params.amount),
          productId: params.itemId,
        });
      }

      const checkoutId =
        response?.checkoutRequestId ??
        response?.CheckoutRequestID ??
        response?.raw?.CheckoutRequestID ??
        response?.raw?.checkoutRequestId ??
        null;

      if (!checkoutId) {
        const serverError =
          response?.error ||
          response?.detail?.errorMessage ||
          response?.detail?.ResponseDescription ||
          "M-Pesa did not return a checkout request id.";
        throw new Error(serverError);
      }

      setCheckoutRequestId(checkoutId);
      setWaitStatus("pending");
      setWaiting(true);
      startPolling(checkoutId);
    } catch (error) {
      Alert.alert(
        "Payment failed",
        error instanceof Error ? error.message : "Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const cancelWaiting = async () => {
    if (!checkoutRequestId || cancelling) return;
    setCancelling(true);
    try {
      if (pollRef.current) clearInterval(pollRef.current);
      await marketplaceApi.cancelPayment(getToken, checkoutRequestId).catch(() => undefined);
      setWaiting(false);
      setCheckoutRequestId(null);
      setWaitStatus("pending");
    } finally {
      setCancelling(false);
    }
  };

  const sellerName = provider?.name ?? product?.seller ?? null;
  const sellerAvatar = provider?.image ?? product?.image ?? gallery[0] ?? null;
  const displayTitle = params.title ?? provider?.name ?? product?.name ?? "Item";
  const bookingPrice =
    typeof provider?.price === "number" &&
    Number.isFinite(provider.price) &&
    provider.price >= 0
      ? provider.price
      : null;
  const displayAmount =
    params.kind === "booking"
      ? bookingPrice
      : Number(params.amount || product?.price || 1500);
  const displayAmountLabel =
    displayAmount === null ? "Price unavailable" : `KES ${displayAmount.toLocaleString()}`;

  if (waiting) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
        <View className="items-center justify-center flex-1 px-6">
          <View className="items-center justify-center w-20 h-20 bg-[#f4f4f5] rounded-full">
            <ActivityIndicator color="#171717" size="large" />
          </View>
          <Text className="mt-6 text-2xl font-bold text-[#171717]">
            Waiting for M-Pesa
          </Text>
          <Text className="mt-2 text-center text-base text-[#52525b]">
            We sent a payment prompt to your phone. Enter your M-Pesa PIN to complete the
            payment of {displayAmountLabel}.
          </Text>
          <View className="flex-row items-center gap-2 mt-4 px-3 py-1.5 rounded-full bg-[#fafafa] border border-[#efefef]">
            <View className="w-2 h-2 rounded-full bg-[#171717]" />
            <Text className="text-xs font-semibold text-[#52525b]">
              Status: {waitStatus}
            </Text>
          </View>

          <Pressable
            disabled={cancelling}
            onPress={() => void cancelWaiting()}
            className={`mt-10 rounded-full px-6 py-3 border border-[#efefef] ${
              cancelling ? "bg-[#f4f4f5]" : "bg-white"
            }`}
          >
            <Text className="text-sm font-bold text-[#171717]">
              {cancelling ? "Cancelling..." : "Cancel payment"}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 24}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 40 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View className="relative w-full bg-black" style={{ height: galleryH }}>
            {loadingItem ? (
              <View className="items-center justify-center flex-1">
                <ActivityIndicator color="#ffffff" />
              </View>
            ) : gallery.length > 0 ? (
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
            ) : (
              <View className="items-center justify-center flex-1">
                <Ionicons name="image-outline" size={42} color="#a1a1aa" />
                <Text className="mt-2 text-xs text-white/60">No image</Text>
              </View>
            )}

            <View className="absolute flex-row items-center justify-between left-4 right-4 top-4">
              <Pressable
                onPress={() => router.back()}
                className="items-center justify-center w-10 h-10 rounded-full bg-black/60"
              >
                <Ionicons name="arrow-back" size={20} color="#ffffff" />
              </Pressable>
              <Pressable
                onPress={async () => {
                  try {
                    await Share.share({
                      title: displayTitle,
                      message: `Check out ${displayTitle} on Victor — ${displayAmountLabel}.\nvictorapp://product/${params.itemId ?? ""}`,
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

          <View className="px-5 py-4 border-b border-[#efefef]">
            <Text className="text-xl font-bold text-[#171717]" numberOfLines={2}>
              {displayTitle}
            </Text>
            {params.slot ? (
              <Text className="mt-1 text-sm text-[#71717a]">{params.slot}</Text>
            ) : null}
            <Text className="mt-2 text-2xl font-bold text-[#171717]">
              {displayAmountLabel}
            </Text>
          </View>

          {sellerName ? (
            <View className="flex-row items-center px-5 py-4 border-b border-[#efefef]">
              <RNImage
                source={{ uri: sellerAvatar ?? "" }}
                style={{ width: 44, height: 44, borderRadius: 22 }}
                resizeMode="cover"
              />
              <View className="flex-1 ml-3">
                <Text className="text-base font-bold text-[#171717]">{sellerName}</Text>
                <Text className="mt-0.5 text-xs text-[#71717a]">
                  {provider?.category ?? product?.category ?? "Victor-Mart"}
                </Text>
              </View>
              <View className="rounded-full bg-[#dcfce7] px-3 py-1.5">
                <Text className="text-xs font-bold text-[#15803d]">
                  {params.kind === "booking" ? "Available" : "In stock"}
                </Text>
              </View>
            </View>
          ) : null}

          <View className="px-5 mt-5">
            <View className="p-4 border rounded-2xl border-[#efefef] bg-[#fafafa]">
              <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#a1a1aa]">
                Order summary
              </Text>
              <View className="flex-row items-center justify-between mt-3">
                <Text className="text-sm text-[#52525b]">Item</Text>
                <Text
                  className="flex-1 ml-4 text-sm font-semibold text-right text-[#171717]"
                  numberOfLines={1}
                >
                  {displayTitle}
                </Text>
              </View>
              {params.slot ? (
                <View className="flex-row items-center justify-between mt-2">
                  <Text className="text-sm text-[#52525b]">Slot</Text>
                  <Text className="text-sm font-semibold text-[#171717]">{params.slot}</Text>
                </View>
              ) : null}
              <View className="flex-row items-center justify-between pt-3 mt-3 border-t border-dashed border-[#e5e5e5]">
                <Text className="text-sm font-bold text-[#171717]">Total</Text>
                <Text className="text-lg font-bold text-[#171717]">
                  {displayAmountLabel}
                </Text>
              </View>
            </View>
          </View>

          <View className="px-5 mt-5">
            <View className="p-4 bg-white border rounded-2xl border-[#efefef]">
              <View className="flex-row items-center gap-2">
                <View className="items-center justify-center w-8 h-8 rounded-full bg-[#dcfce7]">
                  <Ionicons name="phone-portrait-outline" size={16} color="#15803d" />
                </View>
                <View className="flex-1">
                  <Text className="text-base font-bold text-[#171717]">
                    M-Pesa phone number
                  </Text>
                  <Text className="mt-0.5 text-xs text-[#71717a]">
                    Used to complete this payment and settle the seller.
                  </Text>
                </View>
              </View>

              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="07XX XXX XXX"
                placeholderTextColor="#a1a1aa"
                className="mt-4 rounded-xl border border-[#e5e5e5] bg-[#fafafa] px-4 py-4 text-base text-[#171717]"
              />

              <Pressable
                disabled={
                  busy ||
                  (params.kind === "booking" && (loadingItem || bookingPrice === null))
                }
                onPress={submit}
                className={`mt-4 flex-row items-center justify-center gap-2 rounded-xl px-4 py-4 ${
                  busy ||
                  (params.kind === "booking" && (loadingItem || bookingPrice === null))
                    ? "bg-[#a1a1aa]"
                    : "bg-[#171717]"
                }`}
              >
                {busy ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Ionicons name="lock-closed" size={15} color="#ffffff" />
                )}
                <Text className="font-bold text-white">
                  {busy
                    ? "Starting payment..."
                    : params.kind === "booking" && (loadingItem || bookingPrice === null)
                      ? "Service price unavailable"
                      : "Pay with M-Pesa"}
                </Text>
              </Pressable>

              <Text className="mt-3 text-center text-[11px] leading-4 text-[#a1a1aa]">
                You'll receive an M-Pesa prompt on your phone. Enter your PIN to complete
                payment. Funds are held securely until delivery is confirmed.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}