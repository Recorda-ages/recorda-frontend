import { StatusBar } from "expo-status-bar";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontFamily, spacing, withOpacity } from "@/theme";

import { AppText } from "./Text";

type PermissionRequestViewProps = Readonly<{
  /** Icon names from the app's icon set, shown side by side above the title. */
  icons: readonly string[];
  message: string;
  onPrimary: () => void;
  onSecondary?: () => void;
  primaryLabel: string;
  secondaryLabel?: string;
  testID?: string;
  title: string;
}>;

/**
 * Full-screen request for a device permission, in the app's dark style (FIX-02). The caller
 * picks the copy and the primary action: ask the system, or open the settings once the
 * permission was denied for good (FIX-05).
 */
export function PermissionRequestView({
  icons,
  message,
  onPrimary,
  onSecondary,
  primaryLabel,
  secondaryLabel,
  testID,
  title
}: PermissionRequestViewProps) {
  return (
    <View style={styles.screen} testID={testID}>
      <StatusBar style="light" />
      <Image
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        resizeMode="contain"
        source={require("@/assets/images/glow.png")}
        style={styles.glow}
      />
      <SafeAreaView edges={["top", "bottom"]} style={styles.content}>
        <View style={styles.body}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.icons}
          >
            {icons.map((icon) => (
              <View key={icon} style={styles.iconBadge}>
                <Icon color={colors.primary[500]} size={36} source={icon} />
              </View>
            ))}
          </View>
          <AppText accessibilityRole="header" style={styles.title}>
            {title}
          </AppText>
          <AppText style={styles.message}>{message}</AppText>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityLabel={primaryLabel}
            accessibilityRole="button"
            onPress={onPrimary}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
            testID={testID ? `${testID}-primary` : undefined}
          >
            <AppText style={styles.primaryLabel} variant="buttonLarge">
              {primaryLabel}
            </AppText>
          </Pressable>
          {secondaryLabel && onSecondary ? (
            <Pressable
              accessibilityLabel={secondaryLabel}
              accessibilityRole="button"
              hitSlop={8}
              onPress={onSecondary}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
              testID={testID ? `${testID}-secondary` : undefined}
            >
              <AppText style={styles.secondaryLabel} variant="buttonLarge">
                {secondaryLabel}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

const ICON_BADGE_SIZE = 72;

const styles = StyleSheet.create({
  actions: {
    gap: spacing[2],
    paddingBottom: spacing[6],
    paddingHorizontal: spacing[6]
  },
  body: {
    alignItems: "center",
    flex: 1,
    gap: spacing[4],
    justifyContent: "center",
    paddingHorizontal: spacing[8]
  },
  content: {
    flex: 1
  },
  glow: {
    alignSelf: "center",
    height: 560,
    opacity: 0.5,
    pointerEvents: "none",
    position: "absolute",
    top: "12%",
    width: 560
  },
  iconBadge: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.08),
    borderColor: withOpacity(colors.primary[500], 0.35),
    borderRadius: ICON_BADGE_SIZE / 2,
    borderWidth: 1,
    height: ICON_BADGE_SIZE,
    justifyContent: "center",
    width: ICON_BADGE_SIZE
  },
  icons: {
    flexDirection: "row",
    gap: spacing[3],
    marginBottom: spacing[2]
  },
  message: {
    color: colors.neutrals[300],
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center"
  },
  pressed: {
    opacity: 0.82
  },
  primary: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: 28,
    justifyContent: "center",
    minHeight: 56
  },
  primaryLabel: {
    color: colors.neutrals[900],
    fontFamily: fontFamily.primary.bold
  },
  screen: {
    backgroundColor: colors.neutrals[900],
    flex: 1
  },
  secondary: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48
  },
  secondaryLabel: {
    color: colors.neutrals[200]
  },
  title: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.display.bold,
    fontSize: 26,
    lineHeight: 32,
    textAlign: "center"
  }
});
