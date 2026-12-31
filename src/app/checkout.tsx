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
import { type Product } from "../lib/marketplace";

const { width: winW } = Dimensions.get("window");
const AUTOPLAY_MS = 4000;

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
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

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
    if (!params.itemId || params.kind === "booking") {
      setLoadingProduct(false);
      return;
    }
    marketplaceApi
      .productById(getToken, String(params.itemId))
      .then((p) => {
        if (mounted) setProduct(p);
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setLoadingProduct(false);
      });
    return () => {
      mounted = false;
    };
  }, [getToken, params.itemId, params.kind]);

  const gallery: string[] = product
    ? product.images && product.images.length > 0
      ? product.images
      : [product.image]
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

  const sellerName = product?.seller ?? null;
  const sellerAvatar = product?.image ?? gallery[0] ?? null;

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Full-bleed product gallery — matches ProductScreen */}
          <View className="relative w-full bg-black" style={{ height: galleryH }}>
            {loadingProduct ? (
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

            {/* Top overlay controls */}
            <View className="absolute flex-row items-center justify-between left-4 right-4 top-4">
              <Pressable
                onPress={() => router.back()}
                className="items-center justify-center w-10 h-10 rounded-full bg-black/60"
              >
                <Ionicons name="arrow-back" size={20} color="#ffffff" />
              </Pressable>
              <Pressable
                onPress={async () => {
                  const title = params.title ?? product?.name ?? "Item";
                  const amount = Number(params.amount || product?.price || 0);
                  try {
                    await Share.share({
                      title,
                      message: `Check out ${title} on Victor — KES ${amount.toLocaleString()}.\nvictorapp://product/${params.itemId ?? ""}`,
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

            {/* Page counter */}
            {hasMultiple ? (
              <View className="absolute px-2 py-1 rounded-full right-3 bottom-3 bg-black/60">
                <Text className="text-[10px] font-bold text-white">
                  {page + 1}/{gallery.length}
                </Text>
              </View>
            ) : null}

            {/* Pagination dots */}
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

          {/* Title + price strip */}
          <View className="px-5 py-4 border-b border-[#efefef]">
            <Text className="text-xl font-bold text-[#171717]" numberOfLines={2}>
              {params.title ?? product?.name ?? "Item"}
            </Text>
            {params.slot ? (
              <Text className="mt-1 text-sm text-[#71717a]">{params.slot}</Text>
            ) : null}
            <Text className="mt-2 text-2xl font-bold text-[#171717]">
              KES {Number(params.amount || product?.price || 0).toLocaleString()}
            </Text>
          </View>

          {/* Seller row — Instagram profile-row style */}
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
                  {product?.category ?? "Marketplace seller"}
                </Text>
              </View>
              <View className="rounded-full bg-[#dcfce7] px-3 py-1.5">
                <Text className="text-xs font-bold text-[#15803d]">In stock</Text>
              </View>
            </View>
          ) : null}

          {/* Order summary */}
          <View className="px-5 mt-5">
            <View className="p-4 border rounded-2xl border-[#efefef] bg-[#fafafa]">
              <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#a1a1aa]">
                Order summary
              </Text>
              <View className="flex-row items-center justify-between mt-3">
                <Text className="text-sm text-[#52525b]">Item</Text>
                <Text className="flex-1 ml-4 text-sm font-semibold text-right text-[#171717]" numberOfLines={1}>
                  {params.title ?? product?.name ?? "Item"}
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
                  KES {Number(params.amount || product?.price || 0).toLocaleString()}
                </Text>
              </View>
            </View>
          </View>

          {/* M-Pesa panel */}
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
                disabled={busy}
                onPress={submit}
                className={`mt-4 flex-row items-center justify-center gap-2 rounded-xl px-4 py-4 ${
                  busy ? "bg-[#a1a1aa]" : "bg-[#171717]"
                }`}
              >
                {busy ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Ionicons name="lock-closed" size={15} color="#ffffff" />
                )}
                <Text className="font-bold text-white">
                  {busy ? "Starting payment..." : "Pay with M-Pesa"}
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