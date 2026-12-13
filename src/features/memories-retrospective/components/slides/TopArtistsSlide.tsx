import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText, MarqueeText } from "@/components/ui";
import { radius, typography } from "@/theme";

import type { RetrospectiveStory } from "../../storyData";
import { SlideFrame, slideStyles } from "./SlideFrame";
import { TrackList } from "./TrackList";

type TopArtistsSlideProps = Readonly<{
  artists: RetrospectiveStory["top_artists"];
  featuredSong: RetrospectiveStory["featured_song"];
}>;

/** Slide 2: ranking de artistas e a faixa destaque, que é a que toca no visualizador. */
export function TopArtistsSlide({ artists, featuredSong }: TopArtistsSlideProps) {
  const { t } = useTranslation();

  return (
    <SlideFrame
      eyebrow={t("retrospective.artists.eyebrow")}
      subtitle={t("retrospective.artists.subtitle")}
      title={artists[0]?.name ?? t("retrospective.artists.empty")}
    >
      {featuredSong ? (
        <View style={[slideStyles.card, slideStyles.row]} testID="retrospective-featured-song">
          <Image source={{ uri: featuredSong.cover_url }} style={styles.cover} />
          {/* Takes the rest of the card: a long title scrolls instead of leaving the card. */}
          <View style={styles.copy}>
            <AppText style={slideStyles.muted} variant="caption">
              {t("retrospective.featuredSong")}
            </AppText>
            <MarqueeText
              style={[typography.headline4, slideStyles.value]}
              testID="retrospective-featured-song-title"
            >
              {featuredSong.title}
            </MarqueeText>
            <AppText numberOfLines={1} style={slideStyles.muted} variant="body2">
              {featuredSong.artist_name}
            </AppText>
          </View>
        </View>
      ) : null}
      <TrackList
        rows={artists.map((artist) => ({
          detail: t("retrospective.recordasCount", { count: artist.recordas_count }),
          key: artist.name,
          name: artist.name
        }))}
      />
    </SlideFrame>
  );
}

const styles = StyleSheet.create({
  copy: {
    flex: 1,
    minWidth: 0
  },
  cover: {
    borderRadius: radius.md,
    height: 48,
    width: 48
  }
});
