import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRef, useState } from "react";
import {
  Dimensions,
  Image as RNImage,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width: winW } = Dimensions.get("window");

const APP_ICON = require("../assets/images/splash-icon.png");

type Slide = {
  id: string;
  title: string;
  subtitle: string;
  image: any;
};

const slides: Slide[] = [
  {
    id: "welcome",
    title: "Welcome to Victor",
    subtitle: "The local marketplace for services and products — made for Kenya.",
    image: require("../assets/images/onboarding0.jpeg"),
  },
  {
    id: "discover",
    title: "Discover trusted services",
    subtitle:
      "Find hair stylists, nail techs, designers, and more — all in one place.",
    image: require("../assets/images/onboarding1.jpeg"),
  },
  {
    id: "book",
    title: "Book sessions instantly",
    subtitle:
      "Pick a time that works for you and confirm in seconds. No back-and-forth.",
    image: require("../assets/images/onboarding2.jpeg"),
  },
  {
    id: "shop",
    title: "Shop from local sellers",
    subtitle:
      "Curated products from sellers near you. Secure M-Pesa checkout, delivered.",
    image: require("../assets/images/onboarding3.jpeg"),
  },
  {
    id: "sell",
    title: "Sell what you offer",
    subtitle:
      "List a service or product in minutes — get booked, get paid, grow.",
    image: require("../assets/images/onboarding4.jpeg"),
  },
  {
    id: "start",
    title: "Ready when you are",
    subtitle: "Sign in to start exploring, booking, or selling on Victor.",
    image: require("../assets/images/onboarding5.jpeg"),
  },
];

export default function OnboardingScreen() {
  const [page, setPage] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const finish = async () => {
    try {
      await AsyncStorage.setItem("onboarding_seen", "1");
    } catch {}
    router.replace("/(auth)/sign-in");
  };

  const next = () => {
    if (page < slides.length - 1) {
      const p = page + 1;
      scrollRef.current?.scrollTo({ x: p * winW, animated: true });
      setPage(p);
    } else {
      void finish();
    }
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const w = e.nativeEvent.layoutMeasurement.width || winW;
    const p = Math.round(e.nativeEvent.contentOffset.x / w);
    if (p !== page) setPage(p);
  };

  const isLast = page === slides.length - 1;

  return (
    <View className="flex-1 bg-black">
      {/* Full-screen swipeable slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        className="flex-1"
      >
        {slides.map((slide) => (
          <View key={slide.id} style={{ width: winW, height: "100%" }}>
            <ExpoImage
              source={slide.image}
              style={{ width: winW, height: "100%" }}
              contentFit="cover"
            />
            <View className="absolute inset-0 bg-black/45" />
          </View>
        ))}
      </ScrollView>

      {/* Top bar — app icon + Skip */}
      <SafeAreaView
        edges={["top"]}
        className="absolute inset-x-0 top-0 flex-row items-center justify-between px-6 pt-2"
        pointerEvents="box-none"
      >
        <View
          className="h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-[#171717]"
        >
          <RNImage
            source={APP_ICON}
            style={{ width: 32, height: 32 }}
            resizeMode="contain"
          />
        </View>
        {!isLast ? (
          <Pressable
            onPress={() => void finish()}
            hitSlop={10}
            className="rounded-full bg-black/40 px-3 py-1.5"
          >
            <Text className="text-[15px] font-bold text-white">Skip</Text>
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </SafeAreaView>

      {/* Bottom overlay: dots + copy + CTA */}
      <SafeAreaView
        edges={["bottom"]}
        className="absolute inset-x-0 bottom-0"
        pointerEvents="box-none"
      >
        <View className="px-6 pb-4">
          {/* Dots */}
          <View className="mb-6 flex-row justify-center gap-1.5">
            {slides.map((_, idx) => (
              <View
                key={idx}
                className={`h-1.5 rounded-full ${
                  idx === page ? "w-6 bg-white" : "w-1.5 bg-white/40"
                }`}
              />
            ))}
          </View>

          {/* Title + subtitle */}
          <View className="mb-6">
            <Text className="text-[34px] font-bold leading-[40px] tracking-tight text-white">
              {slides[page].title}
            </Text>
            <Text className="mt-3 text-[16px] leading-6 text-white/85">
              {slides[page].subtitle}
            </Text>
          </View>

          {/* White CTA pill */}
          <Pressable
            onPress={next}
            className="h-14 flex-row items-center justify-center gap-2 rounded-full bg-white active:bg-white/90"
          >
            <Text className="text-base font-bold text-[#171717]">
              {isLast ? "Get started" : "Next"}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#171717" />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
