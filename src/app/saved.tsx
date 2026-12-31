import { useAuth } from "@clerk/expo";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { marketplaceApi } from "../lib/api";

const { width: winW } = Dimensions.get("window");
const GRID_GAP = 10;
const GRID_TILE = (winW - 40 - GRID_GAP) / 2;

export default function SavedScreen() {
  const { getToken } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const list = await marketplaceApi.savedProducts(getToken);
      setItems(list);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <SafeAreaView className="flex-1 bg-[#fafafa]" edges={["top"]}>
      <ScrollView contentContainerClassName="pb-24">
        <View className="flex-row items-center gap-3 px-5 pt-3">
          <Pressable
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full border border-[#e5e5e5] bg-white"
          >
            <Ionicons name="arrow-back" size={20} color="#171717" />
          </Pressable>
          <Text className="text-2xl font-bold text-[#171717]">Saved products</Text>
        </View>

        {loading ? (
          <View className="mt-10 items-center">
            <ActivityIndicator color="#171717" />
          </View>
        ) : items.length === 0 ? (
          <View className="items-center px-8 py-16">
            <View className="h-16 w-16 items-center justify-center rounded-full border border-[#171717]">
              <Ionicons name="heart-outline" size={26} color="#171717" />
            </View>
            <Text className="mt-4 text-lg font-bold text-[#171717]">No saved products yet</Text>
            <Text className="mt-2 text-center text-sm text-[#71717a]">
              Tap the heart on any product to save it here.
            </Text>
            <Pressable
              onPress={() => router.push("/(home)/explore")}
              className="mt-5 rounded-full bg-[#171717] px-5 py-2.5"
            >
              <Text className="text-xs font-bold text-white">Browse products</Text>
            </Pressable>
          </View>
        ) : (
          <View className="mt-4 flex-row flex-wrap justify-between px-5">
            {items.map((prod) => (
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
      </ScrollView>
    </SafeAreaView>
  );
}
