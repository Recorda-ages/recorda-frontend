import { Image } from "expo-image";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { baseColors, colors, radius, spacing, withOpacity } from "@/theme";

import { useFeedAudioActions, useFeedAudioMuted } from "../state/FeedAudioContext";

type RecordaSoundControlProps = Readonly<{
  hasPreview: boolean;
  recordaId: string;
  coverUrl?: string | null;
  /** "disc" is the Feed's artwork control; the other variants remain for detail views. */
  variant?: "disc" | "inline" | "overlay";
}>;

/**
 * Botão de silenciar/reativar sobre a mídia (US16).
 *
 * Quando a Recorda não tem prévia, ocupa o mesmo espaço com um indicador
 * apagado e sem toque — é o Fallback Visual. Mantê-lo no mesmo lugar evita
 * que a interface dance entre um card e outro durante o scroll.
 */
export function RecordaSoundControl({
  coverUrl,
  hasPreview,
  recordaId,
  variant = "overlay"
}: RecordaSoundControlProps) {
  const { t } = useTranslation();
  const isMuted = useFeedAudioMuted();
  const { toggleMuted } = useFeedAudioActions();
  const [discRotation] = useState(() => new Animated.Value(0));
  const rotate = discRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"]
  });

  useEffect(() => {
    if (variant !== "disc" || !hasPreview) return;

    const animation = Animated.loop(
      Animated.timing(discRotation, {
        duration: 7000,
        easing: Easing.linear,
        toValue: 1,
        useNativeDriver: true
      })
    );
    animation.start();
    return () => animation.stop();
  }, [discRotation, hasPreview, variant]);

  const controlStyle =
    variant === "inline" ? styles.inline : variant === "disc" ? styles.discControl : styles.control;
  const discContent = (soundIcon: ReactNode) =>
    variant === "disc" ? (
      <View>
        <Animated.View style={[styles.disc, { transform: [{ rotate }] }]}>
          {coverUrl ? (
            <Image contentFit="cover" source={{ uri: coverUrl }} style={styles.discCover} />
          ) : (
            <Icon color={colors.neutrals[300]} size={14} source="music-note" />
          )}
        </Animated.View>
        <View pointerEvents="none" style={styles.soundBadge}>
          {soundIcon}
        </View>
      </View>
    ) : null;

  if (!hasPreview) {
    return (
      <View
        accessibilityLabel={t("feed.sound.unavailable")}
        accessibilityRole="image"
        style={[controlStyle, styles.unavailable]}
        testID={`recorda-sound-unavailable-${recordaId}`}
      >
        {discContent(
          <Icon color={withOpacity(colors.neutrals[100], 0.82)} size={13} source="music-note-off" />
        ) ?? <Icon color={colors.neutrals[400]} size={18} source="music-note-off" />}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={isMuted ? t("feed.sound.unmute") : t("feed.sound.mute")}
      accessibilityRole="button"
      accessibilityState={{ selected: isMuted }}
      hitSlop={8}
      onPress={toggleMuted}
      style={[controlStyle, variant === "disc" && isMuted && styles.discControlMuted]}
      testID={`recorda-sound-toggle-${recordaId}`}
    >
      {discContent(
        <Icon
          color={withOpacity(colors.neutrals[100], 0.82)}
          size={13}
          source={isMuted ? "volume-off" : "volume-high"}
        />
      ) ?? (
        <Icon
          color={variant === "inline" ? "#C6D8CE" : colors.neutrals[100]}
          size={18}
          source={isMuted ? "volume-off" : "volume-high"}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  control: {
    alignItems: "center",
    backgroundColor: withOpacity(baseColors.black, 0.55),
    borderRadius: radius.full,
    bottom: spacing[3],
    height: 32,
    justifyContent: "center",
    position: "absolute",
    right: spacing[3],
    width: 32
  },
  disc: {
    alignItems: "center",
    backgroundColor: "#121212",
    borderRadius: 15,
    height: 30,
    justifyContent: "center",
    width: 30
  },
  discControl: {
    alignItems: "center",
    backgroundColor: withOpacity("#03100C", 0.82),
    borderColor: colors.primary[500],
    borderRadius: 23,
    borderWidth: 1.5,
    bottom: spacing[3],
    height: 46,
    justifyContent: "center",
    position: "absolute",
    right: spacing[3],
    shadowColor: baseColors.black,
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    width: 46
  },
  discControlMuted: {
    borderColor: withOpacity(colors.primary[500], 0.42),
    opacity: 0.82
  },
  discCover: {
    borderRadius: 7.5,
    height: 15,
    width: 15
  },
  soundBadge: {
    alignItems: "center",
    backgroundColor: withOpacity(baseColors.black, 0.42),
    borderRadius: 10,
    height: 20,
    justifyContent: "center",
    left: 5,
    position: "absolute",
    top: 5,
    width: 20
  },
  inline: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44
  },
  unavailable: {
    backgroundColor: withOpacity(baseColors.black, 0.35)
  }
});
