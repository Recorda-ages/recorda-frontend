import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

import type { RecentSearch } from "../hooks/useRecentSearches";
import { SectionHeader } from "./SectionHeader";

type Props = Readonly<{
  onClear: () => void;
  onOpenProfile: (item: RecentSearch) => void;
  recent: RecentSearch[];
}>;

/** Profiles opened from the search before, as chips that open them again. */
export function RecentSearches({ onClear, onOpenProfile, recent }: Props) {
  const { t } = useTranslation();
  if (recent.length === 0) return null;

  return (
    <View testID="search-recent">
      <SectionHeader
        action={t("userSearch.clearRecent")}
        onAction={onClear}
        title={t("userSearch.recent")}
      />
      <View style={styles.chips}>
        {recent.map((item) => (
          <Pressable
            accessibilityLabel={t("userSearch.openRecentA11y", { username: item.username })}
            accessibilityRole="button"
            key={item.user_id}
            onPress={() => onOpenProfile(item)}
            style={({ pressed }) => [styles.chip, pressed ? styles.pressed : null]}
            testID={`search-recent-${item.user_id}`}
          >
            <Icon color={colors.neutrals[400]} size={14} source="history" />
            <AppText numberOfLines={1} style={styles.chipText}>
              @{item.username}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderColor: "rgba(202,255,241,0.2)",
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    maxWidth: 200,
    minHeight: 36,
    paddingHorizontal: 12
  },
  chipText: {
    color: "#E7F2EC",
    flexShrink: 1,
    fontFamily: fontFamily.primary.regular,
    fontSize: 13
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 20
  },
  pressed: {
    opacity: 0.7
  }
});
