import { useAuth, useUser } from "@clerk/expo";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image as RNImage,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  SellerForm,
  type SellerFormInitial,
  type SellerFormValues,
} from "../../components/seller-form";
import { marketplaceApi } from "../../lib/api";
import { useMyListings } from "../../lib/use-my-listings";
import type { Product, Provider } from "../../lib/marketplace";

type Tab = "services" | "products" | "sales";
type FormMode = "none" | "provider" | "product";

const PLACEHOLDER_AVATAR = require("../../assets/images/profile-placeholder.jpeg");
const { width: winW } = Dimensions.get("window");
const GRID_GAP = 2;
const GRID_COL = 3;
const GRID_TILE = (winW - GRID_GAP * (GRID_COL - 1)) / GRID_COL;

export default function ProfileScreen() {
  const { user } = useUser();
  const { signOut, getToken, isLoaded, isSignedIn } = useAuth();
  const insets = useSafeAreaInsets();
  const { listings, loading, error, refresh, setListings } = useMyListings();

  const [phone, setPhone] = useState("");
  const [savedPhone, setSavedPhone] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneSavedMsg, setPhoneSavedMsg] = useState(false);

  const [name, setName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [avatar, setAvatar] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [tab, setTab] = useState<Tab>("services");
  const [formMode, setFormMode] = useState<FormMode>("none");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [initial, setInitial] = useState<SellerFormInitial | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [editMode, setEditMode] = useState<"none" | "phone" | "name">("none");
  const [tempValue, setTempValue] = useState("");
  const editScrollRef = useRef<ScrollView>(null);

  const [salesBookings, setSalesBookings] = useState<any[]>([]);
  const [salesOrders, setSalesOrders] = useState<any[]>([]);

  // Admin check: show the card if the user's ID is in EXPO_PUBLIC_ADMIN_CLERK_IDS,
  // or if the env var is not configured (fallback so the card is visible during setup).
  const isAdmin = useMemo(() => {
    if (!user?.id) return false;
    const configured = (process.env.EXPO_PUBLIC_ADMIN_CLERK_IDS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (configured.length === 0) return true; // fallback: show to signed-in user
    return configured.includes(user.id);
  }, [user?.id]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let mounted = true;
    marketplaceApi
      .getProfile(getToken)
      .then((p) => {
        if (!mounted) return;
        if (p.avatar_url) setAvatar(p.avatar_url);
        if (p.phone) {
          setPhone(p.phone);
          setSavedPhone(p.phone);
        }
        if (p.name) {
          setName(p.name);
          setSavedName(p.name);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [getToken, isLoaded, isSignedIn]);

  const loadSales = useCallback(async () => {
    if (!isLoaded || !isSignedIn) return;
    try {
      const s = await marketplaceApi.mySales(getToken);
      setSalesBookings(s.bookings ?? []);
      setSalesOrders(s.orders ?? []);
    } catch {}
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const handleRefresh = async () => {
    if (!isLoaded || !isSignedIn) return;
    setRefreshing(true);
    try {
      const p = await marketplaceApi.getProfile(getToken).catch(() => null);
      if (p) {
        if (p.avatar_url) setAvatar(p.avatar_url);
        if (p.phone) {
          setPhone(p.phone);
          setSavedPhone(p.phone);
        }
        if (p.name) {
          setName(p.name);
          setSavedName(p.name);
        }
      }
      await refresh();
      await loadSales();
    } finally {
      setRefreshing(false);
    }
  };

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled || !result.assets[0]) return;
    setUploadingAvatar(true);
    try {
      const { url } = await marketplaceApi.uploadImage(getToken, result.assets[0].uri, "avatars");
      setAvatar(url);
      await marketplaceApi.updateProfile(getToken, { avatar_url: url });
    } catch (e) {
      Alert.alert("Could not update avatar", e instanceof Error ? e.message : "Try again");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const savePhone = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      Alert.alert("Phone required", "Enter a valid M-Pesa number.");
      return;
    }
    if (trimmed === savedPhone) {
      setEditMode("none");
      return;
    }
    setSavingPhone(true);
    try {
      await marketplaceApi.updateProfile(getToken, { phone: trimmed });
      setPhone(trimmed);
      setSavedPhone(trimmed);
      setPhoneSavedMsg(true);
      setTimeout(() => setPhoneSavedMsg(false), 2000);
      setEditMode("none");
    } catch (e) {
      Alert.alert("Could not save phone", e instanceof Error ? e.message : "Try again");
    } finally {
      setSavingPhone(false);
    }
  };

  const saveName = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || trimmed === savedName) {
      setEditMode("none");
      return;
    }
    setSavingName(true);
    try {
      await marketplaceApi.updateProfile(getToken, { name: trimmed });
      setName(trimmed);
      setSavedName(trimmed);
      setEditMode("none");
    } catch (e) {
      Alert.alert("Could not save name", e instanceof Error ? e.message : "Try again");
    } finally {
      setSavingName(false);
    }
  };

  const openEditPhone = () => {
    setTempValue(savedPhone || phone);
    setEditMode("phone");
  };

  const openEditName = () => {
    setTempValue(savedName || name);
    setEditMode("name");
  };

  const openCreate = (mode: "provider" | "product") => {
    setEditingId(null);
    setInitial(undefined);
    setFormMode(mode);
  };

  const openEditProvider = (p: Provider) => {
    setEditingId(p.id);
    setInitial({
      name: p.name,
      category: p.category,
      location: p.location,
      description: p.description ?? "",
      price: "1500",
      image: p.image,
      available_days: p.available_days ?? "Mon,Tue,Wed,Thu,Fri,Sat",
      available_start: p.available_start ?? "09:00",
      available_end: p.available_end ?? "18:00",
      images: p.images && p.images.length > 0 ? p.images : [p.image],
    });
    setFormMode("provider");
  };

  const openEditProduct = (p: Product) => {
    setEditingId(p.id);
    setInitial({
      name: p.name,
      category: p.category,
      location: "",
      description: p.description ?? "",
      price: String(p.price),
      image: p.image,
      available_days: "",
      available_start: "",
      available_end: "",
      images: p.images && p.images.length > 0 ? p.images : [p.image],
    });
    setFormMode("product");
  };

  const closeForm = () => {
    setFormMode("none");
    setEditingId(null);
    setInitial(undefined);
  };

  const handleCreate = async (values: SellerFormValues) => {
    setSubmitting(true);
    try {
      if (formMode === "provider") {
        if (editingId) {
          const updated = await marketplaceApi.updateProvider(getToken, editingId, {
            name: values.name,
            category: values.category,
            location: values.location,
            description: values.description,
            image: values.image,
            available_days: values.available_days,
            available_start: values.available_start,
            available_end: values.available_end,
            images: values.images,
          });
          setListings((prev) => ({
            ...prev,
            providers: prev.providers.map((p) => (p.id === editingId ? updated : p)),
          }));
          Alert.alert("Updated", "Service updated.");
        } else {
          const created = await marketplaceApi.createProvider(getToken, {
            name: values.name,
            category: values.category,
            location: values.location,
            description: values.description,
            image: values.image,
            available_days: values.available_days,
            available_start: values.available_start,
            available_end: values.available_end,
            images: values.images,
          });
          setListings((prev) => ({ ...prev, providers: [created, ...prev.providers] }));
          Alert.alert("Published", "Your service is now live.");
        }
        setTab("services");
      } else if (formMode === "product") {
        if (editingId) {
          const updated = await marketplaceApi.updateProduct(getToken, editingId, {
            name: values.name,
            category: values.category,
            price: Number(values.price),
            seller: user?.fullName || "My shop",
            image: values.image,
            images: values.images,
            description: values.description,
          });
          setListings((prev) => ({
            ...prev,
            products: prev.products.map((p) => (p.id === editingId ? updated : p)),
          }));
          Alert.alert("Updated", "Product updated.");
        } else {
          const created = await marketplaceApi.createProduct(getToken, {
            name: values.name,
            category: values.category,
            price: Number(values.price),
            seller: user?.fullName || "My shop",
            image: values.image,
            images: values.images,
            description: values.description,
          });
          setListings((prev) => ({ ...prev, products: [created, ...prev.products] }));
          Alert.alert("Published", "Your product is now live.");
        }
        setTab("products");
      }
      closeForm();
    } catch (e) {
      Alert.alert("Could not save", e instanceof Error ? e.message : "Try again");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (kind: "provider" | "product", id: string, name: string) => {
    Alert.alert(
      kind === "provider" ? "Remove service?" : "Remove product?",
      `Remove "${name}" from your listings? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => void handleDelete(kind, id) },
      ],
    );
  };

  const handleDelete = async (kind: "provider" | "product", id: string) => {
    try {
      if (kind === "provider") {
        await marketplaceApi.deleteProvider(getToken, id);
        setListings((prev) => ({ ...prev, providers: prev.providers.filter((p) => p.id !== id) }));
      } else {
        await marketplaceApi.deleteProduct(getToken, id);
        setListings((prev) => ({ ...prev, products: prev.products.filter((p) => p.id !== id) }));
      }
    } catch (e) {
      Alert.alert("Could not delete", e instanceof Error ? e.message : "Try again");
    }
  };

  const displayName = savedName || user?.fullName || user?.firstName || "Your profile";
  const avatarSource = avatar ? { uri: avatar } : user?.imageUrl ? { uri: user.imageUrl } : PLACEHOLDER_AVATAR;

  const stats = useMemo(
    () => [
      { label: "Services", value: listings.providers.length, tab: "services" as Tab },
      { label: "Products", value: listings.products.length, tab: "products" as Tab },
      { label: "Sales", value: salesBookings.length + salesOrders.length, tab: "sales" as Tab },
    ],
    [listings, salesBookings, salesOrders],
  );

  if (isLoaded && !isSignedIn) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
        <View className="items-center justify-center flex-1 px-6">
          <View className="items-center justify-center w-16 h-16 bg-[#f4f4f5] rounded-full">
            <Ionicons name="person-outline" size={28} color="#71717a" />
          </View>
          <Text className="mt-4 text-lg font-bold text-[#171717]">You're signed out</Text>
          <Text className="mt-2 text-center text-sm text-[#8e8e93]">
            Sign in to view your profile, listings, and payouts.
          </Text>
          <Pressable
            onPress={() => router.replace("/(auth)/sign-in")}
            className="mt-5 rounded-full bg-[#171717] px-6 py-3"
          >
            <Text className="text-sm font-bold text-white">Sign in</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor="#171717"
          />
        }
      >
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#efefef]">
          <Text className="text-xl font-bold text-[#171717]">Profile</Text>
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={() => router.push("/notifications")}
              className="items-center justify-center rounded-full h-9 w-9 bg-[#f4f4f5]"
            >
              <Ionicons name="notifications-outline" size={20} color="#171717" />
            </Pressable>
            <Pressable
              onPress={() => {
                Alert.alert("Settings", "Manage your account", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Sign out",
                    style: "destructive",
                    onPress: async () => {
                      await signOut();
                      router.replace("/(auth)/sign-in");
                    },
                  },
                ]);
              }}
              className="items-center justify-center rounded-full h-9 w-9 bg-[#f4f4f5]"
            >
              <Ionicons name="menu-outline" size={20} color="#171717" />
            </Pressable>
          </View>
        </View>

        <View className="flex-row items-center px-4 mt-4">
          <Pressable onPress={() => void pickAvatar()} disabled={uploadingAvatar} className="relative">
            <View
              className="overflow-hidden border-2 border-[#efefef] rounded-full bg-[#e5e5e5]"
              style={{ width: 86, height: 86, borderRadius: 43 }}
            >
              <RNImage source={avatarSource} style={{ width: 86, height: 86 }} resizeMode="cover" />
              {uploadingAvatar ? (
                <View className="absolute inset-0 items-center justify-center bg-black/40">
                  <ActivityIndicator color="#ffffff" />
                </View>
              ) : null}
            </View>
            <View className="absolute items-center justify-center border-2 border-white rounded-full -bottom-1 -right-1 h-7 w-7 bg-[#171717]">
              <Ionicons name="camera" size={12} color="#ffffff" />
            </View>
          </Pressable>

          <View className="flex-row justify-around flex-1 ml-4">
            {stats.map((s) => (
              <Pressable key={s.label} onPress={() => setTab(s.tab)} className="items-center">
                <Text className="text-lg font-bold text-[#171717]">{s.value}</Text>
                <Text className="text-[11px] text-[#8e8e93]">{s.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="px-4 mt-4">
          <Pressable onPress={openEditName} className="flex-row items-center gap-1.5 self-start">
            <Text className="text-base font-bold text-[#171717]">{displayName}</Text>
            <Ionicons name="pencil" size={13} color="#8e8e93" />
          </Pressable>
          <Text className="mt-0.5 text-sm text-[#8e8e93]">
            {user?.primaryEmailAddress?.emailAddress}
          </Text>
        </View>

        <View className="flex-row gap-2 px-4 mt-4">
          <Pressable
            onPress={openEditPhone}
            className="flex-1 p-3 border rounded-2xl border-[#efefef] bg-[#fafafa]"
          >
            <View className="flex-row items-center gap-1.5">
              <View className="items-center justify-center w-7 h-7 rounded-full bg-[#171717]">
                <Ionicons name="call" size={13} color="#ffffff" />
              </View>
              <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#8e8e93]">
                M-Pesa
              </Text>
            </View>
            <Text
              className={`mt-2 text-sm font-bold ${savedPhone ? "text-[#171717]" : "text-[#a1a1aa]"}`}
              numberOfLines={1}
            >
              {savedPhone || "Add phone"}
            </Text>
            <Text className="mt-0.5 text-[10px] font-semibold text-[#52525b]">
              {savedPhone ? "Change" : "Add"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/saved")}
            className="flex-1 p-3 border rounded-2xl border-[#efefef] bg-[#fafafa]"
          >
            <View className="flex-row items-center gap-1.5">
              <View className="items-center justify-center w-7 h-7 rounded-full bg-[#171717]">
                <Ionicons name="heart" size={13} color="#ffffff" />
              </View>
              <Text className="text-[10px] font-semibold uppercase tracking-widest text-[#8e8e93]">
                Saved
              </Text>
            </View>
            <Text className="mt-2 text-sm font-bold text-[#171717]">Products</Text>
            <Text className="mt-0.5 text-[10px] font-semibold text-[#52525b]">View liked</Text>
          </Pressable>
        </View>

        {isAdmin ? (
          <Pressable
            onPress={() => router.push("/admin-payouts")}
            className="flex-row items-center justify-between p-4 mx-4 mt-4 border rounded-2xl border-[#efefef] bg-white"
          >
            <View className="flex-row items-center gap-3">
              <View className="items-center justify-center w-10 h-10 rounded-full bg-[#171717]">
                <Ionicons name="cash" size={16} color="#ffffff" />
              </View>
              <View>
                <Text className="text-sm font-bold text-[#171717]">Admin payouts</Text>
                <Text className="text-xs text-[#8e8e93]">Settle seller & provider balances</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>
        ) : null}

        <View className="flex-row gap-2 px-4 mt-4">
          <Pressable
            onPress={() => openCreate("provider")}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-[#171717] py-2.5"
          >
            <Ionicons name="add" size={15} color="#ffffff" />
            <Text className="text-xs font-bold text-white">New service</Text>
          </Pressable>
          <Pressable
            onPress={() => openCreate("product")}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-[#efefef] bg-[#f4f4f5] py-2.5"
          >
            <Ionicons name="add" size={15} color="#171717" />
            <Text className="text-xs font-bold text-[#171717]">New product</Text>
          </Pressable>
        </View>

        <View className="flex-row gap-2 px-4 mt-5">
          {(["services", "products", "sales"] as const).map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2 ${
                  active ? "bg-[#171717]" : "bg-[#f4f4f5]"
                }`}
              >
                <Ionicons
                  name={
                    t === "services"
                      ? "grid-outline"
                      : t === "products"
                        ? "bag-handle-outline"
                        : "pricetag-outline"
                  }
                  size={14}
                  color={active ? "#ffffff" : "#52525b"}
                />
                <Text
                  className={`text-[11px] font-bold capitalize ${
                    active ? "text-white" : "text-[#52525b]"
                  }`}
                >
                  {t}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View className="items-center mt-10">
            <ActivityIndicator color="#171717" />
          </View>
        ) : error ? (
          <View className="p-4 mx-4 mt-4 border rounded-xl border-[#efefef] bg-[#fafafa]">
            <Text className="text-sm text-[#52525b]">{error}</Text>
            <Pressable
              onPress={() => void refresh()}
              className="self-start px-4 py-2 mt-3 rounded-lg bg-[#171717]"
            >
              <Text className="text-sm font-semibold text-white">Retry</Text>
            </Pressable>
          </View>
        ) : tab === "services" ? (
          listings.providers.length === 0 ? (
            <EmptyState
              icon="grid-outline"
              title="Share a service"
              body="Add a service and it will show up on Explore and Home."
              cta="+ New service"
              onPress={() => openCreate("provider")}
            />
          ) : (
            <View className="flex-row flex-wrap mt-3" style={{ gap: GRID_GAP }}>
              {listings.providers.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => router.push({ pathname: "/provider/[id]", params: { id: p.id } })}
                  style={{ width: GRID_TILE, height: GRID_TILE }}
                  className="overflow-hidden bg-[#e5e5e5]"
                >
                  <RNImage
                    source={{ uri: p.image }}
                    style={{ width: GRID_TILE, height: GRID_TILE }}
                    resizeMode="cover"
                  />
                  <View className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1">
                    <Text className="text-[10px] font-bold text-white" numberOfLines={1}>
                      {p.name}
                    </Text>
                  </View>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      confirmDelete("provider", p.id, p.name);
                    }}
                    className="absolute items-center justify-center w-6 h-6 rounded-full right-1 top-1 bg-black/60"
                  >
                    <Ionicons name="trash-outline" size={11} color="#ffffff" />
                  </Pressable>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      openEditProvider(p);
                    }}
                    className="absolute items-center justify-center w-6 h-6 rounded-full left-1 top-1 bg-black/60"
                  >
                    <Ionicons name="create-outline" size={11} color="#ffffff" />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          )
        ) : tab === "products" ? (
          listings.products.length === 0 ? (
            <EmptyState
              icon="bag-handle-outline"
              title="Share a product"
              body="List something for sale and buyers will see it in Explore."
              cta="+ New product"
              onPress={() => openCreate("product")}
            />
          ) : (
            <View className="flex-row flex-wrap mt-3" style={{ gap: GRID_GAP }}>
              {listings.products.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => router.push({ pathname: "/product/[id]", params: { id: p.id } })}
                  style={{ width: GRID_TILE, height: GRID_TILE }}
                  className="overflow-hidden bg-[#e5e5e5]"
                >
                  <RNImage
                    source={{ uri: p.image }}
                    style={{ width: GRID_TILE, height: GRID_TILE }}
                    resizeMode="cover"
                  />
                  <View className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1">
                    <Text className="text-[10px] font-bold text-white" numberOfLines={1}>
                      {p.name}
                    </Text>
                  </View>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      confirmDelete("product", p.id, p.name);
                    }}
                    className="absolute items-center justify-center w-6 h-6 rounded-full right-1 top-1 bg-black/60"
                  >
                    <Ionicons name="trash-outline" size={11} color="#ffffff" />
                  </Pressable>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      openEditProduct(p);
                    }}
                    className="absolute items-center justify-center w-6 h-6 rounded-full left-1 top-1 bg-black/60"
                  >
                    <Ionicons name="create-outline" size={11} color="#ffffff" />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          )
        ) : (
          <SalesTab bookings={salesBookings} orders={salesOrders} />
        )}
      </ScrollView>

      {formMode !== "none" ? (
        <View className="absolute inset-0 z-50 justify-end bg-black/50">
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="max-h-[92%] rounded-t-3xl bg-white"
            style={{ paddingBottom: insets.bottom }}
          >
            <View className="flex-row items-center justify-between px-5 py-4 border-b border-[#efefef]">
              <Text className="text-lg font-bold text-[#171717]">
                {editingId
                  ? formMode === "provider"
                    ? "Edit service"
                    : "Edit product"
                  : formMode === "provider"
                    ? "New service"
                    : "New product"}
              </Text>
              <Pressable onPress={closeForm}>
                <Ionicons name="close" size={22} color="#171717" />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{
                padding: 20,
                paddingBottom: Math.max(insets.bottom, 24) + 40,
              }}
              keyboardShouldPersistTaps="handled"
            >
              <SellerForm
                mode={formMode as "provider" | "product"}
                onSubmit={handleCreate}
                submitting={submitting}
                initial={initial}
                submitLabel={editingId ? "Save changes" : undefined}
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      ) : null}

      {editMode !== "none" ? (
        <View className="absolute inset-0 z-50 justify-end bg-black/50">
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="bg-white rounded-t-3xl"
          >
            <ScrollView
              ref={editScrollRef}
              contentContainerStyle={{
                paddingHorizontal: 20,
                paddingTop: 20,
                paddingBottom: Math.max(insets.bottom, 24) + 120,
              }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-lg font-bold text-[#171717]">
                  {editMode === "phone" ? "M-Pesa phone" : "Display name"}
                </Text>
                <Pressable onPress={() => setEditMode("none")}>
                  <Ionicons name="close" size={22} color="#171717" />
                </Pressable>
              </View>
              <Text className="mt-1 text-xs text-[#8e8e93]">
                {editMode === "phone"
                  ? "Used for checkout payments, bookings and payouts."
                  : "Shown on your listings and profile."}
              </Text>
              <TextInput
                autoFocus
                value={tempValue}
                onChangeText={setTempValue}
                onFocus={() =>
                  setTimeout(
                    () => editScrollRef.current?.scrollToEnd({ animated: true }),
                    200,
                  )
                }
                placeholder={editMode === "phone" ? "07XX XXX XXX" : "Your display name"}
                keyboardType={editMode === "phone" ? "phone-pad" : "default"}
                placeholderTextColor="#a1a1aa"
                className="h-12 px-4 mt-4 text-base bg-[#fafafa] border rounded-xl border-[#efefef] text-[#171717]"
              />
              <View className="flex-row gap-2 mt-4">
                <Pressable
                  onPress={() => setEditMode("none")}
                  className="flex-1 py-3 border rounded-xl border-[#efefef]"
                >
                  <Text className="text-sm font-semibold text-center text-[#171717]">Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (editMode === "phone") void savePhone(tempValue);
                    else void saveName(tempValue);
                  }}
                  disabled={savingPhone || savingName}
                  className={`flex-1 rounded-xl py-3 ${
                    savingPhone || savingName ? "bg-[#d4d4d8]" : "bg-[#171717]"
                  }`}
                >
                  <Text className="text-sm font-bold text-center text-white">
                    {savingPhone || savingName ? "Saving..." : "Save"}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function EmptyState({
  icon,
  title,
  body,
  cta,
  onPress,
}: {
  icon: string;
  title: string;
  body: string;
  cta: string;
  onPress: () => void;
}) {
  return (
    <View className="items-center px-8 py-16">
      <View className="items-center justify-center rounded-full h-16 w-16 bg-[#f4f4f5]">
        <Ionicons name={icon as any} size={26} color="#71717a" />
      </View>
      <Text className="mt-4 text-lg font-bold text-[#171717]">{title}</Text>
      <Text className="mt-2 text-center text-sm text-[#8e8e93]">{body}</Text>
      <Pressable onPress={onPress} className="mt-5 rounded-full bg-[#171717] px-5 py-2.5">
        <Text className="text-xs font-bold text-white">{cta}</Text>
      </Pressable>
    </View>
  );
}

function SalesTab({ bookings, orders }: { bookings: any[]; orders: any[] }) {
  const hasAny = bookings.length + orders.length > 0;
  if (!hasAny) {
    return (
      <View className="items-center px-8 py-16">
        <View className="items-center justify-center rounded-full h-16 w-16 bg-[#f4f4f5]">
          <Ionicons name="pricetag-outline" size={26} color="#71717a" />
        </View>
        <Text className="mt-4 text-lg font-bold text-[#171717]">No sales yet</Text>
        <Text className="mt-2 text-center text-sm text-[#8e8e93]">
          When customers book your service or buy your product, they'll appear here.
        </Text>
      </View>
    );
  }

  const statusColor = (status: string) =>
    status === "confirmed" || status === "paid"
      ? "text-[#15803d]"
      : status === "completed" || status === "delivered"
        ? "text-[#3730a3]"
        : status === "cancelled"
          ? "text-[#52525b]"
          : "text-[#92400e]";

  return (
    <View className="px-4 pt-3">
      {bookings.length > 0 && (
        <>
          <Text className="mb-2 mt-2 text-[11px] font-bold uppercase tracking-widest text-[#8e8e93]">
            Service bookings ({bookings.length})
          </Text>
          {bookings.map((b) => (
            <Pressable
              key={b.id}
              onPress={() =>
                b.provider_id
                  ? router.push({ pathname: "/provider/[id]", params: { id: b.provider_id } })
                  : undefined
              }
              className="flex-row items-center p-3 mb-2 border rounded-2xl border-[#efefef] bg-white"
            >
              <RNImage
                source={{ uri: b.listing_image }}
                style={{ width: 52, height: 52, borderRadius: 26 }}
                resizeMode="cover"
              />
              <View className="flex-1 ml-3">
                <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                  {b.listing_name}
                </Text>
                <Text className="text-xs text-[#8e8e93]">{b.slot}</Text>
                <Text className="mt-0.5 text-xs font-bold text-[#171717]">
                  KES {(b.amount ?? 1500).toLocaleString()}
                </Text>
              </View>
              <Text className={`text-xs font-bold ${statusColor(b.status)}`}>{b.status}</Text>
            </Pressable>
          ))}
        </>
      )}

      {orders.length > 0 && (
        <>
          <Text className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-widest text-[#8e8e93]">
            Product orders ({orders.length})
          </Text>
          {orders.map((o) => (
            <Pressable
              key={o.id}
              onPress={() =>
                o.product_id
                  ? router.push({ pathname: "/product/[id]", params: { id: o.product_id } })
                  : undefined
              }
              className="flex-row items-center p-3 mb-2 border rounded-2xl border-[#efefef] bg-white"
            >
              <RNImage
                source={{ uri: o.listing_image }}
                style={{ width: 52, height: 52, borderRadius: 26 }}
                resizeMode="cover"
              />
              <View className="flex-1 ml-3">
                <Text className="text-sm font-bold text-[#171717]" numberOfLines={1}>
                  {o.listing_name}
                </Text>
                <Text className="text-xs text-[#8e8e93]">Phone: {o.phone}</Text>
                <Text className="mt-0.5 text-xs font-bold text-[#171717]">
                  KES {o.amount.toLocaleString()}
                </Text>
              </View>
              <Text className={`text-xs font-bold ${statusColor(o.status)}`}>{o.status}</Text>
            </Pressable>
          ))}
        </>
      )}
    </View>
  );
}