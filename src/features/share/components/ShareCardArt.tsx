import { LinearGradient } from "expo-linear-gradient";
import { Image, type ImageSource } from "expo-image";
import type { VideoThumbnail } from "expo-video";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Image as RNImage,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle
} from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { baseColors, fontFamily, withOpacity } from "@/theme";
import { deezerImageAtSize } from "@/utils/deezerImage";

import {
  BACKGROUND_COLORS,
  CARD_BASE_H,
  CARD_BASE_W,
  PHOTO_ASPECT,
  isLightBackground,
  type ShareCardBackgroundId,
  type ShareCardStyleId
} from "./shareCardDesigns";

export type ShareCardMediaSource = string | ImageSource | VideoThumbnail;

type ShareCardArtProps = {
  artistName: string;
  background: ShareCardBackgroundId;
  /** Shown only when present and `showCaption` is on. */
  caption?: string | null;
  coverUrl: string | null;
  design: ShareCardStyleId;
  loading?: boolean;
  mediaSource: ShareCardMediaSource | null;
  /** Fires once the album cover has loaded or failed, so the export can wait for it. */
  onCoverSettled?: () => void;
  /** Card points per design point: the card is CARD_BASE_W × CARD_BASE_H times this. */
  scale: number;
  showCaption: boolean;
  songTitle: string;
  testIDs?: { cover?: string; media?: string; photo?: string; progress?: string };
};

const GLOW_SOURCE = require("@/assets/images/glow.png");
const INK = "#141414";

