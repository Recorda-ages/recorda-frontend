import { useTranslation } from "react-i18next";
import {
  Image,
  type ImageStyle,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View
} from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily, radius, spacing } from "@/theme";

import type { FilterPreviews } from "../hooks/useFilterPreviews";
import { PHOTO_FILTERS, type PhotoFilterId } from "../utils/photoFilters";

const THUMB_SIZE = 64;

type FilteredImageProps = Readonly<{
  style?: StyleProp<ImageStyle>;
  testID?: string;
  uri: string;
}>;

/** A rendered filter preview (or the photo itself), filling its box like `cover`. */
export function FilteredImage({ style, testID, uri }: FilteredImageProps) {
  return (
    <Image
      accessibilityIgnoresInvertColors
      pointerEvents="none"
      resizeMode="cover"
      source={{ uri }}
      style={style}
      testID={testID}
    />
  );
}

type PhotoFilterCarouselProps = Readonly<{
  disabled?: boolean;
  onChange: (id: PhotoFilterId) => void;
  /** The original photo: it stands in for a filter whose preview isn't ready yet. */
  photoUri: string;
  previews: FilterPreviews;
  selected: PhotoFilterId;
}>;

/** A row of the filters, each previewed on the photo itself; the chosen one is outlined. */
export function PhotoFilterCarousel({
  disabled = false,
  onChange,
  photoUri,
  previews,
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
              <FilteredImage
                style={styles.thumbImage}
                testID={`photo-filter-thumb-${filter.id}`}
                uri={previews[filter.id] ?? photoUri}
              />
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
