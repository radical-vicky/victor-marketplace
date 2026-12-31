import { useAuth } from "@clerk/expo";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useCallback, useState } from "react";
import {
  Alert,
  Dimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { marketplaceApi } from "../lib/api";
import { TileSkeleton } from "../components/skeleton";

const { width: winW } = Dimensions.get("window");
const GRID_GAP = 10;
const GRID_TILE = (winW - 40 - GRID_GAP) / 2;

type Tab = "services" | "products";

export default function SavedScreen() {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();

  const [items, setItems] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(params.tab === "products" ? "products" : "services");

  const load = useCallback(async () => {
    try {
      const [list, svc] = await Promise.all([
        marketplaceApi.savedProducts(getToken).catch(() => []),
        marketplaceApi.savedProviders(getToken).catch(() => []),
      ]);
      setItems(list);
      setServices(svc);
    } catch {
      setItems([]);
      setServices([]);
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

  const unsaveProduct = async (prodId: string) => {
    if (removingId) return;
    setRemovingId(String(prodId));
    const prev = items;
    setItems((curr) => curr.filter((p) => String(p.id) !== String(prodId)));
    try {
      await marketplaceApi.unsaveProduct(getToken, prodId);
    } catch (e) {
      setItems(prev);
      Alert.alert("Could not remove", e instanceof Error ? e.message : "Try again");
    } finally {
      setRemovingId(null);
    }
  };

  const unsaveService = async (svcId: string) => {
    if (removingId) return;
    setRemovingId(String(svcId));
    const prev = services;
    setServices((curr) => curr.filter((p) => String(p.id) !== String(svcId)));
    try {
      await marketplaceApi.unsaveProvider(getToken, svcId);
    } catch (e) {
      setServices(prev);
      Alert.alert("Could not remove", e instanceof Error ? e.message : "Try again");
    } finally {
      setRemovingId(null);
    }
  };

  const totalCount = items.length + services.length;
  const activeList = tab === "services" ? services : items;
  const isServicesTab = tab === "services";

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* Instagram-style header */}
      <View className="flex-row items-center px-4 py-3 border-b border-[#efefef]">
        <Pressable
          onPress={() => router.back()}
          className="items-center justify-center rounded-full w-9 h-9"
        >
          <Ionicons name="arrow-back" size={22} color="#171717" />
        </Pressable>
        <Text className="ml-2 text-xl font-bold text-[#171717]">Saved</Text>
        <View className="flex-1" />
        {!loading ? (
          <View className="rounded-full bg-[#f4f4f5] px-3 py-1.5">
            <Text className="text-[11px] font-semibold text-[#52525b]">
              {totalCount} {totalCount === 1 ? "item" : "items"}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Segmented tabs */}
      <View className="flex-row gap-2 px-4 pt-3 pb-2 bg-white">
        <Pressable
          onPress={() => setTab("services")}
          className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2 ${
            tab === "services" ? "bg-[#171717]" : "bg-[#f4f4f5]"
          }`}
        >
          <Ionicons
            name="briefcase-outline"
            size={15}
            color={tab === "services" ? "#ffffff" : "#52525b"}
          />
          <Text
            className={`text-[11px] font-bold ${
              tab === "services" ? "text-white" : "text-[#52525b]"
            }`}
          >
            Services{services.length > 0 ? ` ${services.length}` : ""}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("products")}
          className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2 ${
            tab === "products" ? "bg-[#171717]" : "bg-[#f4f4f5]"
          }`}
        >
          <Ionicons
            name="bag-handle-outline"
            size={15}
            color={tab === "products" ? "#ffffff" : "#52525b"}
          />
          <Text
            className={`text-[11px] font-bold ${
              tab === "products" ? "text-white" : "text-[#52525b]"
            }`}
          >
            Products{items.length > 0 ? ` ${items.length}` : ""}
          </Text>
        </Pressable>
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
          <View className="flex-row flex-wrap justify-between px-5 mt-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <TileSkeleton key={i} size={GRID_TILE} />
            ))}
          </View>
        ) : activeList.length === 0 ? (
          <View className="items-center px-8 py-16">
            <View className="items-center justify-center rounded-full h-16 w-16 bg-[#f4f4f5]">
              <Ionicons
                name={isServicesTab ? "briefcase-outline" : "bag-handle-outline"}
                size={26}
                color="#71717a"
              />
            </View>
            <Text className="mt-4 text-lg font-bold text-[#171717]">
              {isServicesTab ? "No saved services yet" : "No saved products yet"}
            </Text>
            <Text className="mt-2 text-center text-sm text-[#8e8e93]">
              {isServicesTab
                ? "Tap the heart on any service to save it here."
                : "Tap the heart on any product to save it here."}
            </Text>
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="mt-5 rounded-full bg-[#171717] px-5 py-2.5"
            >
              <Text className="text-xs font-bold text-white">
                {isServicesTab ? "Find a service" : "Browse products"}
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="flex-row flex-wrap justify-between px-5 mt-4">
            {isServicesTab
              ? services.map((svc) => (
                  <Pressable
                    key={svc.id}
                    onPress={() =>
                      router.push({ pathname: "/provider/[id]", params: { id: svc.id } })
                    }
                    style={{ width: GRID_TILE, marginBottom: GRID_GAP }}
                  >
                    <View
                      className="overflow-hidden rounded-2xl bg-[#e5e5e5]"
                      style={{ width: GRID_TILE, height: GRID_TILE }}
                    >
                      <ExpoImage
                        source={{ uri: svc.image }}
                        style={{ width: GRID_TILE, height: GRID_TILE }}
                        contentFit="cover"
                        transition={200}
                      />
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          void unsaveService(svc.id);
                        }}
                        hitSlop={10}
                        disabled={removingId === String(svc.id)}
                        className="absolute items-center justify-center w-8 h-8 rounded-full top-2 right-2 bg-black/55"
                        style={{ opacity: removingId === String(svc.id) ? 0.5 : 1 }}
                      >
                        <Ionicons name="heart" size={16} color="#ffffff" />
                      </Pressable>
                      <View className="absolute px-2 py-1 rounded-full bottom-2 left-2 bg-black/60">
                        <Text className="text-[10px] font-bold text-white">KES 1,500</Text>
                      </View>
                    </View>
                    <Text className="mt-2 text-sm font-bold text-[#171717]" numberOfLines={1}>
                      {svc.name}
                    </Text>
                    <Text className="text-xs text-[#8e8e93]" numberOfLines={1}>
                      {svc.category}
                      {svc.location ? ` · ${svc.location}` : ""}
                    </Text>
                  </Pressable>
                ))
              : items.map((prod) => (
                  <Pressable
                    key={prod.id}
                    onPress={() =>
                      router.push({ pathname: "/product/[id]", params: { id: prod.id } })
                    }
                    style={{ width: GRID_TILE, marginBottom: GRID_GAP }}
                  >
                    <View
                      className="overflow-hidden rounded-2xl bg-[#e5e5e5]"
                      style={{ width: GRID_TILE, height: GRID_TILE }}
                    >
                      <ExpoImage
                        source={{ uri: prod.image }}
                        style={{ width: GRID_TILE, height: GRID_TILE }}
                        contentFit="cover"
                        transition={200}
                      />
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          void unsaveProduct(prod.id);
                        }}
                        hitSlop={10}
                        disabled={removingId === String(prod.id)}
                        className="absolute items-center justify-center w-8 h-8 rounded-full top-2 right-2 bg-black/55"
                        style={{ opacity: removingId === String(prod.id) ? 0.5 : 1 }}
                      >
                        <Ionicons name="heart" size={16} color="#ffffff" />
                      </Pressable>
                      <View className="absolute px-2 py-1 rounded-full bottom-2 left-2 bg-black/60">
                        <Text className="text-[10px] font-bold text-white">
                          KES {prod.price.toLocaleString()}
                        </Text>
                      </View>
                    </View>
                    <Text className="mt-2 text-sm font-bold text-[#171717]" numberOfLines={1}>
                      {prod.name}
                    </Text>
                    <Text className="text-xs text-[#8e8e93]" numberOfLines={1}>
                      {prod.seller}
                    </Text>
                  </Pressable>
                ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}