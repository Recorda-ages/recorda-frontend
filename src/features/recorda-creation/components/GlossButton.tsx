import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle
} from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

/** The redesign's primary gloss: green to mint. */
const GLOSS = ["#00D9A3", "#65F4D4", "#CAFFF1"] as const;

type GlossButtonProps = Readonly<{
  accessibilityLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  height?: number;
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  trailing?: ReactNode;
}>;

/** Primary action of the creation flow, with the redesign's green gloss. */
export function GlossButton({
  accessibilityLabel,
  busy = false,
  disabled = false,
  height = 54,
  label,
  onPress,
  style,
  testID,
  trailing
}: GlossButtonProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.shadow, style, pressed && styles.pressed]}
      testID={testID}
    >
      <LinearGradient
        colors={GLOSS}
        end={{ x: 1, y: 0.8 }}
        start={{ x: 0, y: 0.2 }}
        style={[styles.button, { height }, (disabled || busy) && styles.disabled]}
      >
        {busy ? (
          <ActivityIndicator color={INK} />
        ) : (
          <>
            <AppText style={styles.label}>{label}</AppText>
            {trailing}
          </>
        )}
      </LinearGradient>
    </Pressable>
  );
}

/** Text and icons on the gloss. */
export const INK = "#001B14";

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: 16,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 22
  },
  disabled: {
    opacity: 0.6
  },
  label: {
    color: INK,
    fontFamily: fontFamily.primary.bold,
    fontSize: 16,
    letterSpacing: -0.16
  },
  pressed: {
    transform: [{ scale: 0.98 }]
  },
  shadow: {
    borderRadius: 16,
    shadowColor: colors.primary[500],
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.13,
    shadowRadius: 9
  }
});
