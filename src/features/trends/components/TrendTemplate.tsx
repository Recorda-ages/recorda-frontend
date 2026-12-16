import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { deezerImageAtSize } from "@/utils/deezerImage";
import { fontFamily } from "@/theme";

import type { TrendKind, TrendLayout, TrendTheme } from "../types";
import { GRID_DIMENSIONS, layoutsFor } from "../utils/layouts";

/** The card is designed at 360x640 and scaled to the width it is shown at. */
const BASE_WIDTH = 360;
const BASE_HEIGHT = 640;
/** The wordmark in every card's invite; a brand name, not copy to translate. */
const BRAND_MARK = "recorda.";

export type TemplateItem = {
  imageUrl: string | null;
  itemType: "ALBUM" | "ARTIST" | "TRACK";
  subtitle: string | null;
  title: string;
} | null;

/** The invite's copy around the wordmark: "Baixe o" recorda. "e faça o seu". */
export type TrendInvite = Readonly<{ after: string; before: string }>;

type TrendTemplateProps = Readonly<{
  /**
   * The line at the bottom of every card ("Baixe o" + the wordmark + "e faça o seu", with the
   * Apple logo), so the app is named on every layout. Defaults to the app's copy.
   */
  invite?: TrendInvite;
  itemCount: number;
  itemType: TrendKind;
  /** One entry per position; null leaves the slot empty (while building). */
  items: TemplateItem[];
  layout: TrendLayout;
  /** Each item's name next to its picture (on by default); off leaves only the pictures. */
  showNames?: boolean;
  theme: TrendTheme;
  title: string;
  width: number;
}>;

type Palette = { muted: string; text: string; titleBox: string; titleBorder?: string };

const PALETTES: Record<TrendTheme, Palette> = {
  COVER: { muted: "rgba(255,255,255,0.72)", text: "#FFFFFF", titleBox: "rgba(10,10,10,0.6)" },
  DARK: {
    muted: "rgba(255,255,255,0.62)",
    text: "#FFFFFF",
    titleBorder: "rgba(255,255,255,0.14)",
    titleBox: "#151515"
  },
  PAPER: { muted: "rgba(20,20,20,0.6)", text: "#141414", titleBox: "#F1EEE7" }
};

/** Height of the card for a given width (9:16). */
export function templateHeight(width: number) {
  return Math.round((width * 16) / 9);
}

/**
 * The 9:16 trend card, the same everywhere (feed, trend page, zoom and editor). It is
 * drawn from data: the theme, the layout and the copy of the items taken when posting.
 */
export const TrendTemplate = memo(function TrendTemplate({
  invite,
  itemCount,
  itemType,
  items,
  layout: requestedLayout,
  showNames = true,
  theme,
  title,
  width
}: TrendTemplateProps) {
  const { t } = useTranslation();
  const inviteCopy = invite ?? {
    after: t("trendExport.inviteAfter"),
    before: t("trendExport.inviteBefore")
  };
  const height = templateHeight(width);
  const scale = width / BASE_WIDTH;
  const valid = layoutsFor(itemCount);
  const layout = valid.includes(requestedLayout) ? requestedLayout : valid[0];
  const palette = PALETTES[theme];
  const slots = Array.from({ length: itemCount }, (_, index) => items[index] ?? null);
  const firstImage = deezerImageAtSize(slots.find((item) => item?.imageUrl)?.imageUrl ?? null);

  return (
    <View
      accessibilityLabel={title}
      style={[styles.frame, { height, width }]}
      testID="trend-template"
    >
      <View
        style={[
          styles.card,
          theme === "PAPER" ? styles.paper : styles.dark,
          {
            // Scaled around its center, then moved so it fills the frame.
            left: (width - BASE_WIDTH) / 2,
            top: (height - BASE_HEIGHT) / 2,
            transform: [{ scale }]
          }
        ]}
      >
        <Background firstImage={firstImage} theme={theme} />
        {layout === "GRID" ? (
          <GridBody
            itemCount={itemCount}
            palette={palette}
            showNames={showNames}
            slots={slots}
            title={title}
          />
        ) : (
          // No wordmark in the corner: the invite at the bottom names the app, and on
          // Instagram Stories the poster's avatar sits over the top-left corner.
          <View style={[styles.content, styles.contentWithInvite]}>
            <AppText numberOfLines={3} style={[styles.title, { color: palette.text }]}>
              {title}
            </AppText>
            <View style={styles.body}>
              {layout === "HERO" ? (
                <HeroBody item={slots[0]} palette={palette} showNames={showNames} theme={theme} />
              ) : (
                <ListBody
                  itemCount={itemCount}
                  palette={palette}
                  showNames={showNames}
                  slots={slots}
                  theme={theme}
                />
              )}
            </View>
          </View>
        )}
        <Invite boxed={layout === "GRID"} invite={inviteCopy} palette={palette} theme={theme} />
      </View>
    </View>
  );
});

