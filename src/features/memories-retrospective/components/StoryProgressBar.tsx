import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, type LayoutChangeEvent, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily, spacing, withOpacity } from "@/theme";

type StoryProgressBarProps = Readonly<{
  activeIndex: number;
  count: number;
  /**
   * Onde a história está: o índice do slide ativo mais quanto dele já passou (2,5 = metade
   * do terceiro). Um único valor move todas as barras e a agulha, então nunca discordam.
   */
  position: Animated.Value;
}>;

const SEGMENT_GAP = 6;

/**
 * O lado A de um disco: cada slide é uma faixa (A1, A2…) e a agulha corre pelo sulco.
 * As faixas anteriores ficam cheias, a ativa enche com o tempo, as seguintes vazias.
 */
export function StoryProgressBar({ activeIndex, count, position }: StoryProgressBarProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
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
  // A agulha segue o fim do trecho cheio, pulando o vão entre faixas.
  const needle = useMemo(() => {
    const segment = count > 0 ? (width - SEGMENT_GAP * (count - 1)) / count : 0;
    const inputRange: number[] = [];
    const outputRange: number[] = [];
    for (let index = 0; index < count; index++) {
      const start = index * (segment + SEGMENT_GAP);
      inputRange.push(index, index + 1);
      outputRange.push(start, start + segment);
    }
    return count > 0
      ? position.interpolate({ extrapolate: "clamp", inputRange, outputRange })
      : position;
  }, [count, position, width]);

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View style={styles.side}>
      <AppText style={styles.label}>{t("retrospective.side").toUpperCase()}</AppText>
      <View onLayout={onLayout} style={styles.groove}>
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
        {width > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.needle, { transform: [{ translateX: needle }] }]}
            testID="story-progress-needle"
          />
        ) : null}
      </View>
      <AppText style={[styles.label, styles.trackNumber]}>{`A${activeIndex + 1}`}</AppText>
    </View>
  );
}

const paper = "#EDE6D6";

const styles = StyleSheet.create({
  fill: {
    backgroundColor: colors.primary[500],
    height: "100%",
    transformOrigin: "left",
    width: "100%"
  },
  groove: {
    flex: 1,
    height: 14,
    justifyContent: "center"
  },
  label: {
    color: paper,
    fontFamily: fontFamily.primary.bold,
    fontSize: 11,
    letterSpacing: 2,
    opacity: 0.8
  },
  needle: {
    backgroundColor: paper,
    borderRadius: 2,
    height: 14,
    left: -1.5,
    position: "absolute",
    shadowColor: colors.primary[500],
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    top: 0,
    width: 3
  },
  row: {
    flexDirection: "row",
    gap: SEGMENT_GAP
  },
  side: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing[3]
  },
  track: {
    backgroundColor: withOpacity(paper, 0.3),
    borderRadius: 1,
    flex: 1,
    height: 2,
    overflow: "hidden"
  },
  trackNumber: {
    minWidth: 22,
    textAlign: "right"
  }
});
