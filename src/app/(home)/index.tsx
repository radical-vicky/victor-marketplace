import { useAuth, useUser } from "@clerk/expo";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image as RNImage,
  NativeScrollEvent,
  NativeSyntheticEvent,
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
import { PostSkeleton, TileSkeleton } from "../../components/skeleton";

const PLACEHOLDER_AVATAR = require("../../assets/images/profile-placeholder.jpeg");
const { width: winW } = Dimensions.get("window");
const GRID_GAP = 10;
const GRID_TILE = (winW - 40 - GRID_GAP) / 2;
const AUTO_PLAY_MS = 3500;

export default function HomeScreen() {
  const { user } = useUser();
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();

  const [providers, setProviders] = useState<Provider[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([
        marketplaceApi.providers(getToken).catch(() => []),
        marketplaceApi.products(getToken).catch(() => []),
      ]);
      setProviders(p);
      setProducts(i);
    } catch {
      setProviders([]);
      setProducts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    try {
      const prof = await marketplaceApi.getProfile(getToken);
      if (prof?.avatar_url) setAvatarUrl(prof.avatar_url);
    } catch {}
    try {
      const n = await marketplaceApi.notifications(getToken);
      setUnread(n.unreadCount ?? 0);
    } catch {}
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

  const feed = useMemo(() => {
    const list = providers.filter((p) =>
      q
        ? p.name.toLowerCase().includes(q) ||
          (p.category || "").toLowerCase().includes(q) ||
          (p.location || "").toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
        : true,
    );
    return list.slice(0, 6);
  }, [providers, q]);

  const grid = useMemo(() => {
    const list = products.filter((p) =>
      q
        ? p.name.toLowerCase().includes(q) ||
          (p.category || "").toLowerCase().includes(q) ||
          (p.seller || "").toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
        : true,
    );
    return list.slice(0, 12);
  }, [products, q]);

  const isSearching = q.length > 0;

  const avatarSource = avatarUrl
    ? { uri: avatarUrl }
    : user?.imageUrl
      ? { uri: user.imageUrl }
      : PLACEHOLDER_AVATAR;

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 100 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor="#171717"
          />
        }
      >
        {/* Instagram-style header */}
        <View className="flex-row items-center justify-between px-4 pt-2 pb-2 border-b border-[#efefef]">
          <Text className="text-2xl font-black tracking-tight text-[#171717]">Victor-Mart</Text>
          <View className="flex-row items-center gap-3">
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
            <Pressable
              onPress={() => router.push("/notifications")}
              className="relative items-center justify-center rounded-full w-9 h-9 bg-[#f4f4f5]"
            >
              <Ionicons name="notifications-outline" size={20} color="#171717" />
              {unread > 0 ? (
                <View className="absolute -right-0.5 -top-0.5 min-w-[16px] items-center justify-center rounded-full bg-[#ff3040] px-1">
                  <Text className="text-[9px] font-bold text-white">
                    {unread > 99 ? "99+" : unread}
                  </Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => router.push("/(home)/profile")}
              className="overflow-hidden border rounded-full border-[#efefef]"
            >
              <RNImage
                source={avatarSource}
                style={{ width: 34, height: 34, borderRadius: 17 }}
                resizeMode="cover"
              />
            </Pressable>
          </View>
        </View>

        {/* Search bar */}
        {searchOpen && (
          <View className="px-4 pt-3 pb-1">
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

        {/* Stories-style category rail */}
        {!isSearching && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, gap: 14 }}
          >
            <Pressable onPress={() => router.push("/(home)/explore")} className="items-center">
              <View
                style={{ width: 68, height: 68, borderRadius: 34, padding: 2 }}
                className="items-center justify-center bg-[#171717]"
              >
                <View
                  style={{ width: 60, height: 60, borderRadius: 30 }}
                  className="items-center justify-center bg-[#171717]"
                >
                  <Ionicons name="apps-outline" size={24} color="#ffffff" />
                </View>
              </View>
              <Text className="mt-1.5 w-16 text-center text-[11px] font-semibold text-[#52525b]">
                All
              </Text>
            </Pressable>

            {categories.map((cat) => {
              const img = categoryImages[cat];
              return (
                <Pressable
                  key={cat}
                  onPress={() =>
                    router.push({ pathname: "/(home)/explore", params: { category: cat } })
                  }
                  className="items-center"
                >
                  <View
                    style={{ width: 68, height: 68, borderRadius: 34, padding: 2 }}
                    className="items-center justify-center bg-[#efefef]"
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
                    className="mt-1.5 w-16 text-center text-[11px] font-semibold text-[#52525b]"
                    numberOfLines={1}
                  >
                    {cat.split(" ")[0]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Welcome banner */}
        {!isSearching && (
          <View className="mx-4 mt-4 rounded-2xl bg-[#171717] px-5 py-5">
            <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#a1a1aa]">
              victor-mart
            </Text>
            <Text className="mt-1 text-2xl font-bold leading-8 text-white">
              Hi {user?.firstName || "there"} 👋
            </Text>
            <Text className="mt-1.5 text-sm text-[#d4d4d8]">
              Book a service or shop something special near you.
            </Text>
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="flex-row items-center self-start gap-2 px-4 py-2 mt-4 bg-white rounded-full"
            >
              <Text className="text-sm font-bold text-[#171717]">Start exploring</Text>
              <Ionicons name="arrow-forward" size={14} color="#171717" />
            </Pressable>
          </View>
        )}

        {/* Trending services header */}
        <View className="flex-row items-center justify-between px-4 mt-6 mb-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-bold text-[#171717]">
              {isSearching ? "Service results" : "Trending services"}
            </Text>
            {!loading ? (
              <View className="rounded-full bg-[#f4f4f5] px-2 py-0.5">
                <Text className="text-[10px] font-bold text-[#52525b]">{feed.length}</Text>
              </View>
            ) : null}
          </View>
          {!isSearching && !loading && feed.length > 0 ? (
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="px-3 py-1 border rounded-full border-[#efefef]"
            >
              <Text className="text-xs font-semibold text-[#0095f6]">See all</Text>
            </Pressable>
          ) : null}
        </View>

        {loading ? (
          <>
            <PostSkeleton />
            <PostSkeleton />
          </>
        ) : feed.length === 0 ? (
          <View className="p-6 mx-4 mt-3 border rounded-2xl border-[#efefef]">
            <Text className="text-sm text-[#71717a]">
              {isSearching
                ? "No matching services."
                : "No services yet. Add one from Profile to get started."}
            </Text>
          </View>
        ) : (
          feed.map((p) => <ServicePost key={p.id} provider={p} />)
        )}

        {/* Products header */}
        <View className="flex-row items-center justify-between px-4 mt-3 mb-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-bold text-[#171717]">
              {isSearching ? "Product results" : "Shop products"}
            </Text>
            {!loading ? (
              <View className="rounded-full bg-[#f4f4f5] px-2 py-0.5">
                <Text className="text-[10px] font-bold text-[#52525b]">{grid.length}</Text>
              </View>
            ) : null}
          </View>
          {!isSearching && !loading && grid.length > 0 ? (
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="px-3 py-1 border rounded-full border-[#efefef]"
            >
              <Text className="text-xs font-semibold text-[#0095f6]">See all</Text>
            </Pressable>
          ) : null}
        </View>

        {loading ? (
          <View className="flex-row flex-wrap justify-between px-5">
            {[0, 1, 2, 3].map((i) => (
              <TileSkeleton key={i} size={GRID_TILE} />
            ))}
          </View>
        ) : grid.length === 0 ? (
          <View className="p-6 mx-4 mt-3 border rounded-2xl border-[#efefef]">
            <Text className="text-sm text-[#71717a]">
              {isSearching ? "No matching products." : "No products yet."}
            </Text>
          </View>
        ) : (
          <View className="flex-row flex-wrap justify-between px-5 mt-3">
            {grid.map((prod) => (
              <Pressable
                key={prod.id}
                onPress={() => router.push({ pathname: "/product/[id]", params: { id: prod.id } })}
                style={{ width: GRID_TILE, marginBottom: GRID_GAP }}
              >
                <View
                  className="overflow-hidden rounded-xl bg-[#e5e5e5]"
                  style={{ width: GRID_TILE, height: GRID_TILE }}
                >
                  <ExpoImage
                    source={{ uri: prod.image }}
                    style={{ width: GRID_TILE, height: GRID_TILE }}
                    contentFit="cover"
                    transition={200}
                  />
                  {prod.in_stock === false ? (
                    <View className="absolute px-2 py-0.5 rounded-full left-2 top-2 bg-[#b42318]">
                      <Text className="text-[10px] font-bold text-white">Out of stock</Text>
                    </View>
                  ) : null}
                </View>
                <Text className="mt-2 text-sm font-bold text-[#171717]" numberOfLines={1}>
                  {prod.name}
                </Text>
                <Text className="text-xs text-[#71717a]" numberOfLines={1}>
                  {prod.seller}
                </Text>
                <Text className="mt-0.5 text-sm font-bold text-[#171717]">
                  KES {prod.price.toLocaleString()}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Sell CTA */}
        {!isSearching && (
          <View className="flex-row items-center p-4 mx-4 mt-6 bg-white border rounded-2xl border-[#efefef]">
            <View className="items-center justify-center mr-3 rounded-full h-11 w-11 bg-[#171717]">
              <Ionicons name="add" size={22} color="#ffffff" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-[#171717]">Have something to sell?</Text>
              <Text className="mt-0.5 text-xs text-[#71717a]">
                List a service or product from your profile — it shows up here.
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/(home)/profile")}
              className="px-4 py-2 rounded-full bg-[#171717]"
            >
              <Text className="text-xs font-bold text-white">List now</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button — safe above nav */}
      <Pressable
        onPress={() => router.push("/(home)/profile")}
        className="absolute items-center justify-center rounded-full right-5 h-14 w-14 bg-[#171717]"
        style={{
          bottom: Math.max(insets.bottom, 16) + 64,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
          borderWidth: 3,
          borderColor: "#ffffff",
        }}
      >
        <Ionicons name="add" size={30} color="#ffffff" />
      </Pressable>
    </SafeAreaView>
  );
}

function ServicePost({ provider }: { provider: Provider }) {
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const images =
    provider.images && provider.images.length > 0 ? provider.images : [provider.image];
  const frameH = Math.min(winW * 0.9, 460);
  const hasMultiple = images.length > 1;

  useEffect(() => {
    if (!hasMultiple || paused) return;
    const t = setInterval(() => {
      setPage((prev) => {
        const next = (prev + 1) % images.length;
        scrollRef.current?.scrollTo({ x: next * winW, animated: true });
        return next;
      });
    }, AUTO_PLAY_MS);
    return () => clearInterval(t);
  }, [images.length, hasMultiple, paused]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const w = e.nativeEvent.layoutMeasurement.width || winW;
    const p = Math.round(e.nativeEvent.contentOffset.x / w);
    if (p !== page) setPage(p);
    setTimeout(() => setPaused(false), 1500);
  };

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/provider/[id]", params: { id: provider.id } })}
      className="mb-6"
    >
      {/* Post header */}
      <View className="flex-row items-center px-4 py-3">
        <View className="p-0.5 border rounded-full border-[#efefef]">
          <RNImage
            source={{ uri: provider.image }}
            style={{ width: 38, height: 38, borderRadius: 19 }}
            resizeMode="cover"
          />
        </View>
        <View className="flex-1 ml-3">
          <Text className="text-sm font-bold text-[#171717]">{provider.name}</Text>
          <Text className="text-[11px] text-[#8e8e93]">
            {provider.category}
            {provider.location ? ` · ${provider.location}` : ""}
          </Text>
        </View>
        <View className="rounded-full bg-[#f4f4f5] px-2 py-1">
          <Text className="text-[10px] font-bold text-[#52525b]">Service</Text>
        </View>
      </View>

      {/* Media */}
      <View className="w-full bg-[#0a0a0a]" style={{ height: frameH }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={{ height: frameH }}
          onScrollBeginDrag={() => setPaused(true)}
          onMomentumScrollEnd={onScroll}
        >
          {images.map((uri, idx) => (
            <View
              key={`${uri}-${idx}`}
              className="items-center justify-center bg-[#0a0a0a]"
              style={{ width: winW, height: frameH }}
            >
              <ExpoImage
                source={{ uri }}
                style={{ width: winW, height: frameH }}
                contentFit="cover"
                transition={200}
              />
            </View>
          ))}
        </ScrollView>

        {hasMultiple ? (
          <View className="absolute px-2 py-1 rounded-full right-3 top-3 bg-black/60">
            <Text className="text-[10px] font-bold text-white">
              {page + 1}/{images.length}
            </Text>
          </View>
        ) : null}

        {hasMultiple ? (
          <View className="absolute flex-row self-center px-2 py-1 rounded-full bottom-3 bg-black/50">
            {images.map((_, idx) => (
              <View
                key={idx}
                className={`mx-0.5 h-1.5 rounded-full ${
                  idx === page ? "w-4 bg-white" : "w-1.5 bg-white/50"
                }`}
              />
            ))}
          </View>
        ) : null}

        {paused && hasMultiple ? (
          <View className="absolute px-2 py-1 rounded-full left-3 top-3 bg-black/60">
            <Text className="text-[10px] font-bold text-white">Paused</Text>
          </View>
        ) : null}
      </View>

      {/* Post body */}
      <View className="px-4 pt-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-[#171717]">{provider.name}</Text>
          {provider.rating != null ? (
            <View className="flex-row items-center gap-1 rounded-full bg-[#fef3c7] px-2 py-0.5">
              <Ionicons name="star" size={11} color="#92400e" />
              <Text className="text-[11px] font-bold text-[#92400e]">{provider.rating}</Text>
            </View>
          ) : null}
        </View>
        {provider.description ? (
          <Text className="mt-1 text-sm leading-5 text-[#52525b]" numberOfLines={2}>
            {provider.description}
          </Text>
        ) : null}
        {provider.available_days ? (
          <View className="mt-2 flex-row items-center gap-1.5 self-start rounded-full bg-[#fafafa] px-2.5 py-1">
            <Ionicons name="time-outline" size={11} color="#71717a" />
            <Text className="text-[10.5px] font-semibold uppercase tracking-wide text-[#71717a]">
              {provider.available_days.split(",").join(" · ")} · {provider.available_start ?? "09:00"}–
              {provider.available_end ?? "18:00"}
            </Text>
          </View>
        ) : null}
        <Pressable
          onPress={() => router.push({ pathname: "/provider/[id]", params: { id: provider.id } })}
          className="mt-3 flex-row items-center gap-1.5 self-start rounded-full bg-[#171717] px-4 py-2"
        >
          <Text className="text-xs font-bold text-white">View & book</Text>
          <Ionicons name="arrow-forward" size={12} color="#ffffff" />
        </Pressable>
      </View>
    </Pressable>
  );
}