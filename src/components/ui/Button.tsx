import { LinearGradient } from "expo-linear-gradient";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

import { fontFamily, semanticColors, radius, spacing } from "@/theme";

import { AppText } from "./Text";

type ButtonVariant = "primary" | "secondary";

type ButtonProps = Omit<PressableProps, "children"> & {
  label: string;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  variant?: ButtonVariant;
};

/** The main action's gloss, the same on every screen: green to mint. */
export const PRIMARY_BUTTON_GRADIENT = ["#00D9A3", "#65F4D4", "#CAFFF1"] as const;
const PRIMARY_LABEL_COLOR = "#001B14";
const DISABLED_BACKGROUND = "#292929";
const DISABLED_LABEL_COLOR = "#696969";

/**
 * The app's button. "primary" is the main action of a screen and looks the same everywhere,
 * as on the welcome and sign-in screens: the green gloss, dark bold label, 52pt tall.
 * Disabled, it turns flat grey. "secondary" is the outlined alternative.
 */
export function Button({
  disabled = false,
  label,
  loading = false,
  style,
  variant = "primary",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const isPrimary = variant === "primary";

  return (
    <Pressable
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: isDisabled }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.secondary,
        isPrimary && disabled ? styles.primaryDisabled : undefined,
        !isPrimary && isDisabled ? styles.disabled : undefined,
        pressed && !isDisabled ? styles.pressed : undefined,
        style
      ]}
      {...props}
    >
      {isPrimary && !disabled ? (
        <LinearGradient
          colors={PRIMARY_BUTTON_GRADIENT}
          end={{ x: 1, y: 0.8 }}
          locations={[0, 0.48, 1]}
          pointerEvents="none"
          start={{ x: 0, y: 0.2 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator
          color={isPrimary ? PRIMARY_LABEL_COLOR : semanticColors.actionPrimary}
        />
      ) : (
        <AppText
          numberOfLines={2}
          style={
            isPrimary
              ? [styles.primaryLabel, disabled && styles.primaryLabelDisabled]
              : styles.secondaryLabel
          }
          variant="buttonLarge"
        >
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    paddingHorizontal: spacing[5]
  },
  disabled: {
    opacity: 0.56
  },
  pressed: {
    opacity: 0.85
  },
  primary: {
    borderRadius: 16,
    boxShadow: "0 4px 18px rgba(0, 226, 169, 0.13)",
    minHeight: 52
  },
  primaryDisabled: {
    backgroundColor: DISABLED_BACKGROUND,
    boxShadow: "none"
  },
  primaryLabel: {
    color: PRIMARY_LABEL_COLOR,
    fontFamily: fontFamily.primary.bold,
    fontSize: 16,
    textAlign: "center"
  },
  primaryLabelDisabled: {
    color: DISABLED_LABEL_COLOR
  },
  secondary: {
    backgroundColor: semanticColors.background,
    borderColor: semanticColors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 48,
    paddingVertical: spacing[3]
  },
  secondaryLabel: {
    color: semanticColors.textPrimary
  }
});
