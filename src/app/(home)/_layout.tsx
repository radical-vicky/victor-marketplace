import { useAuth } from "@clerk/expo";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, View } from "react-native";

function AnimatedTabIcon({
  name,
  color,
  size,
  focused,
}: {
  name: any;
  color: string;
  size: number;
  focused: boolean;
}) {
  const scale = useRef(new Animated.Value(focused ? 1.08 : 1)).current;
  useEffect(() => {
    Animated.spring(scale, {
      toValue: focused ? 1.08 : 1,
      useNativeDriver: true,
      friction: 6,
      tension: 160,
    }).start();
  }, [focused, scale]);
  return (
    <View style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Ionicons name={name} size={size} color={color} />
      </Animated.View>
    </View>
  );
}

function TabButton({ children, onPress }: any) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={null}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 4,
      }}
    >
      {children}
    </Pressable>
  );
}

export default function HomeLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/(auth)/sign-in" />;

  // On desktop browsers, cap the tab bar width & center it like Instagram
  const isWebDesktop = Platform.OS === "web";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "shift",
        tabBarActiveTintColor: "#171717",
        tabBarInactiveTintColor: "#9a9a9a",
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", marginTop: 0 },
        tabBarIconStyle: { height: 28, marginTop: 0 },
        tabBarItemStyle: { paddingVertical: 4 },
        tabBarStyle: {
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
          borderTopColor: "#eeeeee",
          backgroundColor: "#ffffff",
          // Center the tab bar on wide screens (Instagram-style)
          ...(isWebDesktop
            ? {
                maxWidth: 640,
                marginHorizontal: "auto",
                borderLeftColor: "#eeeeee",
                borderRightColor: "#eeeeee",
              }
            : {}),
        },
        tabBarButton: (props) => <TabButton {...props} />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon name="home-outline" color={String(color)} size={size} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Explore",
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon name="search-outline" color={String(color)} size={size} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon name="calendar-outline" color={String(color)} size={size} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon name="person-outline" color={String(color)} size={size} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
