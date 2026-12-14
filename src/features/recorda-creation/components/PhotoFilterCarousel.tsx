import { Canvas, ColorMatrix, Image as SkiaImage, type SkImage } from "@shopify/react-native-skia";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle
} from "react-native";
import { useTranslation } from "react-i18next";

import { AppText } from "@/components/ui";
import { colors, fontFamily, radius, spacing } from "@/theme";

import { PHOTO_FILTERS, type PhotoFilterId } from "../utils/photoFilters";

const THUMB_SIZE = 64;

type FilteredImageProps = Readonly<{
  image: SkImage;
  matrix: readonly number[] | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

/** The photo drawn through a color matrix, filling its box like `cover`. */
export function FilteredImage({ image, matrix, style, testID }: FilteredImageProps) {
  const [size, setSize] = useState({ height: 0, width: 0 });

  return (
    <View
      onLayout={(event) => setSize(event.nativeEvent.layout)}
      pointerEvents="none"
      style={style}
      testID={testID}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <SkiaImage fit="cover" height={size.height} image={image} width={size.width} x={0} y={0}>
          {matrix ? <ColorMatrix matrix={[...matrix]} /> : null}
        </SkiaImage>
      </Canvas>
    </View>
  );
}

type PhotoFilterCarouselProps = Readonly<{
  disabled?: boolean;
  image: SkImage;
  onChange: (id: PhotoFilterId) => void;
  selected: PhotoFilterId;
}>;

/** A row of the filters, each previewed on the photo itself; the chosen one is outlined. */
export function PhotoFilterCarousel({
  disabled = false,
  image,
  onChange,
  selected
}: PhotoFilterCarouselProps) {
  const { t } = useTranslation();

  return (
    <ScrollView
      contentContainerStyle={styles.row}
      horizontal
      showsHorizontalScrollIndicator={false}
      testID="photo-filter-carousel"
    >
      {PHOTO_FILTERS.map((filter) => {
        const isSelected = filter.id === selected;
        return (
          <Pressable
            accessibilityLabel={t(`newRecorda.filters.${filter.id}`)}
            accessibilityRole="button"
            accessibilityState={{ disabled, selected: isSelected }}
            disabled={disabled}
            key={filter.id}
            onPress={() => onChange(filter.id)}
            style={styles.item}
            testID={`photo-filter-${filter.id}`}
          >
            <View style={[styles.thumb, isSelected && styles.thumbSelected]}>
              <FilteredImage image={image} matrix={filter.matrix} style={styles.thumbImage} />
            </View>
            <AppText numberOfLines={1} style={[styles.label, isSelected && styles.labelSelected]}>
              {t(`newRecorda.filters.${filter.id}`)}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: "center", gap: spacing[1], width: THUMB_SIZE + spacing[2] },
  label: { color: colors.neutrals[300], fontSize: 11 },
  labelSelected: { color: colors.neutrals[100], fontFamily: fontFamily.primary.semiBold },
  row: { gap: spacing[2], paddingHorizontal: spacing[1], paddingVertical: spacing[2] },
  thumb: {
    borderColor: "transparent",
    borderRadius: radius.lg,
    borderWidth: 2,
    height: THUMB_SIZE,
    overflow: "hidden",
    width: THUMB_SIZE
  },
  thumbImage: { flex: 1 },
  thumbSelected: { borderColor: colors.primary[500] }
});
