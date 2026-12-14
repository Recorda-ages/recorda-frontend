import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type NativeScrollEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import {
  Button,
  ErrorState,
  Loading,
  type AnchorView,
  measureAnchor,
  type MenuAnchor
} from "@/components/ui";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { MemoryCalendarTab } from "@/features/memories-calendar/components/MemoryCalendarTab";
import { DynamicMetricsDashboard } from "@/features/memories-metrics/components/DynamicMetricsDashboard";
import { RetrospectiveFlow } from "@/features/memories-retrospective/components/RetrospectiveFlow";
import { RetrospectivePill } from "@/features/memories-retrospective/components/RetrospectivePill";
import { useRetrospectivePeriods } from "@/features/memories-retrospective/hooks/useRetrospectivePeriods";
import { getMusicPreferences } from "@/features/onboarding/api/music";
import { MUSIC_PREFERENCES_QUERY_KEY } from "@/features/onboarding/queryKeys";
import { ProfileTrendsTab } from "@/features/trends";
import { colors, spacing } from "@/theme";

import { AvatarPickerMenu } from "../components/AvatarPickerMenu";
import { MusicTastesSheet } from "../components/MusicTastesSheet";
import { OwnProfileMenu } from "../components/OwnProfileMenu";
import { PROFILE_COVER_BODY_HEIGHT, ProfileCoverHeader } from "../components/ProfileCoverHeader";
import { ProfileTabs, type ProfileTab } from "../components/ProfileTabs";
import { canLoadMore, RecordaGrid } from "../components/RecordaGrid";
import { RemoveAvatarDialog } from "../components/RemoveAvatarDialog";
import { StreakBadge, StreakHint } from "../components/StreakBadge";
import { useMyProfile } from "../hooks/useMyProfile";
import { useRemoveAvatarMutation } from "../hooks/useRemoveAvatarMutation";
import { useUploadAvatarMutation } from "../hooks/useUploadAvatarMutation";
import { useProfileRecordas } from "../hooks/useProfileRecordas";
import { useBlurCount } from "../hooks/useBlurCount";
import type { ProfileRead } from "../types";
import { coverImagesFor, profileCoverImages } from "../utils/profileCoverImages";

const BAR_ICON_SIZE = 22;
const BAR_BUTTON_SIZE = 40;
// How close to the end of the scroll the next page of the grid is requested.
const LOAD_MORE_THRESHOLD = 400;

/**
 * The signed-in user's profile (#253): header, tabs and the Recordas grid in a single
 * ScrollView. Profile, grid and music preferences load independently; only the profile
 * blocks the screen.
 *
 * Layout from variation 01 "Capa musical" (12/03/2026): the cover runs under the status bar
 * and a single menu button (edit profile, settings) floats over it. The retrospective sits
 * in the body as a pill, only when there is one.
 */