/** The share card, drawn at any scale: the preview and the 1080×1920 export use it alike. */
export function ShareCardArt({
  artistName,
  background,
  caption,
  coverUrl,
  design,
  loading = false,
  mediaSource,
  onCoverSettled,
  scale,
  showCaption,
  songTitle,
  testIDs = {}
}: ShareCardArtProps) {
  const { t } = useTranslation();
  const s = (value: number) => value * scale;
  const text = showCaption ? caption?.trim() : "";

  const photo = (style: ViewStyle, overlay = true) => (
    <View style={[style, { overflow: "hidden" }]} testID={testIDs.media}>
      {mediaSource ? (
        <Image
          contentFit="cover"
          source={mediaSource}
          style={StyleSheet.absoluteFill}
          testID={testIDs.photo}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.photoFallback]} />
      )}
      {overlay ? (
        <LinearGradient
          colors={[withOpacity(baseColors.black, 0), withOpacity(baseColors.black, 0.75)]}
          locations={[0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator
          color={baseColors.white}
          style={styles.progress}
          testID={testIDs.progress}
        />
      ) : null}
    </View>
  );

  // The 250 px Deezer cover would be blurry on the 1080 x 1920 export.
  const largeCover = deezerImageAtSize(coverUrl);
  const cover = (size: number, radius: number) =>
    coverUrl ? (
      <RNImage
        onError={onCoverSettled}
        onLoad={onCoverSettled}
        resizeMode="cover"
        source={{ uri: largeCover ?? undefined }}
        style={{ borderRadius: s(radius), height: s(size), width: s(size) }}
        testID={testIDs.cover}
      />
    ) : (
      <View
        style={[styles.coverFallback, { borderRadius: s(radius), height: s(size), width: s(size) }]}
      >
        <Icon color={baseColors.white} size={s(size * 0.55)} source="music-note" />
      </View>
    );

  const wordmark = (style: StyleProp<TextStyle>) => (
    <AppText style={[styles.wordmark, { fontSize: s(13) }, style]}>{t("shareCard.logo")}</AppText>
  );

  const backdrop =
    background === "photo" || background === "album" ? (
      <>
        {(background === "album" ? coverUrl : mediaSource) ? (
          <Image
            blurRadius={s(22)}
            contentFit="cover"
            source={background === "album" ? largeCover : mediaSource}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={[StyleSheet.absoluteFill, styles.photoBackdropShade]} />
      </>
    ) : (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: BACKGROUND_COLORS[background] }]} />
    );

  const frame = { height: s(CARD_BASE_H), overflow: "hidden" as const, width: s(CARD_BASE_W) };

  if (design === "blur") {
    const inner = CARD_BASE_W - 2 * 32 - 2 * 12;
    return (
      <View style={[frame, styles.center]}>
        {backdrop}
        <View
          style={[
            styles.glassCard,
            background !== "photo" && styles.solidCard,
            { borderRadius: s(16), borderWidth: s(1), padding: s(12), width: s(CARD_BASE_W - 64) }
          ]}
        >
          {photo(
            { borderRadius: s(8), height: s(inner / PHOTO_ASPECT.blur), width: s(inner) },
            false
          )}
          <View style={[styles.row, { gap: s(10), marginTop: s(12) }]}>
            {cover(36, 4)}
            <View style={styles.flex}>
              <AppText numberOfLines={1} style={[styles.title, { fontSize: s(15) }]}>
                {songTitle}
              </AppText>
              <AppText numberOfLines={1} style={[styles.artist, { fontSize: s(11) }]}>
                {artistName}
              </AppText>
            </View>
          </View>
          {text ? (
            <AppText
              numberOfLines={2}
              style={[styles.caption, { fontSize: s(11), lineHeight: s(15), marginTop: s(10) }]}
            >
              {text}
            </AppText>
          ) : null}
          {wordmark({ marginTop: s(12) })}
        </View>
      </View>
    );
  }

  if (design === "glow") {
    const width = CARD_BASE_W - 2 * 22;
    const height = width / PHOTO_ASPECT.glow;
    const top = (CARD_BASE_H - height) / 2;
    return (
      <View style={frame}>
        {backdrop}
        <RNImage
          resizeMode="contain"
          source={GLOW_SOURCE}
          style={{
            height: s(460),
            left: s((CARD_BASE_W - 460) / 2),
            opacity: isLightBackground(background) ? 0.45 : 0.8,
            position: "absolute",
            top: s(top + height - 260)
          }}
        />
        <View
          style={[
            styles.shadow,
            {
              borderRadius: s(16),
              height: s(height),
              left: s(22),
              position: "absolute",
              shadowOffset: { height: s(14), width: 0 },
              shadowRadius: s(22),
              top: s(top),
              width: s(width)
            }
          ]}
        >
          {photo({ borderRadius: s(16), flex: 1 })}
          <View
            style={[
              styles.chip,
              { borderRadius: s(10), gap: s(8), left: s(10), padding: s(6), top: s(10) }
            ]}
          >
            {cover(28, 5)}
            <View style={{ maxWidth: s(width - 80) }}>
              <AppText numberOfLines={1} style={[styles.title, { fontSize: s(11) }]}>
                {songTitle}
              </AppText>
              <AppText numberOfLines={1} style={[styles.artist, { fontSize: s(9) }]}>
                {artistName}
              </AppText>
            </View>
          </View>
          {text ? (
            <AppText
              numberOfLines={3}
              style={[
                styles.headline,
                {
                  bottom: s(42),
                  fontSize: s(19),
                  left: s(14),
                  lineHeight: s(22),
                  right: s(14),
                  textShadowRadius: s(8)
                }
              ]}
            >
              {text}
            </AppText>
          ) : null}
          {wordmark([styles.absolute, { bottom: s(14), left: s(14) }])}
        </View>
      </View>
    );
  }

  // Disc: the photo, tilted, with the record sliding out from behind it.
  const photoW = 158;
  const photoH = photoW / PHOTO_ASPECT.disc;
  // Slides past the right edge, like a record half out of its sleeve.
  const discSize = 184;
  const ink = isLightBackground(background) ? INK : baseColors.white;
  return (
    <View style={frame}>
      {backdrop}
      <View
        style={[
          styles.disc,
          styles.shadow,
          {
            borderRadius: s(discSize / 2),
            height: s(discSize),
            left: s(118),
            shadowOffset: { height: s(8), width: 0 },
            shadowRadius: s(16),
            top: s(86),
            width: s(discSize)
          }
        ]}
      >
        {[160, 140, 120, 100].map((ring) => (
          <View
            key={ring}
            style={[
              styles.groove,
              { borderRadius: s(ring / 2), borderWidth: s(1), height: s(ring), width: s(ring) }
            ]}
          />
        ))}
        {cover(74, 37)}
        <View style={[styles.spindle, { borderRadius: s(4), height: s(8), width: s(8) }]} />
      </View>
      <View
        style={[
          styles.shadow,
          styles.absolute,
          {
            borderRadius: s(10),
            left: s(26),
            shadowOffset: { height: s(12), width: 0 },
            shadowRadius: s(20),
            top: s(70),
            transform: [{ rotate: "-4deg" }]
          }
        ]}
      >
        {photo({ borderRadius: s(10), height: s(photoH), width: s(photoW) }, false)}
      </View>
      <View style={[styles.absolute, { left: s(24), right: s(24), top: s(328) }]}>
        <AppText numberOfLines={2} style={[styles.title, { color: ink, fontSize: s(20) }]}>
          {songTitle}
        </AppText>
        <AppText numberOfLines={1} style={[styles.artist, { color: ink, fontSize: s(12) }]}>
          {artistName}
        </AppText>
        {text ? (
          <AppText
            numberOfLines={2}
            style={[
              styles.caption,
              { color: ink, fontSize: s(12), lineHeight: s(16), marginTop: s(10) }
            ]}
          >
            {text}
          </AppText>
        ) : null}
      </View>
      {wordmark([styles.absolute, { bottom: s(20), color: ink, left: s(24) }])}
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: "absolute" },
  artist: {
    color: withOpacity(baseColors.white, 0.75),
    fontFamily: fontFamily.primary.regular
  },
  caption: {
    color: withOpacity(baseColors.white, 0.9),
    fontFamily: fontFamily.primary.regular
  },
  center: { alignItems: "center", justifyContent: "center" },
  chip: {
    alignItems: "center",
    backgroundColor: withOpacity(baseColors.black, 0.5),
    flexDirection: "row",
    position: "absolute"
  },
  disc: {
    alignItems: "center",
    backgroundColor: "#111111",
    justifyContent: "center",
    position: "absolute"
  },
  groove: { borderColor: withOpacity(baseColors.white, 0.07), position: "absolute" },
  spindle: { backgroundColor: "#111111", position: "absolute" },
  coverFallback: {
    alignItems: "center",
    backgroundColor: withOpacity(baseColors.black, 0.35),
    justifyContent: "center"
  },
  flex: { flex: 1 },
  // Over a flat color, glass reads as a muddy gray: the card turns nearly opaque instead.
  solidCard: { backgroundColor: withOpacity(INK, 0.92) },
  glassCard: {
    backgroundColor: withOpacity(baseColors.black, 0.45),
    borderColor: withOpacity(baseColors.white, 0.14)
  },
  headline: {
    color: baseColors.white,
    fontFamily: fontFamily.display.bold,
    position: "absolute",
    textShadowColor: withOpacity(baseColors.black, 0.6)
  },
  photoBackdropShade: { backgroundColor: withOpacity(baseColors.black, 0.4) },
  photoFallback: { backgroundColor: withOpacity(baseColors.black, 0.35) },
  progress: { alignSelf: "center", position: "absolute", top: "45%" },
  row: { alignItems: "center", flexDirection: "row" },
  shadow: {
    elevation: 16,
    shadowColor: baseColors.black,
    shadowOpacity: 0.5
  },
  title: { color: baseColors.white, fontFamily: fontFamily.display.bold },
  wordmark: {
    color: baseColors.white,
    fontFamily: fontFamily.display.boldItalic,
    letterSpacing: -0.2
  }
});
