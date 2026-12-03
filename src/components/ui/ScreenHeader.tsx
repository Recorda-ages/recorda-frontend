import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fontFamily, spacing } from "@/theme";

import { AppText } from "./Text";

type ScreenHeaderProps = Readonly<{
  /** Screen reader label of the back button, e.g. "Voltar". */
  backLabel?: string;
  backTestID?: string;
  /**
   * Adds the top safe area inset. Leave it off when the screen already sits in a
   * SafeAreaView with the top edge, or the inset is applied twice.
   */
  insetTop?: boolean;
  /** Leave out on a tab's root screen: there is nothing to go back to. */
  onBack?: () => void;
  /** Action on the right side (menu, share, close). The slot keeps the title centered. */
  right?: ReactNode;
  testID?: string;
  title: string;
}>;

export const SCREEN_HEADER_HEIGHT = 56;
const SIDE_SLOT_WIDTH = 44;

/**
 * Standard header of an inner screen (FIX-06): back button with a 44pt touch target, title
 * centered between two equal side slots, and an optional right action.
 */
export function ScreenHeader({
  backLabel,
  backTestID,
  insetTop = false,
  onBack,
  right,
  testID,
  title
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, insetTop && { paddingTop: insets.top }]} testID={testID}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable
            accessibilityLabel={backLabel}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onBack}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            testID={backTestID}
          >
            <Icon color={colors.neutrals[100]} size={28} source="chevron-left" />
          </Pressable>
        ) : null}
      </View>
      <AppText accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </AppText>
      <View style={[styles.side, styles.sideRight]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: "center",
    height: SIDE_SLOT_WIDTH,
    justifyContent: "center",
    width: SIDE_SLOT_WIDTH
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: SCREEN_HEADER_HEIGHT,
    paddingHorizontal: spacing[2]
  },
  pressed: {
    opacity: 0.72
  },
  side: {
    justifyContent: "center",
    minHeight: SIDE_SLOT_WIDTH,
    width: SIDE_SLOT_WIDTH
  },
  sideRight: {
    alignItems: "flex-end"
  },
  title: {
    color: colors.neutrals[100],
    flex: 1,
    fontFamily: fontFamily.primary.bold,
    fontSize: 20,
    textAlign: "center"
  }
});
