import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle
} from "react-native";

import { AppText } from "@/components/ui";
import { fontFamily } from "@/theme";

type Variant = "ghost" | "primary" | "secondary";

type GetStartedButtonProps = Readonly<{
  accessibilityHint?: string;
  disabled?: boolean;
  label: string;
  loading?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  variant?: Variant;
}>;

const PRIMARY_GRADIENT = ["#00D9A3", "#65F4D4", "#CAFFF1"] as const;

/** The prototype's buttons for the welcome and sign-up screens. */
export function GetStartedButton({
  accessibilityHint,
  disabled = false,
  label,
  loading = false,
  onPress,
  style,
  testID,
  variant = "primary"
}: GetStartedButtonProps) {
  const inactive = disabled || loading;
  const isPrimary = variant === "primary";

  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        isPrimary && disabled ? styles.primaryDisabled : null,
        pressed && !inactive ? styles.pressed : null,
        style
      ]}
      testID={testID}
    >
      {isPrimary && !disabled ? (
        <LinearGradient
          colors={PRIMARY_GRADIENT}
          end={{ x: 1, y: 0.8 }}
          locations={[0, 0.48, 1]}
          start={{ x: 0, y: 0.2 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator color={isPrimary ? "#001B14" : "#EAEAEA"} />
      ) : (
        <AppText
          style={[
            styles.label,
            variant === "ghost" ? styles.ghostLabel : null,
            isPrimary ? (disabled ? styles.disabledLabel : styles.primaryLabel) : null
          ]}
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
    paddingHorizontal: 20
  },
  disabledLabel: {
    color: "#696969"
  },
  ghost: {
    minHeight: 44
  },
  ghostLabel: {
    color: "#EAEAEA",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 15
  },
  label: {
    color: "#EAEAEA",
    fontFamily: fontFamily.primary.bold,
    fontSize: 16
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
    backgroundColor: "#292929",
    boxShadow: "none"
  },
  primaryLabel: {
    color: "#001B14"
  },
  secondary: {
    backgroundColor: "#292929",
    borderRadius: 999,
    minHeight: 52
  }
});