export function MyProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const myUserId = useCurrentUser()?.user_id;
  const profile = useMyProfile();
  const recordas = useProfileRecordas(myUserId);
  const retrospectivePeriods = useRetrospectivePeriods();
  const retrospectiveYear = latestYear(retrospectivePeriods.data?.periods ?? []);
  // Same query and cache as the music preferences editor; failures only hide the chips.
  const preferences = useQuery({
    enabled: Boolean(myUserId),
    queryFn: ({ signal }) => getMusicPreferences(signal),
    queryKey: MUSIC_PREFERENCES_QUERY_KEY
  });
  const [activeTab, setActiveTab] = useState<ProfileTab>("recordas");
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [isAvatarMenuVisible, setIsAvatarMenuVisible] = useState(false);
  const [avatarMenuAnchor, setAvatarMenuAnchor] = useState<MenuAnchor | null>(null);
  const [isRemoveDialogVisible, setIsRemoveDialogVisible] = useState(false);
  const [isRetrospectiveOpen, setIsRetrospectiveOpen] = useState(false);
  const [isMusicTastesOpen, setIsMusicTastesOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<MenuAnchor | null>(null);
  const menuButtonRef = useRef<AnchorView>(null);
  const blurCount = useBlurCount(navigation);

  const uploadAvatar = useUploadAvatarMutation(myUserId ?? "");
  const removeAvatar = useRemoveAvatarMutation(myUserId ?? "");

  const refresh = async () => {
    setIsPullRefreshing(true);
    try {
      await Promise.all([profile.refetch(), recordas.refetch(), preferences.refetch()]);
    } finally {
      setIsPullRefreshing(false);
    }
  };

  const loadMore = () => {
    // cancelRefetch: false ignores a second request while a page is still on its way, even if
    // a scroll event arrives before the screen re-renders with isFetchingNextPage.
    if (canLoadMore(recordas)) void recordas.fetchNextPage({ cancelRefetch: false });
  };

  const handleScroll = ({ nativeEvent }: { nativeEvent: NativeScrollEvent }) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const nearEnd =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - LOAD_MORE_THRESHOLD;
    if (activeTab === "recordas" && nearEnd) loadMore();
  };

  const data = profile.data;

  const coverHeight = insets.top + PROFILE_COVER_BODY_HEIGHT;
  const recordaItems = recordas.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View style={styles.screen} testID="profile-screen">
      <StatusBar style="light" />
      {data && myUserId ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          onScroll={handleScroll}
          refreshControl={
            <RefreshControl
              onRefresh={() => void refresh()}
              progressViewOffset={insets.top}
              refreshing={isPullRefreshing}
              tintColor={colors.neutrals[100]}
            />
          }
          scrollEventThrottle={100}
          showsVerticalScrollIndicator={false}
          testID="profile-scroll"
        >
          <AvatarPickerMenu
            anchor={
              <ProfileCoverHeader
                avatarUrl={data.profile_picture_url}
                avatarUploadingOverlay={uploadAvatar.isPending}
                counts={data.counts}
                coverHeight={coverHeight}
                coverImageUrls={coverImagesFor(
                  data.cover,
                  profileCoverImages(
                    data.favorite_song,
                    preferences.data?.artists ?? [],
                    recordaItems
                  )
                )}
                // First item of each; tapping one opens them all (MusicTastesSheet).
                favoriteArtists={preferences.data?.artists.slice(0, 1)}
                favoriteGenres={preferences.data?.genres.slice(0, 1)}
                favoriteSong={toHeaderSong(data.favorite_song)}
                name={data.name}
                onOpenMusicTastes={() => setIsMusicTastesOpen(true)}
                onEditAvatar={(avatarView) => {
                  // One avatar operation at a time, so a DELETE can't land after a newer PUT.
                  if (!uploadAvatar.isPending && !removeAvatar.isPending) {
                    measureAnchor(avatarView, setAvatarMenuAnchor);
                    setIsAvatarMenuVisible(true);
                  }
                }}
                onPressFollowers={() =>
                  navigation.navigate("Friends", { tab: "seguidores", userId: myUserId })
                }
                onPressFollowing={() =>
                  navigation.navigate("Friends", { tab: "seguindo", userId: myUserId })
                }
                songStopToken={blurCount}
                streakHintSlot={<StreakHint profile={data} />}
                streakSlot={<StreakBadge compact profile={data} />}
                username={data.username}
              />
            }
            anchorRect={avatarMenuAnchor}
            hasAvatar={Boolean(data.profile_picture_url)}
            onDismiss={() => setIsAvatarMenuVisible(false)}
            onEditCover={() => navigation.navigate("ProfileCoverEdit")}
            onPick={(uri) => uploadAvatar.mutate(uri)}
            onRemove={() => setIsRemoveDialogVisible(true)}
            visible={isAvatarMenuVisible}
          />
          <MusicTastesSheet
            artists={preferences.data?.artists ?? []}
            favoriteSong={toHeaderSong(data.favorite_song)}
            genres={preferences.data?.genres ?? []}
            onClose={() => setIsMusicTastesOpen(false)}
            onEdit={() => {
              setIsMusicTastesOpen(false);
              navigation.navigate("EditMusicPreferences");
            }}
            onEditSong={() => {
              setIsMusicTastesOpen(false);
              navigation.navigate("EditMusicPreferences", { startAt: "song" });
            }}
            visible={isMusicTastesOpen}
          />
          <RemoveAvatarDialog
            onCancel={() => setIsRemoveDialogVisible(false)}
            onConfirm={() => {
              setIsRemoveDialogVisible(false);
              removeAvatar.mutate();
            }}
            removing={removeAvatar.isPending}
            visible={isRemoveDialogVisible}
          />
          {retrospectiveYear !== null ? (
            <View style={styles.retrospective}>
              <RetrospectivePill
                onPress={() => setIsRetrospectiveOpen(true)}
                year={retrospectiveYear}
              />
            </View>
          ) : null}
          <View style={styles.tabs}>
            <ProfileTabs
              activeTab={activeTab}
              calendarContent={<MemoryCalendarTab />}
              metricsContent={
                <DynamicMetricsDashboard onCreateRecorda={() => navigation.navigate("Creation")} />
              }
              onChange={setActiveTab}
              trendsContent={<ProfileTrendsTab isOwn userId={myUserId} />}
              recordasContent={
                <RecordaGrid
                  hasNextPage={recordas.hasNextPage}
                  isFetchNextPageError={recordas.isFetchNextPageError}
                  isFetchingNextPage={recordas.isFetchingNextPage}
                  items={recordaItems}
                  onLoadMore={loadMore}
                  onPressItem={(recordaId) =>
                    navigation.navigate("ProfileRecordas", { recordaId, userId: myUserId })
                  }
                  onRetry={() => void recordas.refetch()}
                  status={gridStatus(recordas)}
                />
              }
            />
          </View>
        </ScrollView>
      ) : profile.isError ? (
        <View style={[styles.feedback, { paddingTop: insets.top + BAR_BUTTON_SIZE + spacing[4] }]}>
          <ErrorState message={t("profile.loadError")} />
          <Button
            label={t("profile.retry")}
            onPress={() => void profile.refetch()}
            variant="secondary"
          />
        </View>
      ) : (
        <View style={[styles.content, { paddingTop: insets.top }]}>
          <Loading label={t("profile.loading")} />
        </View>
      )}

      {/* Floats over the cover and stays put while the profile scrolls. */}
      <View
        pointerEvents="box-none"
        style={[styles.topBar, { top: insets.top + spacing[2] }]}
        testID="profile-top-bar"
      >
        <Pressable
          accessibilityLabel={t("profile.menu")}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => {
            measureAnchor(menuButtonRef.current, setMenuAnchor);
            setIsMenuOpen(true);
          }}
          ref={menuButtonRef}
          style={styles.barButton}
          testID="profile-menu-button"
        >
          <Icon color={colors.neutrals[100]} size={BAR_ICON_SIZE} source="dots-horizontal" />
        </Pressable>
      </View>
      <OwnProfileMenu
        anchor={menuAnchor}
        onClose={() => setIsMenuOpen(false)}
        onEditProfile={() => navigation.navigate("Account")}
        onSettings={() => navigation.navigate("Settings")}
        visible={isMenuOpen}
      />
      <RetrospectiveFlow
        onClose={() => setIsRetrospectiveOpen(false)}
        visible={isRetrospectiveOpen}
      />
    </View>
  );
}

