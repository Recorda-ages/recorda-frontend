import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppText } from "@/components/ui";
import { useTrackSearch } from "@/features/music/hooks/useTrackSearch";
import type { Track } from "@/features/music/services/musicService";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { colors, fontFamily, withOpacity } from "@/theme";

const SUGGESTIONS = 5;
const DEBOUNCE_MS = 300;

type GuessInputProps = Readonly<{
  busy: boolean;
  /** Tracks already guessed today: they are left out of the list. */
  guessedIds: ReadonlySet<string>;
  onPick: (track: Track) => void;
}>;

/**
 * The guess: only a track from the app's music search can be picked, so there is no
 * free text and no typo to judge. The list opens above the field, over the slots.
 */
export function GuessInput({ busy, guessedIds, onPick }: GuessInputProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query, DEBOUNCE_MS);
  const search = useTrackSearch(debounced);
  const open = query.trim().length > 0;
  const tracks = (search.data ?? [])
    .filter((track) => !guessedIds.has(String(track.id)))
    .slice(0, SUGGESTIONS);

  const pick = (track: Track) => {
    setQuery("");
    onPick(track);
  };

  return (
    <View style={styles.wrap}>
      {open ? (
        <View style={styles.list} testID="daily-song-suggestions">
          {search.isFetching && tracks.length === 0 ? (
            <ActivityIndicator color={colors.primary[500]} style={styles.loading} />
          ) : null}
          {!search.isFetching && debounced.trim() && tracks.length === 0 ? (
            <AppText style={styles.none}>{t("dailySong.noTracks")}</AppText>
          ) : null}
          {tracks.map((track) => (
            <Pressable
              accessibilityLabel={t("dailySong.pickA11y", {
                artist: track.artist,
                title: track.title
              })}
              accessibilityRole="button"
              disabled={busy}
              key={track.id}
              onPress={() => pick(track)}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              testID={`daily-song-option-${track.id}`}
            >
              {track.cover_url ? (
                <Image source={{ uri: track.cover_url }} style={styles.cover} />
              ) : (
                <View style={styles.cover} />
              )}
              <View style={styles.optionCopy}>
                <AppText numberOfLines={1} style={styles.optionTitle}>
                  {track.title}
                </AppText>
                <AppText numberOfLines={1} style={styles.optionArtist}>
                  {track.artist}
                </AppText>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      <TextInput
        accessibilityLabel={t("dailySong.inputA11y")}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        onChangeText={setQuery}
        placeholder={t("dailySong.inputPlaceholder")}
        placeholderTextColor={colors.neutrals[400]}
        returnKeyType="search"
        selectionColor={colors.primary[500]}
        style={[styles.input, open && styles.inputOpen]}
        testID="daily-song-input"
        value={query}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: "#1f1f22", borderRadius: 6, height: 36, width: 36 },
  input: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    borderWidth: 1,
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.regular,
    fontSize: 15,
    height: 48,
    paddingHorizontal: 18
  },
  inputOpen: { borderColor: withOpacity(colors.primary[500], 0.8) },
  list: {
    backgroundColor: "#141416",
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    borderWidth: 1,
    bottom: 56,
    left: 0,
    padding: 4,
    position: "absolute",
    right: 0,
    zIndex: 2
  },
  loading: { paddingVertical: 16 },
  none: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 13,
    padding: 14,
    textAlign: "center"
  },
  option: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    gap: 10,
    padding: 8
  },
  optionArtist: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 12
  },
  optionCopy: { flex: 1 },
  optionTitle: { color: "#FFFFFF", fontFamily: fontFamily.primary.semiBold, fontSize: 14 },
  pressed: { backgroundColor: "rgba(255,255,255,0.06)" },
  wrap: { zIndex: 2 }
});
