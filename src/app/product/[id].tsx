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
import { type Product } from "../../lib/marketplace";

type Order = {
  id: string;
  amount: number;
  phone: string;
  status: string;
  created_at: string;
  customer_id?: string;
};

const { width: winW } = Dimensions.get("window");
const AUTOPLAY_MS = 4000;

export default function ProductScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { getToken } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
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
      const found = await marketplaceApi.productById(getToken, String(id)).catch(() => null);
      setProduct(found);
      if (found) {
        try {
          const s = await marketplaceApi.isProductSaved(getToken, found.id);
          setSaved(!!s?.saved);
        } catch {}
        try {
          const mine = await marketplaceApi.myListings(getToken);
          const owns = mine.products.some((p) => String(p.id) === String(found.id));
          setIsOwner(owns);
          if (owns) {
            const o = await marketplaceApi.productOrders(getToken, found.id);
            setOrders(o);
          }
        } catch {}
      } else {
        setErrorMsg("Product not found");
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
    product?.images && product.images.length > 0 ? product.images : product ? [product.image] : [];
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

  const toggleStock = async (inStock: boolean) => {
    if (!product) return;
    try {
      await marketplaceApi.updateProduct(getToken, product.id, { in_stock: inStock });
      setProduct((prev) => (prev ? { ...prev, in_stock: inStock } : prev));
    } catch (e) {
      Alert.alert("Could not update stock", e instanceof Error ? e.message : "Try again");
    }
  };

  const adjustStock = async (delta: number) => {
    if (!product) return;
    const next = Math.max(0, (product.stock_count ?? 0) + delta);
    try {
      await marketplaceApi.updateProduct(getToken, product.id, {
        stock_count: next,
        in_stock: next > 0,
      });
      setProduct((prev) => (prev ? { ...prev, stock_count: next, in_stock: next > 0 } : prev));
    } catch (e) {
      Alert.alert("Could not update stock count", e instanceof Error ? e.message : "Try again");
    }
  };

  const changeOrder = async (orderId: string, status: "paid" | "delivered" | "cancelled") => {
    try {
      await marketplaceApi.updateOrderStatus(getToken, orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    } catch (e) {
      Alert.alert("Could not update order", e instanceof Error ? e.message : "Try again");
    }
  };

  // Heart toggle — safe: guard against undefined, no JSON parse errors
  const toggleSave = async () => {
    if (!product || togglingSave) return;
    setTogglingSave(true);
    // Optimistic UI — flip immediately, revert if the server rejects
    const next = !saved;
    setSaved(next);
    try {
      if (next) {
        await marketplaceApi.saveProduct(getToken, product.id);
      } else {
        await marketplaceApi.unsaveProduct(getToken, product.id);
      }
    } catch (e) {
      setSaved(!next); // revert
      Alert.alert("Could not save", e instanceof Error ? e.message : "Try again");
    } finally {
      setTogglingSave(false);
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
            <SkeletonBlock width={50} height={10} />
            <SkeletonBlock width={160} height={22} style={{ marginTop: 10 }} />
          </View>
          <SkeletonBlock width={200} height={16} style={{ marginTop: 8 }} />
          <SkeletonBlock width="90%" height={12} />
          <SkeletonBlock width="75%" height={12} />
        </View>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-white px-5">
        <Text className="text-lg font-bold text-[#171717]">Product not found</Text>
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

  const inStock = product.in_stock ?? true;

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
                if (!product) return;
                try {
                  await Share.share({
                    title: product.name,
                    message: `Check out ${product.name} on Victor — KES ${product.price.toLocaleString()} from ${product.seller}.\nvictorapp://product/${product.id}`,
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
            source={{ uri: product.image }}
            style={{ width: 44, height: 44, borderRadius: 22 }}
            resizeMode="cover"
          />
          <View className="ml-3 flex-1">
            <Text className="text-base font-bold text-[#171717]">{product.seller}</Text>
            <Text className="mt-0.5 text-xs text-[#71717a]">{product.category}</Text>
          </View>
          <View
            className={`rounded-full px-3 py-1.5 ${inStock ? "bg-[#dcfce7]" : "bg-[#fee2e2]"}`}
          >
            <Text
              className={`text-xs font-bold ${inStock ? "text-[#15803d]" : "text-[#b42318]"}`}
            >
              {inStock ? "In stock" : "Out of stock"}
            </Text>
          </View>
        </View>

        <View className="mx-5 rounded-2xl bg-[#fafafa] p-4">
          <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#a1a1aa]">
            Price
          </Text>
          <Text className="mt-1 text-3xl font-bold text-[#171717]">
            KES {product.price.toLocaleString()}
          </Text>
          {product.stock_count != null ? (
            <Text className="mt-1 text-xs text-[#71717a]">{product.stock_count} available</Text>
          ) : null}
        </View>

        <View className="mt-5 px-5">
          <Text className="text-xl font-bold text-[#171717]">{product.name}</Text>
          {product.description ? (
            <Text className="mt-2 text-base leading-6 text-[#52525b]">{product.description}</Text>
          ) : null}
        </View>

        {isOwner ? (
          <>
            <View className="mx-5 mt-6 rounded-2xl border border-[#e5e5e5] bg-white p-4">
              <Text className="text-base font-bold text-[#171717]">Inventory</Text>
              <View className="mt-3 flex-row items-center justify-between">
                <Text className="text-sm text-[#52525b]">Stock count</Text>
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => void adjustStock(-1)}
                    className="h-9 w-9 items-center justify-center rounded-lg border border-[#e5e5e5]"
                  >
                    <Text className="text-lg font-bold text-[#171717]">−</Text>
                  </Pressable>
                  <Text className="w-10 text-center text-lg font-bold text-[#171717]">
                    {product.stock_count ?? 0}
                  </Text>
                  <Pressable
                    onPress={() => void adjustStock(1)}
                    className="h-9 w-9 items-center justify-center rounded-lg border border-[#e5e5e5]"
                  >
                    <Text className="text-lg font-bold text-[#171717]">+</Text>
                  </Pressable>
                </View>
              </View>
              <Pressable
                onPress={() => void toggleStock(!inStock)}
                className={`mt-4 rounded-xl px-4 py-3 ${inStock ? "bg-[#fee2e2]" : "bg-[#dcfce7]"}`}
              >
                <Text
                  className={`text-center text-sm font-bold ${inStock ? "text-[#b42318]" : "text-[#15803d]"}`}
                >
                  {inStock ? "Mark out of stock" : "Mark in stock"}
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => setShowOwnerPanel((v) => !v)}
              className="mx-5 mt-4 flex-row items-center justify-between rounded-2xl border border-[#e5e5e5] bg-white p-4"
            >
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-[#171717]">
                  <Ionicons name="bag-handle" size={16} color="#ffffff" />
                </View>
                <View>
                  <Text className="text-sm font-bold text-[#171717]">Orders</Text>
                  <Text className="text-xs text-[#71717a]">{orders.length} total</Text>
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
                {orders.length === 0 ? (
                  <View className="rounded-2xl bg-[#fafafa] p-4">
                    <Text className="text-sm text-[#71717a]">
                      No orders yet. When customers purchase this product, they'll appear here.
                    </Text>
                  </View>
                ) : (
                  orders.map((o) => (
                    <View key={o.id} className="rounded-2xl border border-[#e5e5e5] p-4">
                      <View className="flex-row items-center justify-between">
                        <Text className="text-sm font-bold text-[#171717]">
                          KES {o.amount.toLocaleString()}
                        </Text>
                        <Text
                          className={`text-xs font-semibold ${
                            o.status === "paid"
                              ? "text-[#15803d]"
                              : o.status === "delivered"
                                ? "text-[#3730a3]"
                                : o.status === "cancelled"
                                  ? "text-[#b42318]"
                                  : "text-[#92400e]"
                          }`}
                        >
                          {o.status}
                        </Text>
                      </View>
                      <Text className="mt-1 text-sm text-[#52525b]">Phone: {o.phone}</Text>
                      {o.status === "pending" && (
                        <View className="mt-3 flex-row gap-2">
                          <Pressable
                            onPress={() => void changeOrder(o.id, "paid")}
                            className="flex-1 rounded-lg bg-[#171717] px-3 py-2"
                          >
                            <Text className="text-center text-xs font-bold text-white">Mark paid</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => void changeOrder(o.id, "cancelled")}
                            className="flex-1 rounded-lg border border-[#e5e5e5] px-3 py-2"
                          >
                            <Text className="text-center text-xs font-semibold text-[#b42318]">Cancel</Text>
                          </Pressable>
                        </View>
                      )}
                      {o.status === "paid" && (
                        <Pressable
                          onPress={() => void changeOrder(o.id, "delivered")}
                          className="mt-3 rounded-lg bg-[#171717] px-3 py-2"
                        >
                          <Text className="text-center text-xs font-bold text-white">Mark delivered</Text>
                        </Pressable>
                      )}
                    </View>
                  ))
                )}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>

      {!isOwner && (
        <View className="absolute inset-x-0 bottom-0 border-t border-[#e5e5e5] bg-white px-5 py-3">
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => void toggleSave()}
              disabled={togglingSave}
              className="h-12 w-12 items-center justify-center rounded-full border border-[#e5e5e5]"
              style={{ opacity: togglingSave ? 0.6 : 1 }}
            >
              <Ionicons
                name={saved ? "heart" : "heart-outline"}
                size={20}
                color="#171717"
              />
            </Pressable>
            <Pressable
              disabled={!inStock}
              onPress={() =>
                router.push({
                  pathname: "/checkout",
                  params: {
                    kind: "order",
                    itemId: product.id,
                    title: product.name,
                    amount: String(product.price),
                  },
                })
              }
              className={`flex-1 flex-row items-center justify-center gap-2 rounded-full px-5 py-3.5 ${
                inStock ? "bg-[#171717]" : "bg-[#d4d4d8]"
              }`}
            >
              <Text className="text-sm font-bold text-white">
                {inStock ? "Buy with M-Pesa" : "Out of stock"}
              </Text>
              {inStock ? <Ionicons name="arrow-forward" size={14} color="#ffffff" /> : null}
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}




