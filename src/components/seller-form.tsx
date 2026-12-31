import { useEffect, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { categories } from "../lib/marketplace";
import { ImagePickerMulti } from "./image-picker-multi";

type Mode = "provider" | "product";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type SellerFormValues = {
  name: string;
  category: string;
  location: string;
  description: string;
  price: string;
  image: string;
  images: string[];
  available_days: string;
  available_start: string;
  available_end: string;
};

export type SellerFormInitial = Partial<SellerFormValues>;

export function SellerForm({
  mode,
  onSubmit,
  submitting,
  initial,
  submitLabel,
}: {
  mode: Mode;
  onSubmit: (values: SellerFormValues) => Promise<void>;
  submitting: boolean;
  initial?: SellerFormInitial;
  submitLabel?: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [customCategory, setCustomCategory] = useState("");
  const [useCustom, setUseCustom] = useState(
    initial?.category ? !categories.includes(initial.category) : false,
  );
  const [location, setLocation] = useState(initial?.location ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial?.price ?? "");
  const [images, setImages] = useState<string[]>(() => {
    if (initial?.images && initial.images.length > 0) return initial.images;
    if (initial?.image) return [initial.image];
    return [];
  });
  const [selectedDays, setSelectedDays] = useState<string[]>(
    initial?.available_days
      ? initial.available_days.split(",").filter(Boolean)
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  );
  const [startTime, setStartTime] = useState(initial?.available_start ?? "09:00");
  const [endTime, setEndTime] = useState(initial?.available_end ?? "18:00");

  useEffect(() => {
    setName(initial?.name ?? "");
    setCategory(initial?.category ?? "");
    setCustomCategory(
      initial?.category && !categories.includes(initial.category) ? initial.category : "",
    );
    setUseCustom(initial?.category ? !categories.includes(initial.category) : false);
    setLocation(initial?.location ?? "");
    setDescription(initial?.description ?? "");
    setPrice(initial?.price ?? "");
    if (initial?.images && initial.images.length > 0) setImages(initial.images);
    else if (initial?.image) setImages([initial.image]);
    else setImages([]);
    setSelectedDays(
      initial?.available_days
        ? initial.available_days.split(",").filter(Boolean)
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    );
    setStartTime(initial?.available_start ?? "09:00");
    setEndTime(initial?.available_end ?? "18:00");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial?.name]);

  const toggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const effectiveCategory = (useCustom ? customCategory : category).trim();

  const submit = async () => {
    if (!name.trim()) return Alert.alert("Name required", "Give your listing a name.");
    if (!effectiveCategory) return Alert.alert("Category required", "Pick a category or type your own.");
    if (images.length === 0) return Alert.alert("Photo required", "Upload at least one photo.");
    if (mode === "product" && (!price || Number.isNaN(Number(price))))
      return Alert.alert("Price required", "Enter a valid price in KES.");
    if (mode === "provider" && !location.trim())
      return Alert.alert("Location required", "Where do you offer this service?");
    if (mode === "provider" && selectedDays.length === 0)
      return Alert.alert("Select days", "Choose at least one day you are available.");

    await onSubmit({
      name: name.trim(),
      category: effectiveCategory,
      location: location.trim(),
      description: description.trim(),
      price,
      image: images[0],
      images,
      available_days: selectedDays.join(","),
      available_start: startTime.trim() || "09:00",
      available_end: endTime.trim() || "18:00",
    });
  };

  return (
    <View className="gap-4">
      <View>
        <Text className="text-sm font-semibold text-[#303030]">Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={mode === "provider" ? "e.g. Amani Hair Studio" : "e.g. Leather Loafers"}
          className="mt-2 h-12 rounded-xl border border-[#dedede] bg-white px-4 text-base text-[#171717]"
        />
      </View>

      {/* Category — quick pick + custom input */}
      <View>
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-[#303030]">Category</Text>
          <Pressable onPress={() => setUseCustom((v) => !v)}>
            <Text className="text-xs font-bold text-[#171717]">
              {useCustom ? "Pick from list" : "+ Add custom category"}
            </Text>
          </Pressable>
        </View>

        {useCustom ? (
          <TextInput
            value={customCategory}
            onChangeText={setCustomCategory}
            placeholder="e.g. Photographers, Catering, Plumbers…"
            className="mt-2 h-12 rounded-xl border border-[#dedede] bg-white px-4 text-base text-[#171717]"
          />
        ) : (
          <View className="mt-2 flex-row flex-wrap gap-2">
            {categories.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                className={`rounded-full px-3 py-1.5 ${
                  category === c ? "bg-[#171717]" : "border border-[#e5e5e5] bg-white"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    category === c ? "text-white" : "text-[#303030]"
                  }`}
                >
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {mode === "provider" && (
        <View>
          <Text className="text-sm font-semibold text-[#303030]">Location</Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. Westlands"
            className="mt-2 h-12 rounded-xl border border-[#dedede] bg-white px-4 text-base text-[#171717]"
          />
        </View>
      )}

      <View>
        <Text className="text-sm font-semibold text-[#303030]">
          {mode === "provider" ? "Default session price (KES)" : "Price (KES)"}
        </Text>
        <TextInput
          value={price}
          onChangeText={setPrice}
          keyboardType="number-pad"
          placeholder={mode === "provider" ? "1500" : "4200"}
          className="mt-2 h-12 rounded-xl border border-[#dedede] bg-white px-4 text-base text-[#171717]"
        />
      </View>

      {mode === "provider" && (
        <View className="rounded-xl border border-[#e5e5e5] bg-white p-4">
          <Text className="text-sm font-semibold text-[#303030]">Available days</Text>
          <View className="mt-2 flex-row flex-wrap gap-2">
            {DAYS.map((day) => {
              const active = selectedDays.includes(day);
              return (
                <Pressable
                  key={day}
                  onPress={() => toggleDay(day)}
                  className={`rounded-full px-3 py-1.5 ${
                    active ? "bg-[#171717]" : "border border-[#e5e5e5] bg-[#fafafa]"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? "text-white" : "text-[#52525b]"
                    }`}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text className="mt-4 text-sm font-semibold text-[#303030]">
            Available hours (24h)
          </Text>
          <View className="mt-2 flex-row items-center gap-2">
            <TextInput
              value={startTime}
              onChangeText={setStartTime}
              placeholder="09:00"
              className="h-11 flex-1 rounded-xl border border-[#dedede] bg-white px-3 text-base text-[#171717]"
            />
            <Text className="text-sm text-[#71717a]">to</Text>
            <TextInput
              value={endTime}
              onChangeText={setEndTime}
              placeholder="18:00"
              className="h-11 flex-1 rounded-xl border border-[#dedede] bg-white px-3 text-base text-[#171717]"
            />
          </View>
        </View>
      )}

      <View>
        <Text className="text-sm font-semibold text-[#303030]">Description</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          placeholder="Tell buyers what makes this special"
          className="mt-2 min-h-24 rounded-xl border border-[#dedede] bg-white px-4 py-3 text-base text-[#171717]"
        />
      </View>

      <ImagePickerMulti
        values={images}
        onChange={setImages}
        folder={mode === "provider" ? "providers" : "products"}
        label={mode === "provider" ? "Photos & inspiration" : "Product photos"}
        max={6}
      />

      <Pressable
        disabled={submitting}
        onPress={() => void submit()}
        className="mt-2 rounded-xl bg-[#171717] px-4 py-4"
      >
        <Text className="text-center font-bold text-white">
          {submitting
            ? "Saving..."
            : submitLabel ?? (mode === "provider" ? "Publish service" : "Publish product")}
        </Text>
      </Pressable>
    </View>
  );
}
