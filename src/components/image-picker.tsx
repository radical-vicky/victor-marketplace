import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useAuth } from "@clerk/expo";
import { marketplaceApi } from "../lib/api";

type Folder = "providers" | "products" | "avatars";

export function ImagePickerField({
  value,
  onChange,
  folder,
  label = "Photo",
  aspect = [4, 3] as [number, number],
  height = 160,
  circular = false,
}: {
  value: string | null;
  onChange: (url: string) => void;
  folder: Folder;
  label?: string;
  aspect?: [number, number];
  height?: number;
  circular?: boolean;
}) {
  const { getToken } = useAuth();
  const [uploading, setUploading] = useState(false);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: true,
      aspect,
    });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      const { url } = await marketplaceApi.uploadImage(getToken, result.assets[0].uri, folder);
      onChange(url);
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again");
    } finally {
      setUploading(false);
    }
  };

  return (
    <View>
      {label ? <Text className="text-sm font-semibold text-[#303030]">{label}</Text> : null}
      <Pressable
        onPress={pick}
        disabled={uploading}
        className={`mt-2 items-center justify-center border border-dashed border-[#d4d4d8] bg-white ${
          circular ? "h-28 w-28 self-center rounded-full" : "rounded-xl"
        }`}
        style={circular ? undefined : { height }}
      >
        {value ? (
          <Image
            source={value}
            className={circular ? "h-full w-full rounded-full" : "h-full w-full rounded-xl"}
            contentFit="cover"
          />
        ) : (
          <Text className="text-sm text-[#71717a]">{uploading ? "Uploading..." : "Tap to choose"}</Text>
        )}
      </Pressable>
    </View>
  );
}
