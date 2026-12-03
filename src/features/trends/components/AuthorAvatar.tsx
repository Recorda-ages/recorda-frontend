import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import type { FeedAuthor } from "@/features/feed/types";
import { resolveApiAssetUrl, useAuthImageSource } from "@/services/api";
import { colors } from "@/theme";

type AuthorAvatarProps = Readonly<{
  author: FeedAuthor;
  /** Ring in the background colour, so stacked avatars read apart. */
  ringColor?: string;
  size: number;
}>;

/** A post author's photo, or a neutral person icon when there is none. Decorative. */
export function AuthorAvatar({ author, ringColor, size }: AuthorAvatarProps) {
  const source = useAuthImageSource(
    author.profile_picture_url ? resolveApiAssetUrl(author.profile_picture_url) : null
  );
  const shape = {
    borderRadius: size / 2,
    height: size,
    width: size,
    ...(ringColor ? { borderColor: ringColor, borderWidth: 2 } : null)
  };

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.base, shape]}
    >
      {source ? (
        <Image source={source} style={StyleSheet.absoluteFill} />
      ) : (
        <Icon color={colors.neutrals[400]} size={Math.round(size * 0.55)} source="account" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    justifyContent: "center",
    overflow: "hidden"
  }
});
