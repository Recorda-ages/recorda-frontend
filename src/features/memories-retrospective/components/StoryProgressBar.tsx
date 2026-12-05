import { useMemo } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { baseColors, colors, radius, spacing, withOpacity } from "@/theme";

type StoryProgressBarProps = Readonly<{
  activeIndex: number;
  count: number;
  /**
   * Onde a história está: o índice do slide ativo mais quanto dele já passou (2,5 = metade
   * do terceiro). Um único valor move todas as barras, então elas nunca discordam entre si.
   */
  position: Animated.Value;
}>;

/** Barras do topo: as anteriores cheias, a ativa enchendo com o tempo, as seguintes vazias. */
export function StoryProgressBar({ activeIndex, count, position }: StoryProgressBarProps) {
  // Cada barra recebe sempre a mesma escala animada, nunca um valor fixo no lugar: trocar
  // um estilo animado por um estático deixava no aparelho uma barra presa no valor antigo.
  const scales = useMemo(
    () =>
      Array.from({ length: count }, (_, index) =>
        position.interpolate({
          extrapolate: "clamp",
          inputRange: [index, index + 1],
          outputRange: [0, 1]
        })
      ),
    [count, position]
  );

  return (
    <View style={styles.row} testID="story-progress-bar">
      {scales.map((scaleX, index) => (
        <View
          accessibilityState={{ selected: index === activeIndex }}
          key={index}
          style={styles.track}
          testID={`story-progress-segment-${index}`}
        >
          <Animated.View
            style={[styles.fill, { transform: [{ scaleX }] }]}
            testID={`story-progress-fill-${index}`}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    backgroundColor: colors.primary[500],
    height: "100%",
    transformOrigin: "left",
    width: "100%"
  },
  row: {
    flexDirection: "row",
    gap: spacing[1]
  },
  track: {
    backgroundColor: withOpacity(baseColors.white, 0.25),
    borderRadius: radius.full,
    flex: 1,
    height: 3,
    overflow: "hidden"
  }
});
