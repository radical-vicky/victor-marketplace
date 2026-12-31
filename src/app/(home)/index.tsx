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
import { SafeAreaView } from "react-native-safe-area-context";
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
    <SafeAreaView className="flex-1 bg-[#fafafa]" edges={["top"]}>
      <ScrollView
        contentContainerClassName="pb-24"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void handleRefresh()} />
        }
      >
        <View className="flex-row items-center justify-between px-5 pt-3">
          <View>
            <Text className="text-2xl font-black tracking-tight text-[#171717]">victor</Text>
            <Text className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#a1a1aa]">
              Marketplace
            </Text>
          </View>
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={() => setSearchOpen((v) => !v)}
              className="h-9 w-9 items-center justify-center rounded-full border border-[#e5e5e5] bg-white"
            >
              <Ionicons
                name={searchOpen ? "close-outline" : "search-outline"}
                size={18}
                color="#171717"
              />
            </Pressable>
            <Pressable
              onPress={() => router.push("/notifications")}
              className="relative h-9 w-9 items-center justify-center rounded-full border border-[#e5e5e5] bg-white"
            >
              <Ionicons name="notifications-outline" size={18} color="#171717" />
              {unread > 0 ? (
                <View className="absolute -right-1 -top-1 min-w-[16px] items-center justify-center rounded-full bg-[#b42318] px-1">
                  <Text className="text-[9px] font-bold text-white">
                    {unread > 99 ? "99+" : unread}
                  </Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => router.push("/(home)/profile")}
              className="rounded-full border border-[#e5e5e5]"
            >
              <RNImage
                source={avatarSource}
                style={{ width: 36, height: 36, borderRadius: 18 }}
                resizeMode="cover"
              />
            </Pressable>
          </View>
        </View>

        {searchOpen && (
          <View className="mt-3 px-5">
            <View className="flex-row items-center rounded-xl border border-[#e5e5e5] bg-white px-3">
              <Ionicons name="search-outline" size={18} color="#71717a" />
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder="Search services, products, sellers…"
                placeholderTextColor="#a1a1aa"
                returnKeyType="search"
                className="ml-2 h-11 flex-1 text-sm text-[#171717]"
              />
              {query.length > 0 ? (
                <Pressable onPress={() => setQuery("")} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color="#a1a1aa" />
                </Pressable>
              ) : null}
            </View>
          </View>
        )}

        {!isSearching && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="px-5 pt-5 pb-2 gap-4"
          >
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="items-center"
            >
              <View
                style={{ width: 64, height: 64, borderRadius: 32 }}
                className="items-center justify-center bg-[#171717]"
              >
                <Ionicons name="apps-outline" size={26} color="#ffffff" />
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
                    style={{ width: 64, height: 64, borderRadius: 32, padding: 2 }}
                    className="items-center justify-center border border-[#e5e5e5] bg-white"
                  >
                    <View
                      style={{ width: 56, height: 56, borderRadius: 28, overflow: "hidden" }}
                      className="bg-[#e5e5e5]"
                    >
                      {img ? (
                        <ExpoImage
                          source={{ uri: img }}
                          style={{ width: 56, height: 56 }}
                          contentFit="cover"
                        />
                      ) : (
                        <View className="h-full w-full items-center justify-center">
                          <Text className="px-1 text-center text-[9px] font-bold text-[#171717]">
                            {cat}
                          </Text>
                        </View>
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

        {!isSearching && (
          <View className="mx-5 mt-5 rounded-3xl bg-[#171717] px-5 py-6">
            <Text className="text-[11px] font-semibold uppercase tracking-widest text-[#a1a1aa]">
              Victor marketplace
            </Text>
            <Text className="mt-1.5 text-2xl font-bold leading-8 text-white">
              Hi {user?.firstName || "there"} 👋
            </Text>
            <Text className="mt-2 text-sm text-[#d4d4d8]">
              Book a service or shop something special near you.
            </Text>
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="mt-4 flex-row items-center gap-2 self-start rounded-full bg-white px-4 py-2"
            >
              <Text className="text-sm font-bold text-[#171717]">Start exploring</Text>
              <Ionicons name="arrow-forward" size={14} color="#171717" />
            </Pressable>
          </View>
        )}

        <View className="mt-8 flex-row items-center justify-between px-5">
          <View className="flex-row items-center gap-2">
            <Text className="text-lg font-bold text-[#171717]">
              {isSearching ? "Service results" : "Trending services"}
            </Text>
            {!loading ? (
              <View className="rounded-full bg-[#171717] px-2 py-0.5">
                <Text className="text-[10px] font-bold text-white">{feed.length}</Text>
              </View>
            ) : null}
          </View>
          {!isSearching && !loading && feed.length > 0 ? (
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="rounded-full border border-[#e5e5e5] bg-white px-3 py-1.5"
            >
              <Text className="text-xs font-semibold text-[#52525b]">See all</Text>
            </Pressable>
          ) : null}
        </View>

        {loading ? (
          <>
            <PostSkeleton />
            <PostSkeleton />
          </>
        ) : feed.length === 0 ? (
          <View className="mx-5 mt-3 rounded-2xl bg-white p-6">
            <Text className="text-sm text-[#71717a]">
              {isSearching
                ? "No matching services."
                : "No services yet. Add one from Profile to get started."}
            </Text>
          </View>
        ) : (
          feed.map((p) => <ServicePost key={p.id} provider={p} />)
        )}

        <View className="mt-3 flex-row items-center justify-between px-5">
          <View className="flex-row items-center gap-2">
            <Text className="text-lg font-bold text-[#171717]">
              {isSearching ? "Product results" : "Shop products"}
            </Text>
            {!loading ? (
              <View className="rounded-full bg-[#171717] px-2 py-0.5">
                <Text className="text-[10px] font-bold text-white">{grid.length}</Text>
              </View>
            ) : null}
          </View>
          {!isSearching && !loading && grid.length > 0 ? (
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="rounded-full border border-[#e5e5e5] bg-white px-3 py-1.5"
            >
              <Text className="text-xs font-semibold text-[#52525b]">See all</Text>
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
          <View className="mx-5 mt-3 rounded-2xl bg-white p-6">
            <Text className="text-sm text-[#71717a]">
              {isSearching ? "No matching products." : "No products yet."}
            </Text>
          </View>
        ) : (
          <View className="mt-3 flex-row flex-wrap justify-between px-5">
            {grid.map((prod) => (
              <Pressable
                key={prod.id}
                onPress={() => router.push({ pathname: "/product/[id]", params: { id: prod.id } })}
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
                  />
                  {prod.in_stock === false ? (
                    <View className="absolute left-2 top-2 rounded-full bg-[#b42318] px-2 py-0.5">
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

        {!isSearching && (
          <View className="mx-5 mt-6 flex-row items-center rounded-3xl bg-white p-5">
            <View className="mr-4 h-11 w-11 items-center justify-center rounded-full bg-[#171717]">
              <Ionicons name="add" size={22} color="#ffffff" />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-[#171717]">Have something to sell?</Text>
              <Text className="mt-0.5 text-xs text-[#71717a]">
                List a service or product from your profile — it shows up here.
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/(home)/profile")}
              className="rounded-full bg-[#171717] px-4 py-2"
            >
              <Text className="text-xs font-bold text-white">List now</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <Pressable
        onPress={() => router.push("/(home)/profile")}
        className="absolute bottom-20 right-5 h-14 w-14 items-center justify-center rounded-full bg-[#171717]"
        style={{
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
          borderWidth: 3,
          borderColor: "#fafafa",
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
      className="mb-7"
    >
      <View className="flex-row items-center px-5 py-3">
        <RNImage
          source={{ uri: provider.image }}
          style={{ width: 42, height: 42, borderRadius: 21 }}
          resizeMode="cover"
        />
        <View className="ml-3 flex-1">
          <Text className="text-sm font-bold text-[#171717]">{provider.name}</Text>
          <Text className="text-xs text-[#71717a]">
            {provider.category}
            {provider.location ? ` · ${provider.location}` : ""}
          </Text>
        </View>
        <View className="rounded-full bg-[#f4f4f5] px-2 py-1">
          <Text className="text-[10px] font-bold text-[#52525b]">Service</Text>
        </View>
      </View>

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
              />
            </View>
          ))}
        </ScrollView>

        {hasMultiple ? (
          <View className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-1">
            <Text className="text-[10px] font-bold text-white">
              {page + 1}/{images.length}
            </Text>
          </View>
        ) : null}

        {hasMultiple ? (
          <View className="absolute bottom-3 flex-row self-center rounded-full bg-black/50 px-2 py-1">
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
          <View className="absolute left-3 top-3 rounded-full bg-black/60 px-2 py-1">
            <Text className="text-[10px] font-bold text-white">Paused</Text>
          </View>
        ) : null}
      </View>

      <View className="px-5 pt-3">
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
