import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { colors, fontFamily, withOpacity } from "@/theme";

import { GlossButton } from "./GlossButton";

type CameraPermissionPanelProps = Readonly<{
  /** Denied for good: the system dialog no longer shows, only the settings can help. */
  blocked: boolean;
  onNotNow: () => void;
  onPrimary: () => void;
}>;

/** Asks for the camera and microphone inside the camera frame itself (FIX-02 and FIX-05). */
export function CameraPermissionPanel({
  blocked,
  onNotNow,
  onPrimary
}: CameraPermissionPanelProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.panel} testID="camera-permission">
      <LinearGradient
        colors={[withOpacity(colors.primary[500], 0.16), "transparent"]}
        end={{ x: 0.5, y: 0.7 }}
        pointerEvents="none"
        start={{ x: 0.5, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.icon, blocked && styles.iconBlocked]}>
        <Icon
          color={blocked ? colors.error[300] : colors.primary[500]}
          size={28}
          source={blocked ? "lock-outline" : "camera-outline"}
        />
      </View>
      <AppText accessibilityRole="header" style={styles.title}>
        {t(blocked ? "camera.permissionBlockedTitle" : "camera.permissionTitle")}
      </AppText>
      <AppText style={styles.message}>
        {t(blocked ? "camera.permissionBlockedMessage" : "camera.permissionMessage")}
      </AppText>
      <GlossButton
        height={46}
        label={t(blocked ? "camera.openSettings" : "camera.permissionAction")}
        onPress={onPrimary}
        style={styles.primary}
      />
      <Pressable accessibilityRole="button" hitSlop={4} onPress={onNotNow} style={styles.ghost}>
        <AppText style={styles.ghostLabel}>{t("camera.permissionNotNow")}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    minHeight: 40,
    paddingHorizontal: 22
  },
  ghostLabel: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14
  },
  icon: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.12),
    borderRadius: 32.5,
    height: 65,
    justifyContent: "center",
    width: 65
  },
  iconBlocked: {
    backgroundColor: withOpacity(colors.error[300], 0.14)
  },
  message: {
    color: colors.neutrals[300],
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
    textAlign: "center"
  },
  panel: {
    alignItems: "center",
    backgroundColor: "#121212",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 36,
    paddingVertical: 32
  },
  primary: {
    marginTop: 18
  },
  title: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.bold,
    fontSize: 22,
    lineHeight: 26,
    marginTop: 16,
    textAlign: "center"
  }
});