/**
 * The card's invite: loose text with the Apple logo, discreet but legible. Over the grid's
 * pictures it sits in a box like the title, or it would be lost in the covers.
 */
function Invite({
  boxed,
  invite,
  palette,
  theme
}: Readonly<{ boxed: boolean; invite: TrendInvite; palette: Palette; theme: TrendTheme }>) {
  const paper = theme === "PAPER";
  const strong = paper ? "#141414" : "#FFFFFF";
  return (
    <View pointerEvents="none" style={styles.inviteWrap} testID="trend-template-invite">
      <View
        style={[
          styles.invite,
          paper ? null : styles.inviteShadow,
          boxed ? [styles.inviteBox, { backgroundColor: palette.titleBox }] : null
        ]}
      >
        <Icon color={strong} size={11} source="apple" />
        <AppText
          style={[
            styles.inviteText,
            paper ? null : styles.inviteTextShadow,
            { color: paper ? "rgba(20,20,20,0.62)" : "rgba(255,255,255,0.8)" }
          ]}
        >
          {invite.before}{" "}
          <AppText style={[styles.inviteMark, { color: strong }]}>{BRAND_MARK}</AppText>{" "}
          {invite.after}
        </AppText>
      </View>
    </View>
  );
}

function Background({
  firstImage,
  theme
}: Readonly<{ firstImage: string | null; theme: TrendTheme }>) {
  if (theme === "PAPER") return null;
  if (theme === "COVER" && firstImage) {
    return (
      <>
        <Image
          blurRadius={46}
          contentFit="cover"
          source={firstImage}
          style={[StyleSheet.absoluteFill, styles.coverBackground]}
        />
        <LinearGradient
          colors={["rgba(0,0,0,0.25)", "rgba(0,0,0,0.15)", "rgba(0,0,0,0.55)"]}
          locations={[0, 0.4, 1]}
          style={StyleSheet.absoluteFill}
        />
      </>
    );
  }
  return (
    <LinearGradient
      colors={["rgba(255,255,255,0.05)", "rgba(255,255,255,0)"]}
      locations={[0, 0.45]}
      style={StyleSheet.absoluteFill}
    />
  );
}

function Cover({
  item,
  number,
  size,
  theme
}: Readonly<{
  item: TemplateItem;
  number?: number;
  size: number;
  theme: TrendTheme;
}>) {
  // Artists are square like albums: every picture in the frame has the same shape.
  const shape = { borderRadius: size > 120 ? 8 : 6, height: size, width: size };
  if (!item?.imageUrl) {
    return (
      <View
        style={[
          styles.emptyCover,
          shape,
          { borderColor: theme === "PAPER" ? "#141414" : "#FFFFFF" }
        ]}
      >
        {number ? <AppText style={styles.emptyNumber}>{number}</AppText> : null}
      </View>
    );
  }
  return (
    <Image
      contentFit="cover"
      source={deezerImageAtSize(item.imageUrl)}
      style={[shape, theme !== "PAPER" && styles.coverShadow]}
    />
  );
}

