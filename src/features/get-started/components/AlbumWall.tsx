import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";

const COVER_SIZE = 192;
const GAP = 10;
const COLUMNS = 3;
const PER_COLUMN = 6;
const LOOP_MS = 60_000;

/**
 * The welcome screen's moving wall of album covers: three columns, tilted, scrolling up in
 * a slow loop (still when the system asks for reduced motion). Decorative only.
 */
export function AlbumWall({ covers }: Readonly<{ covers: string[] }>) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (covers.length === 0) return undefined;
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        loop = Animated.loop(
          Animated.timing(progress, {
            duration: LOOP_MS,
            easing: Easing.linear,
            toValue: 1,
            useNativeDriver: true
          })
        );
        loop.start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [covers.length, progress]);

  if (covers.length === 0) return null;

  // Each column holds its covers twice, so moving it up by one set loops seamlessly.
  const setHeight = PER_COLUMN * (COVER_SIZE + GAP);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -setHeight] });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.wall}
      testID="welcome-album-wall"
    >
      {Array.from({ length: COLUMNS }, (_, column) => {
        const items = Array.from(
          { length: PER_COLUMN },
          (_, row) => covers[(column * PER_COLUMN + row) % covers.length]
        );
        return (
          <Animated.View
            key={column}
            style={[
              styles.column,
              { marginTop: column === 1 ? -COVER_SIZE / 2 : 0, transform: [{ translateY }] }
            ]}
          >
            {[...items, ...items].map((uri, index) => (
              <Image key={index} source={uri} style={styles.cover} />
            ))}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    gap: GAP
  },
  cover: {
    borderRadius: 10,
    height: COVER_SIZE,
    width: COVER_SIZE
  },
  wall: {
    flexDirection: "row",
    gap: GAP,
    left: -120,
    opacity: 0.6,
    position: "absolute",
    top: -80,
    transform: [{ rotate: "-8deg" }]
  }
});
