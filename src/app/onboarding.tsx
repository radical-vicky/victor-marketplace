import { router } from "expo-router";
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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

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
    title: "Welcome to Victor-Mart",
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
    subtitle: "Sign in to start exploring, booking, or selling on Victor-Mart.",
    image: require("../assets/images/onboarding5.jpeg"),
  },
];

export default function OnboardingScreen() {
  const [page, setPage] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();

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
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      {/* Full-screen swipeable slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={{ flex: 1 }}
      >
        {slides.map((slide) => (
          <View key={slide.id} style={{ width: winW, height: "100%" }}>
            <ExpoImage
              source={slide.image}
              style={{ width: winW, height: "100%" }}
              contentFit="cover"
            />
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0,0,0,0.45)",
              }}
            />
          </View>
        ))}
      </ScrollView>

      {/* Top bar — app icon + Skip */}
      <SafeAreaView
        edges={["top"]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 24,
          paddingTop: 8,
        }}
        pointerEvents="box-none"
      >
        <View
          style={{
            height: 40,
            width: 40,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            borderRadius: 12,
            backgroundColor: "#ffffff",
          }}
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
            style={{
              borderRadius: 999,
              backgroundColor: "rgba(0,0,0,0.4)",
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: "700", color: "#ffffff" }}>Skip</Text>
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </SafeAreaView>

      {/* Bottom overlay: dots + copy + CTA */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingBottom: Math.max(insets.bottom, 16),
        }}
      >
        <View style={{ paddingHorizontal: 24, paddingBottom: 16 }}>
          {/* Dots */}
          <View
            style={{
              marginBottom: 24,
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            {slides.map((_, idx) => (
              <View
                key={idx}
                style={{
                  height: 6,
                  borderRadius: 999,
                  marginHorizontal: 3,
                  width: idx === page ? 24 : 6,
                  backgroundColor: idx === page ? "#ffffff" : "rgba(255,255,255,0.4)",
                }}
              />
            ))}
          </View>

          {/* Title + subtitle */}
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                fontSize: 34,
                lineHeight: 40,
                fontWeight: "700",
                letterSpacing: -0.5,
                color: "#ffffff",
              }}
            >
              {slides[page].title}
            </Text>
            <Text
              style={{
                marginTop: 12,
                fontSize: 16,
                lineHeight: 24,
                color: "rgba(255,255,255,0.85)",
              }}
            >
              {slides[page].subtitle}
            </Text>
          </View>

          {/* White CTA pill — pure View chevron, no font icon */}
          <Pressable
            onPress={next}
            style={{
              height: 56,
              borderRadius: 999,
              backgroundColor: "#ffffff",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#171717" }}>
              {isLast ? "Get started" : "Next"}
            </Text>
            <View
              style={{
                marginLeft: 8,
                width: 10,
                height: 10,
                borderTopWidth: 2,
                borderRightWidth: 2,
                borderColor: "#171717",
                transform: [{ rotate: "45deg" }],
              }}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}