/** The most recent year with a retrospective, or null when there is none. */
function latestYear(periods: readonly { year: number }[]) {
  return periods.reduce<number | null>(
    (latest, period) => (latest === null || period.year > latest ? period.year : latest),
    null
  );
}

function toHeaderSong(song: ProfileRead["favorite_song"]) {
  if (!song) return null;
  return {
    artistName: song.artist_name,
    coverUrl: song.cover_url,
    previewUrl: song.preview_url,
    title: song.title
  };
}

function gridStatus(query: ReturnType<typeof useProfileRecordas>) {
  if (query.data) return "success";
  return query.isError ? "error" : "pending";
}

const styles = StyleSheet.create({
  // Glass circle over the cover, as in the variation 01 mock.
  barButton: {
    alignItems: "center",
    backgroundColor: "rgba(21,21,21,0.45)",
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: BAR_BUTTON_SIZE / 2,
    borderWidth: 1,
    height: BAR_BUTTON_SIZE,
    justifyContent: "center",
    width: BAR_BUTTON_SIZE
  },
  content: {
    flex: 1
  },
  feedback: {
    gap: spacing[3],
    padding: spacing[5]
  },
  screen: {
    backgroundColor: colors.neutrals[900],
    flex: 1
  },
  scrollContent: {
    paddingBottom: spacing[6]
  },
  tabs: {
    marginTop: spacing[4],
    paddingHorizontal: spacing[5]
  },
  retrospective: {
    marginTop: spacing[4],
    paddingHorizontal: spacing[5]
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    left: spacing[4],
    position: "absolute",
    right: spacing[4]
  }
});
