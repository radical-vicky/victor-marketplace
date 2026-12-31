import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Alert, Image as RNImage, Pressable, Text, View } from "react-native";
import { useAuth } from "@clerk/expo";
import { marketplaceApi } from "../lib/api";

export function ImagePickerMulti({
  values,
  onChange,
  folder,
  label = "Photos",
  max = 6,
}: {
  values: string[];
  onChange: (urls: string[]) => void;
  folder: "providers" | "products";
  label?: string;
  max?: number;
}) {
  const { getToken } = useAuth();
  const [uploading, setUploading] = useState(false);

  const pick = async () => {
    if (values.length >= max) {
      Alert.alert("Limit reached", `You can add up to ${max} photos.`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: max - values.length,
    });
    if (result.canceled || result.assets.length === 0) return;

    setUploading(true);
    try {
      const uploaded: string[] = [...values];
      for (const asset of result.assets) {
        if (uploaded.length >= max) break;
        const { url } = await marketplaceApi.uploadImage(getToken, asset.uri, folder);
        uploaded.push(url);
      }
      onChange(uploaded);
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again");
    } finally {
      setUploading(false);
    }
  };

  const remove = (url: string) => {
    onChange(values.filter((u) => u !== url));
  };

  return (
    <View>
      <Text className="text-sm font-semibold text-[#303030]">{label}</Text>
      <Text className="mt-1 text-xs text-[#71717a]">
        Add up to {max} photos. First one is the cover image.
      </Text>

      <View className="mt-3 flex-row flex-wrap gap-2">
        {values.map((url, idx) => (
          <View key={`${url}-${idx}`} className="relative" style={{ width: 80, height: 80 }}>
            <View
              className="overflow-hidden rounded-xl bg-[#e5e5e5]"
              style={{ width: 80, height: 80, borderRadius: 12 }}
            >
              <RNImage
                source={{ uri: url }}
                style={{ width: 80, height: 80 }}
                resizeMode="cover"
                onError={(e) => console.log("[picker] image error:", url, e?.nativeEvent)}
                onLoad={() => console.log("[picker] image loaded:", url.slice(0, 60))}
              />
            </View>

            {idx === 0 ? (
              <View className="absolute left-1 top-1 rounded bg-black/70 px-1 py-0.5">
                <Text className="text-[9px] font-bold text-white">Cover</Text>
              </View>
            ) : null}
            <View className="absolute bottom-0 left-0 right-0 bg-black/70 px-1 py-0.5">
              <Text className="text-[7px] font-mono text-white" numberOfLines={1}>
                {url ? url.slice(0, 30) : "EMPTY"}
              </Text>
            </View>

            <Pressable
              onPress={() => remove(url)}
              hitSlop={6}
              style={{
                position: "absolute",
                right: -6,
                top: -6,
                width: 22,
                height: 22,
                borderRadius: 11,
                backgroundColor: "#b42318",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#ffffff", lineHeight: 15 }}>
                ×
              </Text>
            </Pressable>
          </View>
        ))}

        {values.length < max ? (
          <Pressable
            onPress={() => void pick()}
            disabled={uploading}
            style={{
              width: 80,
              height: 80,
              borderRadius: 12,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: "#d4d4d8",
              backgroundColor: "#ffffff",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {uploading ? (
              <>
                <Text style={{ fontSize: 18, color: "#71717a" }}>…</Text>
                <Text style={{ marginTop: 2, fontSize: 9, color: "#71717a" }}>Uploading</Text>
              </>
            ) : (
              <>
                <Text style={{ fontSize: 22, color: "#71717a", lineHeight: 24 }}>+</Text>
                <Text style={{ marginTop: 2, fontSize: 9, color: "#71717a" }}>Add photos</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

