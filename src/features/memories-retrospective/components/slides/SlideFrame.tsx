import type { PropsWithChildren, ReactNode } from "react";
import { Animated, StyleSheet } from "react-native";

import { AppText } from "@/components/ui";
import { baseColors, colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

import { riseStyle, useEntrance } from "./useEntrance";

type SlideFrameProps = PropsWithChildren<
  Readonly<{
    eyebrow: string;
    /** Shown between the title and the subtitle, larger than both (a number, say). */
    feature?: ReactNode;
    subtitle?: string;
    title?: string;
  }>
>;

/** Cabeçalho comum dos slides: rótulo verde, título grande e subtítulo, entrando em ordem. */
export function SlideFrame({ children, eyebrow, feature, subtitle, title }: SlideFrameProps) {
  const entrance = useEntrance(4);

  return (
    <Animated.View style={styles.frame}>
      <Animated.View style={riseStyle(entrance(0))}>
        <AppText style={styles.eyebrow} variant="buttonSmall">
          {eyebrow}
        </AppText>
      </Animated.View>
      {title ? (
        <Animated.View style={riseStyle(entrance(1))}>
          {/* A long artist name shrinks to two lines instead of pushing the slide down. */}
          <AppText adjustsFontSizeToFit numberOfLines={2} style={styles.title} variant="headline2">
            {title}
          </AppText>
        </Animated.View>
      ) : null}
      {feature}
      {subtitle ? (
        <Animated.View style={riseStyle(entrance(2))}>
          <AppText style={styles.subtitle} variant="body1">
            {subtitle}
          </AppText>
        </Animated.View>
      ) : null}
      {children ? (
        <Animated.View style={[styles.body, riseStyle(entrance(3), 6)]}>{children}</Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** Estilos comuns: a lista de faixas (rankings) e os números. */
export const slideStyles = StyleSheet.create({
  card: {
    backgroundColor: withOpacity(baseColors.white, 0.06),
    borderColor: withOpacity(colors.primary[500], 0.5),
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing[4]
  },
  muted: {
    color: colors.neutrals[300]
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing[3]
  },
  value: {
    color: colors.primary[500]
  },
  white: {
    color: baseColors.white
  }
});

const styles = StyleSheet.create({
  body: {
    gap: spacing[3],
    marginTop: spacing[6]
  },
  eyebrow: {
    color: colors.primary[500],
    letterSpacing: 2.5,
    textTransform: "uppercase"
  },
  frame: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: spacing[10],
    paddingHorizontal: spacing[6]
  },
  subtitle: {
    color: colors.neutrals[300],
    marginTop: spacing[2],
    maxWidth: 280
  },
  title: {
    color: baseColors.white,
    fontFamily: fontFamily.primary.extraBold,
    marginTop: spacing[2]
  }
});