function HeroBody({
  item,
  palette,
  showNames,
  theme
}: Readonly<{ item: TemplateItem; palette: Palette; showNames: boolean; theme: TrendTheme }>) {
  if (!showNames) {
    return (
      <View style={styles.hero}>
        <Cover item={item} size={290} theme={theme} />
      </View>
    );
  }
  return (
    <View style={styles.hero}>
      <Cover item={item} size={250} theme={theme} />
      <AppText numberOfLines={2} style={[styles.heroTitle, { color: palette.text }]}>
        {item?.title ?? " "}
      </AppText>
      {item?.subtitle ? (
        <AppText numberOfLines={1} style={[styles.heroSubtitle, { color: palette.muted }]}>
          {item.subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

const LIST_DENSITY = {
  regular: { cover: 72, gap: 12, number: 34, subtitle: 13, title: 16, titleLines: 2 },
  n5: { cover: 58, gap: 9, number: 28, subtitle: 13, title: 14.5, titleLines: 2 },
  n6: { cover: 50, gap: 7, number: 24, subtitle: 12, title: 14, titleLines: 1 }
} as const;

function ListBody({
  itemCount,
  palette,
  showNames,
  slots,
  theme
}: Readonly<{
  itemCount: number;
  palette: Palette;
  showNames: boolean;
  slots: TemplateItem[];
  theme: TrendTheme;
}>) {
  const density =
    itemCount >= 6 ? LIST_DENSITY.n6 : itemCount === 5 ? LIST_DENSITY.n5 : LIST_DENSITY.regular;
  if (!showNames) {
    // Pictures only: the numbered covers, a little bigger, down the middle.
    const size = Math.round(density.cover * 1.25);
    return (
      <View style={[styles.listPicturesOnly, { gap: density.gap }]}>
        {slots.map((item, index) => (
          <View key={index} style={styles.listRow}>
            <AppText
              style={[styles.listNumber, { color: palette.muted, fontSize: density.number }]}
            >
              {index + 1}
            </AppText>
            <Cover item={item} size={size} theme={theme} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: density.gap }}>
      {slots.map((item, index) => (
        <View key={index} style={styles.listRow}>
          <AppText style={[styles.listNumber, { color: palette.muted, fontSize: density.number }]}>
            {index + 1}
          </AppText>
          <Cover item={item} size={density.cover} theme={theme} />
          <View style={styles.listCopy}>
            <AppText
              numberOfLines={density.titleLines}
              style={[styles.listTitle, { color: palette.text, fontSize: density.title }]}
            >
              {item?.title ?? " "}
            </AppText>
            {item?.subtitle ? (
              <AppText
                numberOfLines={1}
                style={[styles.listSubtitle, { color: palette.muted, fontSize: density.subtitle }]}
              >
                {item.subtitle}
              </AppText>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

function GridBody({
  itemCount,
  palette,
  showNames,
  slots,
  title
}: Readonly<{
  itemCount: number;
  palette: Palette;
  showNames: boolean;
  slots: TemplateItem[];
  title: string;
}>) {
  const [columns, rows] = GRID_DIMENSIONS[itemCount] ?? [2, 2];
  const cellWidth = BASE_WIDTH / columns;
  const cellHeight = BASE_HEIGHT / rows;
  return (
    <>
      <View style={styles.grid}>
        {slots.map((item, index) => (
          <View key={index} style={[styles.gridCell, { height: cellHeight, width: cellWidth }]}>
            {item?.imageUrl ? (
              <Image
                contentFit="cover"
                source={deezerImageAtSize(item.imageUrl)}
                style={StyleSheet.absoluteFill}
              />
            ) : (
              <View style={styles.gridEmpty}>
                <AppText style={styles.emptyNumber}>{index + 1}</AppText>
              </View>
            )}
            {showNames && item ? (
              <GridCaption
                item={item}
                // The first row reads at the top, clear of the title box in the middle;
                // the last row stays above the invite at the bottom of the card.
                place={
                  Math.floor(index / columns) === 0
                    ? "top"
                    : Math.floor(index / columns) === rows - 1
                      ? "bottom"
                      : "middle"
                }
              />
            ) : null}
          </View>
        ))}
      </View>
      <View style={styles.gridTitleWrap} pointerEvents="none">
        <View
          style={[
            styles.gridTitle,
            { backgroundColor: palette.titleBox },
            palette.titleBorder ? { borderColor: palette.titleBorder, borderWidth: 1 } : null
          ]}
        >
          <AppText numberOfLines={3} style={[styles.gridTitleText, { color: palette.text }]}>
            {title}
          </AppText>
        </View>
      </View>
    </>
  );
}

/** A grid picture's name, white over a soft shade so it reads on any cover. */
function GridCaption({
  item,
  place
}: Readonly<{ item: NonNullable<TemplateItem>; place: "bottom" | "middle" | "top" }>) {
  const top = place === "top";
  return (
    <LinearGradient
      colors={top ? ["rgba(0,0,0,0.62)", "rgba(0,0,0,0)"] : ["rgba(0,0,0,0)", "rgba(0,0,0,0.62)"]}
      pointerEvents="none"
      style={[
        styles.gridCaption,
        top ? styles.gridCaptionTop : styles.gridCaptionBottom,
        place === "bottom" ? styles.gridCaptionAboveInvite : null
      ]}
      testID="trend-template-grid-caption"
    >
      <AppText numberOfLines={1} style={styles.gridCaptionTitle}>
        {item.title}
      </AppText>
      {item.subtitle ? (
        <AppText numberOfLines={1} style={styles.gridCaptionSubtitle}>
          {item.subtitle}
        </AppText>
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    justifyContent: "center",
    minHeight: 0
  },
  card: {
    height: BASE_HEIGHT,
    overflow: "hidden",
    position: "absolute",
    width: BASE_WIDTH
  },
  content: {
    flex: 1,
    paddingBottom: 24,
    paddingHorizontal: 26,
    paddingTop: 30
  },
  contentWithInvite: {
    paddingBottom: 44
  },
  coverBackground: {
    transform: [{ scale: 1.3 }]
  },
  coverShadow: {
    shadowColor: "#000000",
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10
  },
  dark: {
    backgroundColor: "#151515"
  },
  emptyCover: {
    alignItems: "center",
    borderStyle: "dashed",
    borderWidth: 1.5,
    justifyContent: "center",
    opacity: 0.3
  },
  emptyNumber: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.boldItalic,
    fontSize: 22
  },
  frame: {
    overflow: "hidden"
  },
  grid: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
    flexDirection: "row",
    flexWrap: "wrap"
  },
  invite: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4
  },
  inviteBox: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  inviteShadow: {
    shadowColor: "#000000",
    shadowOffset: { height: 1, width: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 4
  },
  inviteMark: {
    fontFamily: fontFamily.display.bold,
    fontSize: 10.5
  },
  inviteText: {
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 10,
    letterSpacing: 0.2
  },
  inviteTextShadow: {
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { height: 1, width: 0 },
    textShadowRadius: 6
  },
  inviteWrap: {
    alignItems: "center",
    bottom: 14,
    left: 0,
    position: "absolute",
    right: 0
  },
  gridCaption: {
    left: 0,
    paddingHorizontal: 12,
    position: "absolute",
    right: 0
  },
  gridCaptionAboveInvite: {
    paddingBottom: 40
  },
  gridCaptionBottom: {
    bottom: 0,
    paddingBottom: 12,
    paddingTop: 28
  },
  gridCaptionSubtitle: {
    color: "rgba(255,255,255,0.75)",
    fontFamily: fontFamily.primary.regular,
    fontSize: 11,
    marginTop: 1
  },
  gridCaptionTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.bold,
    fontSize: 13.5
  },
  gridCaptionTop: {
    paddingBottom: 28,
    paddingTop: 12,
    top: 0
  },
  gridCell: {
    backgroundColor: "rgba(127,127,127,0.12)",
    overflow: "hidden"
  },
  gridEmpty: {
    alignItems: "center",
    borderColor: "rgba(255,255,255,0.3)",
    borderRadius: 4,
    borderStyle: "dashed",
    borderWidth: 1.5,
    bottom: 10,
    justifyContent: "center",
    left: 10,
    position: "absolute",
    right: 10,
    top: 10
  },
  gridTitle: {
    borderRadius: 12,
    maxWidth: 264,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  gridTitleText: {
    fontFamily: fontFamily.display.bold,
    fontSize: 20,
    lineHeight: 22,
    textAlign: "center"
  },
  gridTitleWrap: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
    alignItems: "center",
    justifyContent: "center"
  },
  hero: {
    alignItems: "center"
  },
  heroSubtitle: {
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    marginTop: 5,
    textAlign: "center"
  },
  heroTitle: {
    fontFamily: fontFamily.primary.bold,
    fontSize: 21,
    lineHeight: 25,
    marginTop: 22,
    textAlign: "center"
  },
  listCopy: {
    flex: 1,
    minWidth: 0
  },
  listNumber: {
    fontFamily: fontFamily.display.boldItalic,
    textAlign: "center",
    width: 30
  },
  listPicturesOnly: {
    alignItems: "center"
  },
  listRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14
  },
  listSubtitle: {
    fontFamily: fontFamily.primary.regular,
    marginTop: 3
  },
  listTitle: {
    fontFamily: fontFamily.primary.bold,
    lineHeight: 19
  },
  paper: {
    backgroundColor: "#F1EEE7"
  },
  title: {
    fontFamily: fontFamily.display.bold,
    fontSize: 30,
    lineHeight: 31,
    marginTop: 24
  }
});
