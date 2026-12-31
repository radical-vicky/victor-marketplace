import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";

export function SkeletonBlock({
  width,
  height,
  borderRadius = 8,
  style,
}: {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: any;
}) {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.75],
  });

  return (
    <Animated.View
      style={[
        {
          width: width ?? "100%",
          height,
          borderRadius,
          backgroundColor: "#e5e5e5",
          opacity,
        },
        style,
      ]}
    />
  );
}

export function PostSkeleton() {
  return (
    <View className="mb-7">
      {/* Header */}
      <View className="flex-row items-center px-5 py-3">
        <SkeletonBlock width={42} height={42} borderRadius={21} />
        <View className="ml-3 flex-1 gap-1.5">
          <SkeletonBlock width={140} height={12} />
          <SkeletonBlock width={90} height={10} />
        </View>
      </View>
      {/* Image */}
      <SkeletonBlock height={360} borderRadius={0} />
      {/* Caption */}
      <View className="gap-2 px-5 pt-3">
        <SkeletonBlock width={180} height={14} />
        <SkeletonBlock width="90%" height={10} />
        <SkeletonBlock width="70%" height={10} />
      </View>
    </View>
  );
}

export function TileSkeleton({ size }: { size: number }) {
  return (
    <View style={{ width: size, marginBottom: 10 }}>
      <SkeletonBlock width={size} height={size} borderRadius={16} />
      <SkeletonBlock width="80%" height={10} style={{ marginTop: 8 }} />
      <SkeletonBlock width="50%" height={10} style={{ marginTop: 4 }} />
    </View>
  );
}
