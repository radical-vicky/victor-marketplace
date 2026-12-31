import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Dimensions,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { marketplaceApi } from "../../lib/api";
import {
  categories,
  categoryImages,
  type Product,
  type Provider,
} from "../../lib/marketplace";
import { TileSkeleton } from "../../components/skeleton";

const { width: winW } = Dimensions.get("window");
const GRID_GAP = 2;

// Desktop caps at 640 wide, 3 columns; mobile 3 columns
const COL_W = Math.min(winW, 640);
const GRID_COLS = 3;
const GRID_TILE = (COL_W - 40 - GRID_GAP * (GRID_COLS - 1)) / GRID_COLS;

export default function ExploreScreen() {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const { category: initialCategory } = useLocalSearchParams<{ category?: string }>();
  const [category, setCategory] = useState(initialCategory || "All");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [providerList, setProviderList] = useState<Provider[]>([]);
  const [productList, setProductList] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([
        marketplaceApi.providers(getToken).catch(() => []),
        marketplaceApi.products(getToken).catch(() => []),
      ]);
      setProviderList(p);
      setProductList(i);
    } catch {
      setProviderList([]);
      setProductList([]);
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

  const q = query.trim().toLowerCase();

  const visibleProviders = useMemo(() => {
    return providerList.filter((item) => {
      const catOk = category === "All" || item.category === category;
      const qOk =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q) ||
        (item.location || "").toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, providerList, q]);

  const visibleProducts = useMemo(() => {
    return productList.filter((item) => {
      const catOk = category === "All" || item.category === category;
      const qOk =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q) ||
        (item.seller || "").toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, productList, q]);

  const isWebDesktop = Platform.OS === "web";
  const hasActiveFilter = category !== "All" || q.length > 0;

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <View className="flex-1" style={isWebDesktop ? { alignItems: "center" } : undefined}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
          style={isWebDesktop ? { width: COL_W, maxWidth: COL_W } : { flex: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              tintColor="#171717"
            />
          }
        >
          <View style={{ width: COL_W }}>
            {/* Instagram-style header */}
            <View className="flex-row items-center justify-between px-4 pt-3 pb-2">
              <Text className="text-2xl font-bold text-[#171717]">Explore</Text>
              <Pressable
                onPress={() => setSearchOpen((v) => !v)}
                className="items-center justify-center rounded-full w-9 h-9 bg-[#f4f4f5]"
              >
                <Ionicons
                  name={searchOpen ? "close-outline" : "search-outline"}
                  size={20}
                  color="#171717"
                />
              </Pressable>
            </View>

            {/* Search bar */}
            {searchOpen && (
              <View className="px-4 mt-1">
                <View className="flex-row items-center px-3 rounded-xl bg-[#f4f4f5]">
                  <Ionicons name="search-outline" size={18} color="#8e8e93" />
                  <TextInput
                    autoFocus
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search services, products, sellers…"
                    placeholderTextColor="#8e8e93"
                    returnKeyType="search"
                    className="flex-1 ml-2 text-sm h-11 text-[#171717]"
                  />
                  {query.length > 0 ? (
                    <Pressable onPress={() => setQuery("")} hitSlop={8}>
                      <Ionicons name="close-circle" size={18} color="#a1a1aa" />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            )}

            {/* Category rail — Instagram stories style */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, gap: 14 }}
            >
              <Pressable onPress={() => setCategory("All")} className="items-center">
                <View
                  style={{ width: 68, height: 68, borderRadius: 34, padding: 2 }}
                  className={`items-center justify-center ${
                    category === "All" ? "bg-[#171717]" : "bg-[#efefef]"
                  }`}
                >
                  <View
                    style={{ width: 60, height: 60, borderRadius: 30 }}
                    className="items-center justify-center bg-white"
                  >
                    <Ionicons
                      name="apps-outline"
                      size={24}
                      color={category === "All" ? "#171717" : "#52525b"}
                    />
                  </View>
                </View>
                <Text
                  className={`mt-1.5 w-16 text-center text-[11px] ${
                    category === "All" ? "font-bold text-[#171717]" : "font-medium text-[#52525b]"
                  }`}
                >
                  All
                </Text>
              </Pressable>

              {categories.map((cat) => {
                const img = categoryImages[cat];
                const active = category === cat;
                return (
                  <Pressable key={cat} onPress={() => setCategory(cat)} className="items-center">
                    <View
                      style={{ width: 68, height: 68, borderRadius: 34, padding: 2 }}
                      className={`items-center justify-center ${
                        active ? "bg-[#171717]" : "bg-[#efefef]"
                      }`}
                    >
                      <View
                        style={{ width: 60, height: 60, borderRadius: 30, overflow: "hidden" }}
                        className="items-center justify-center bg-[#e5e5e5]"
                      >
                        {img ? (
                          <ExpoImage
                            source={{ uri: img }}
                            style={{ width: 60, height: 60 }}
                            contentFit="cover"
                          />
                        ) : (
                          <Text className="px-1 text-center text-[9px] font-bold text-[#171717]">
                            {cat.slice(0, 2).toUpperCase()}
                          </Text>
                        )}
                      </View>
                    </View>
                    <Text
                      className={`mt-1.5 w-16 text-center text-[11px] ${
                        active ? "font-bold text-[#171717]" : "font-medium text-[#52525b]"
                      }`}
                      numberOfLines={1}
                    >
                      {cat.split(" ")[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Active filter chip */}
            {hasActiveFilter && (
              <View className="flex-row items-center justify-between px-4 pt-2">
                <View className="flex-row items-center gap-1.5 rounded-full bg-[#171717] px-3 py-1">
                  <Ionicons name="funnel" size={11} color="#ffffff" />
                  <Text className="text-[10px] font-bold text-white">
                    {category !== "All" ? category : ""}
                    {category !== "All" && q.length > 0 ? " · " : ""}
                    {q.length > 0 ? `"${query}"` : ""}
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    setCategory("All");
                    setQuery("");
                  }}
                  hitSlop={6}
                >
                  <Text className="text-[11px] font-semibold text-[#0095f6]">Clear</Text>
                </Pressable>
              </View>
            )}

            {/* Providers — horizontal cards */}
            {visibleProviders.length > 0 && (
              <>
                <View className="flex-row items-center justify-between px-4 mt-4 mb-2">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-base font-bold text-[#171717]">Service providers</Text>
                    <View className="rounded-full bg-[#f4f4f5] px-2 py-0.5">
                      <Text className="text-[10px] font-bold text-[#52525b]">
                        {visibleProviders.length}
                      </Text>
                    </View>
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8, gap: 12 }}
                >
                  {visibleProviders.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() =>
                        router.push({ pathname: "/provider/[id]", params: { id: p.id } })
                      }
                      style={{ width: 220 }}
                      className="overflow-hidden border bg-white rounded-2xl border-[#efefef]"
                    >
                      <View className="relative w-full bg-[#e5e5e5]" style={{ height: 140, width: 220 }}>
                        <ExpoImage
                          source={{ uri: p.image }}
                          style={{ width: 220, height: 140 }}
                          contentFit="cover"
                        />
                        <View className="absolute px-2 py-0.5 rounded-full right-2 top-2 bg-black/60">
                          <Text className="text-[10px] font-bold text-white">
                            ★ {p.rating ?? "New"}
                          </Text>
                        </View>
                      </View>
                      <View className="p-3">
                        <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                          {p.name}
                        </Text>
                        <Text className="mt-0.5 text-[11px] text-[#71717a]" numberOfLines={1}>
                          {p.category}
                          {p.location ? ` · ${p.location}` : ""}
                        </Text>
                        <Pressable
                          onPress={() =>
                            router.push({ pathname: "/provider/[id]", params: { id: p.id } })
                          }
                          className="flex-row items-center self-start px-3 py-1.5 mt-2 rounded-full bg-[#171717] gap-1"
                        >
                          <Text className="text-[10px] font-bold text-white">Book</Text>
                          <Ionicons name="arrow-forward" size={10} color="#ffffff" />
                        </Pressable>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}

            {/* Products — Instagram 3-col grid */}
            {loading ? (
              <View className="flex-row flex-wrap px-4 pt-4" style={{ gap: GRID_GAP }}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <TileSkeleton key={i} size={GRID_TILE} />
                ))}
              </View>
            ) : visibleProducts.length > 0 ? (
              <>
                <View className="flex-row items-center justify-between px-4 mt-5 mb-2">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-base font-bold text-[#171717]">Shop products</Text>
                    <View className="rounded-full bg-[#f4f4f5] px-2 py-0.5">
                      <Text className="text-[10px] font-bold text-[#52525b]">
                        {visibleProducts.length}
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="flex-row flex-wrap px-4" style={{ gap: GRID_GAP }}>
                  {visibleProducts.map((prod) => (
                    <Pressable
                      key={prod.id}
                      onPress={() =>
                        router.push({ pathname: "/product/[id]", params: { id: prod.id } })
                      }
                      style={{ width: GRID_TILE, height: GRID_TILE }}
                      className="overflow-hidden rounded-md bg-[#e5e5e5]"
                    >
                      <ExpoImage
                        source={{ uri: prod.image }}
                        style={{ width: GRID_TILE, height: GRID_TILE }}
                        contentFit="cover"
                        transition={200}
                      />
                      {prod.in_stock === false ? (
                        <View className="absolute left-1 top-1 rounded-full bg-[#b42318] px-1.5 py-0.5">
                          <Text className="text-[8px] font-bold text-white">Out</Text>
                        </View>
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            {/* Empty state */}
            {!loading && visibleProviders.length === 0 && visibleProducts.length === 0 && (
              <View className="items-center px-5 mt-16">
                <View className="items-center justify-center bg-[#f4f4f5] rounded-full h-16 w-16">
                  <Ionicons name="search-outline" size={28} color="#71717a" />
                </View>
                <Text className="mt-4 text-lg font-bold text-[#171717]">No results</Text>
                <Text className="mt-2 text-center text-sm text-[#71717a]">
                  {q.length > 0
                    ? `Nothing matched "${query}". Try a different search.`
                    : category !== "All"
                      ? `No services or products in ${category} yet.`
                      : "Nothing here yet."}
                </Text>
                {hasActiveFilter && (
                  <Pressable
                    onPress={() => {
                      setCategory("All");
                      setQuery("");
                    }}
                    className="px-5 py-2.5 mt-4 rounded-full bg-[#171717]"
                  >
                    <Text className="text-xs font-bold text-white">Clear filters</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}