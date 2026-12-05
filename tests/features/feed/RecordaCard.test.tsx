import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useEffect } from "react";
import { I18nextProvider } from "react-i18next";
import { Modal, ScrollView, StyleSheet } from "react-native";

import { RecordaCard, type RecordaOwnership } from "@/features/feed/components/RecordaCard";
import { FeedAudioProvider, useFeedAudioActions } from "@/features/feed/state/FeedAudioContext";
import { feedService } from "@/features/feed/services/feedService";
import type { FeedItem } from "@/features/feed/types";
import { i18n } from "@/i18n";
import { fontFamily } from "@/theme";

import { mockUseVideoPlayer, resetVideoMock } from "../../mocks/expoVideo";

const BASE_ITEM: FeedItem = {
  author: {
    profile_picture_url: "https://cdn.example.com/avatar.jpg",
    user_id: "user-1",
    username: "lucas_almeida"
  },
  created_at: "2026-01-01T12:00:00Z",
  description: "Show I-N-C-R-I-V-E-L!",
  is_liked: false,
  likes_count: 12,
  media_type: "PHOTO",
  media_url: "https://cdn.example.com/media.jpg",
  recorda_id: "recorda-1",
  song_artist_name: "The American Dawn",
  song_cover_url: "https://cdn.example.com/cover.jpg",
  song_preview_url: null,
  song_title: "The Edge"
};

function FocusCard({ focusKey, recordaId }: { focusKey?: string; recordaId: string }) {
  const { setActivePreview } = useFeedAudioActions();
  useEffect(
    () => setActivePreview(recordaId, null, { focusKey }),
    [focusKey, recordaId, setActivePreview]
  );
  return null;
}

function renderCard(
  item: FeedItem,
  onPress = jest.fn(),
  onShare?: () => void,
  onToggleLike = jest.fn(),
  focused = false,
  ownership: RecordaOwnership = "other",
  onReport = jest.fn(),
  onAuthorPress = jest.fn(),
  onComment = jest.fn()
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      queries: { gcTime: 0, retry: false }
    }
  });

  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <FeedAudioProvider>
          {focused ? <FocusCard recordaId={item.recorda_id} /> : null}
          <RecordaCard
            item={item}
            onAuthorPress={onAuthorPress}
            onComment={onComment}
            onReport={onReport}
            onShare={onShare}
            onToggleLike={onToggleLike}
            ownership={ownership}
          />
        </FeedAudioProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
  return { onAuthorPress, onComment, onPress, onReport };
}

function renderMenu(ownership: RecordaOwnership) {
  const result = renderCard(BASE_ITEM, jest.fn(), undefined, jest.fn(), false, ownership);
  fireEvent.press(screen.getByLabelText("Mais opções"));
  return result;
}

describe("RecordaCard", () => {
  it("renders author, song and the description caption", () => {
    renderCard(BASE_ITEM);

    expect(screen.getAllByText("@lucas_almeida").length).toBeGreaterThan(0);
    expect(screen.getByText("The Edge")).toBeTruthy();
    expect(screen.getByText(/The American Dawn/)).toBeTruthy();
    expect(screen.getByText(/Show I-N-C-R-I-V-E-L!/)).toBeTruthy();
  });

  it("opens the caption with the author's @username, in their own style", () => {
    renderCard(BASE_ITEM);

    const caption = screen.getByTestId("recorda-caption");
    expect(caption).toHaveTextContent("@lucas_almeida Show I-N-C-R-I-V-E-L!");
    expect(within(caption).getByText("@lucas_almeida")).toHaveStyle({
      fontFamily: fontFamily.primary.semiBold
    });
  });

  it("caps the caption at two lines", () => {
    renderCard(BASE_ITEM);

    const caption = screen.getByText(/Show I-N-C-R-I-V-E-L!/);
    expect(caption.props.numberOfLines).toBe(2);
    expect(caption.props.ellipsizeMode).toBe("tail");
  });

  it("omits the caption row when there is no description", () => {
    renderCard({ ...BASE_ITEM, description: null });

    expect(screen.queryByText(/Show I-N-C-R-I-V-E-L!/)).toBeNull();
    // No empty two-line block is reserved: the date follows the actions directly.
    expect(screen.queryByTestId("recorda-caption")).toBeNull();
  });

  it("gives the caption's two lines to the media when there is no description", () => {
    const mediaHeight = () =>
      StyleSheet.flatten(screen.getByTestId("recorda-media-frame").props.style).height as number;

    renderCard(BASE_ITEM);
    const withCaption = mediaHeight();
    screen.unmount();
    renderCard({ ...BASE_ITEM, description: "   " });

    expect(mediaHeight()).toBe(withCaption + 44);
    expect(screen.queryByTestId("recorda-caption")).toBeNull();
  });

  it("keeps the caption block when there is a description", () => {
    renderCard(BASE_ITEM);

    expect(screen.getByTestId("recorda-caption")).toBeTruthy();
  });

  it("shows the likes count when greater than zero", () => {
    renderCard({ ...BASE_ITEM, likes_count: 1 });

    expect(screen.getByText("1")).toBeTruthy();
  });

  it("shows zero likes beside the actions", () => {
    renderCard({ ...BASE_ITEM, likes_count: 0 });

    expect(screen.getByText("0")).toBeTruthy();
  });

  it("renders a fallback avatar when there is no profile picture", () => {
    renderCard({ ...BASE_ITEM, author: { ...BASE_ITEM.author, profile_picture_url: null } });

    expect(screen.getAllByText("@lucas_almeida").length).toBeGreaterThan(0);
  });

  it("resolves relative backend URLs before rendering images", () => {
    renderCard({
      ...BASE_ITEM,
      author: { ...BASE_ITEM.author, profile_picture_url: "/api/v1/users/avatar.jpg" },
      media_url: "/api/v1/recordas/media/photo.jpg"
    });

    expect(screen.getByTestId("recorda-author-avatar")).toHaveProp("source", [
      { uri: "http://localhost:8000/api/v1/users/avatar.jpg" }
    ]);
    expect(screen.getByTestId("recorda-media-image")).toHaveProp("source", [
      { uri: "http://localhost:8000/api/v1/recordas/media/photo.jpg" }
    ]);
  });

  it("renders a video view for focused VIDEO media instead of a static image", () => {
    renderCard(
      { ...BASE_ITEM, media_type: "VIDEO", media_url: "https://cdn.example.com/media.mp4" },
      jest.fn(),
      undefined,
      jest.fn(),
      true
    );

    expect(screen.getByTestId("mock-video-view")).toBeTruthy();
    expect(screen.queryByTestId("recorda-media-image")).toBeNull();
  });

  it("plays only the copy of a video in the tab that holds focus", () => {
    const item: FeedItem = {
      ...BASE_ITEM,
      media_type: "VIDEO",
      media_url: "https://cdn.example.com/media.mp4"
    };
    const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });

    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={queryClient}>
          <FeedAudioProvider>
            <FocusCard focusKey="following:recorda-1" recordaId="recorda-1" />
            <RecordaCard
              focusKey="geral:recorda-1"
              item={item}
              onAuthorPress={jest.fn()}
              onComment={jest.fn()}
              onReport={jest.fn()}
              onToggleLike={jest.fn()}
              ownership="other"
            />
            <RecordaCard
              focusKey="following:recorda-1"
              item={item}
              onAuthorPress={jest.fn()}
              onComment={jest.fn()}
              onReport={jest.fn()}
              onToggleLike={jest.fn()}
              ownership="other"
            />
          </FeedAudioProvider>
        </QueryClientProvider>
      </I18nextProvider>
    );

    expect(screen.getAllByTestId("mock-video-view")).toHaveLength(1);
  });

  it("waits for focus before loading a video", () => {
    mockUseVideoPlayer.mockClear();
    renderCard({
      ...BASE_ITEM,
      media_type: "VIDEO",
      media_url: "/api/v1/recordas/media/video.mp4"
    });

    expect(mockUseVideoPlayer).not.toHaveBeenCalled();
    expect(screen.queryByTestId("mock-video-view")).toBeNull();
    expect(screen.queryByTestId("recorda-video-loading")).toBeNull();
  });

  it("counts a video that was already ready before it was listened to", () => {
    // Like the real hook, the same player instance across renders.
    const readyPlayer = {
      addListener: () => ({ remove: () => undefined }),
      loop: false,
      pause: () => undefined,
      play: jest.fn(),
      playing: false,
      status: "readyToPlay"
    };
    mockUseVideoPlayer.mockImplementation(() => readyPlayer);
    try {
      renderCard(
        { ...BASE_ITEM, media_type: "VIDEO", media_url: "/api/v1/recordas/media/video.mp4" },
        jest.fn(),
        undefined,
        jest.fn(),
        true
      );

      expect(screen.queryByTestId("recorda-video-loading")).toBeNull();
    } finally {
      resetVideoMock();
    }
  });

  it("shows the loader while a focused video is loading", () => {
    renderCard(
      { ...BASE_ITEM, media_type: "VIDEO", media_url: "/api/v1/recordas/media/video.mp4" },
      jest.fn(),
      undefined,
      jest.fn(),
      true
    );

    expect(screen.getByTestId("recorda-video-loading")).toBeTruthy();
  });

  it("resolves a relative video URL once the card is focused", () => {
    renderCard(
      {
        ...BASE_ITEM,
        media_type: "VIDEO",
        media_url: "/api/v1/recordas/media/video.mp4"
      },
      jest.fn(),
      undefined,
      jest.fn(),
      true
    );

    expect(mockUseVideoPlayer).toHaveBeenLastCalledWith(
      { uri: "http://localhost:8000/api/v1/recordas/media/video.mp4" },
      expect.any(Function)
    );
  });

  it("exposes the author, menu and actions as interactive buttons", () => {
    renderCard(BASE_ITEM);

    expect(screen.getAllByRole("button")).toHaveLength(4);
  });

  it("has no share button unless sharing is offered (only the author's own Recorda)", () => {
    renderCard(BASE_ITEM);
    expect(screen.queryByLabelText("Compartilhar")).toBeNull();

    renderCard(BASE_ITEM, jest.fn(), jest.fn());
    expect(screen.getByLabelText("Compartilhar")).toBeTruthy();
  });

  it("opens the author's profile from the username without opening the card", () => {
    const { onAuthorPress } = renderCard(BASE_ITEM);

    fireEvent.press(screen.getByLabelText("Abrir perfil de lucas_almeida"));

    expect(onAuthorPress).toHaveBeenCalledTimes(1);
  });

  it("opens the author's profile from the avatar without opening the card", () => {
    const { onAuthorPress } = renderCard(BASE_ITEM);

    fireEvent.press(screen.getByTestId("recorda-author-avatar-button"));

    expect(onAuthorPress).toHaveBeenCalledTimes(1);
  });

  it("is the Recorda's only screen: the post itself opens nothing", () => {
    renderCard(BASE_ITEM);

    // A plain view, not a control.
    expect(screen.getByTestId("feed-post-recorda-1").props.onPress).toBeUndefined();
    expect(screen.getByTestId("feed-post-recorda-1").props.accessibilityRole).toBeUndefined();
  });

  it("opens a long caption in place over the comment row, and closes it", () => {
    renderCard(BASE_ITEM);

    fireEvent.press(screen.getByText(/Show I-N-C-R-I-V-E-L!/));

    expect(screen.getByTestId("recorda-caption-open")).toBeTruthy();
    expect(screen.getByText("The Edge")).toBeTruthy();
    expect(screen.getByText(/Show I-N-C-R-I-V-E-L!/).props.numberOfLines).toBeUndefined();

    fireEvent.press(screen.getByText(/Show I-N-C-R-I-V-E-L!/));

    expect(screen.queryByTestId("recorda-caption-open")).toBeNull();
    expect(screen.getByText("The Edge")).toBeTruthy();
  });

  it("calls onShare when the share button is pressed", () => {
    const onShare = jest.fn();
    renderCard(BASE_ITEM, jest.fn(), onShare);

    fireEvent.press(screen.getByLabelText("Compartilhar"));

    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it("opens the comments from the comment button", () => {
    const { onComment } = renderCard(BASE_ITEM);

    fireEvent.press(screen.getByTestId("feed-comment-button-recorda-1"));

    expect(onComment).toHaveBeenCalledTimes(1);
  });

  it("previews the first comment of the post on screen, and invites one when there is none", async () => {
    const getComments = jest
      .spyOn(feedService, "getComments")
      .mockResolvedValueOnce([
        {
          avatar_url: null,
          comment_id: "c-1",
          content: "Que energia boa nesse show!",
          created_at: "2026-01-01T12:00:00Z",
          user_id: "user-2",
          username: "brunokato"
        }
      ])
      .mockResolvedValueOnce([]);

    renderCard(BASE_ITEM, jest.fn(), undefined, jest.fn(), true);
    expect(await screen.findByText("Que energia boa nesse show!")).toBeTruthy();
    expect(screen.getByText("@brunokato")).toBeTruthy();
    // The count shows next to the comment button.
    expect(within(screen.getByTestId("feed-comment-button-recorda-1")).getByText("1")).toBeTruthy();
    // Opens the sheet with words, not a sideways arrow.
    expect(
      within(screen.getByTestId("feed-comment-preview-recorda-1")).getByText("Ver 1 comentário")
    ).toBeTruthy();

    renderCard({ ...BASE_ITEM, recorda_id: "recorda-2" }, jest.fn(), undefined, jest.fn(), true);
    expect(await screen.findByText("Seja o primeiro a comentar")).toBeTruthy();
    getComments.mockRestore();
  });

  it("doesn't load comments for posts that aren't on screen", () => {
    const getComments = jest.spyOn(feedService, "getComments");

    renderCard(BASE_ITEM);

    expect(getComments).not.toHaveBeenCalled();
    getComments.mockRestore();
  });

  describe("three-dots menu", () => {
    it("offers only Not interested and Report on another user's Recorda", () => {
      const { onReport } = renderMenu("other");

      const menu = within(screen.getByTestId("recorda-card-menu"));
      expect(menu.getAllByRole("button")).toHaveLength(2);
      expect(screen.queryByText("Excluir")).toBeNull();
      // No backend contract yet: shown but cannot be triggered.
      expect(menu.getByRole("button", { name: "Não interessado" })).toBeDisabled();
      for (const label of ["Não interessado", "Denunciar"]) {
        expect(menu.getByText(label)).toHaveStyle({
          fontFamily: fontFamily.display.medium,
          fontSize: 14
        });
      }

      fireEvent.press(menu.getByRole("button", { name: "Denunciar" }));

      expect(onReport).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId("recorda-card-menu")).toBeNull();
    });

    it("offers only a disabled Delete on the user's own Recorda", () => {
      const { onReport } = renderMenu("own");

      const menu = within(screen.getByTestId("recorda-card-menu"));
      expect(menu.getAllByRole("button")).toHaveLength(1);
      expect(menu.getByRole("button", { name: "Excluir" })).toBeDisabled();
      expect(menu.getByText("Excluir")).toHaveStyle({
        fontFamily: fontFamily.display.medium,
        fontSize: 14
      });
      expect(screen.queryByText("Denunciar")).toBeNull();
      expect(screen.queryByText("Não interessado")).toBeNull();
      expect(onReport).not.toHaveBeenCalled();
    });

    it("stays closed while the signed-in user is unknown", () => {
      renderCard(BASE_ITEM, jest.fn(), undefined, jest.fn(), false, "unknown");

      const more = screen.getByLabelText("Mais opções");
      expect(more).toBeDisabled();
      fireEvent.press(more);

      expect(screen.queryByTestId("recorda-card-menu")).toBeNull();
      expect(screen.queryByText("Denunciar")).toBeNull();
    });

    it("closes on a tap outside it and on the Android back button", () => {
      renderMenu("other");
      fireEvent.press(screen.getByTestId("recorda-card-menu-backdrop"));
      expect(screen.queryByTestId("recorda-card-menu")).toBeNull();

      fireEvent.press(screen.getByLabelText("Mais opções"));
      fireEvent(screen.UNSAFE_getByType(Modal), "requestClose");
      expect(screen.queryByTestId("recorda-card-menu")).toBeNull();
    });
  });

  it("renders an empty date when created_at is not a valid ISO string", () => {
    renderCard({ ...BASE_ITEM, created_at: "not-a-date" });

    expect(screen.queryByText(/janeiro|fevereiro|março/i)).toBeNull();
  });

  it("toggles like immediately and calls the server handler", async () => {
    const onToggleLike = jest.fn().mockResolvedValue(undefined);
    renderCard(
      { ...BASE_ITEM, is_liked: false, likes_count: 12 },
      jest.fn(),
      undefined,
      onToggleLike
    );

    expect(screen.getByText("12")).toBeTruthy();
    const likeButton = screen.getByTestId("like-button-recorda-1");
    fireEvent.press(likeButton);

    expect(screen.getByText("13")).toBeTruthy();
    expect(likeButton).toBeSelected();
    await waitFor(() => expect(onToggleLike).toHaveBeenCalledWith(true));
  });

  it("likes on a double tap on the media and pops the big heart", async () => {
    const onToggleLike = jest.fn().mockResolvedValue(undefined);
    renderCard(BASE_ITEM, jest.fn(), undefined, onToggleLike);
    const media = screen.getByTestId("recorda-media-press");

    fireEvent.press(media);
    expect(onToggleLike).not.toHaveBeenCalled();
    expect(screen.queryByTestId("recorda-like-burst")).toBeNull();

    fireEvent.press(media);

    expect(screen.getByTestId("recorda-like-burst")).toBeTruthy();
    expect(screen.getByText("13")).toBeTruthy();
    expect(screen.getByTestId("like-button-recorda-1")).toBeSelected();
    await waitFor(() => expect(onToggleLike).toHaveBeenCalledWith(true));
  });

  it("never unlikes on a double tap on a post already liked", () => {
    const onToggleLike = jest.fn().mockResolvedValue(undefined);
    renderCard({ ...BASE_ITEM, is_liked: true }, jest.fn(), undefined, onToggleLike);
    const media = screen.getByTestId("recorda-media-press");

    fireEvent.press(media);
    fireEvent.press(media);

    expect(screen.getByTestId("recorda-like-burst")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByTestId("like-button-recorda-1")).toBeSelected();
    expect(onToggleLike).not.toHaveBeenCalled();
  });

  it("treats two taps far apart as two single taps", () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000);
    const onToggleLike = jest.fn().mockResolvedValue(undefined);
    renderCard(BASE_ITEM, jest.fn(), undefined, onToggleLike);
    const media = screen.getByTestId("recorda-media-press");

    fireEvent.press(media);
    now.mockReturnValue(1_400);
    fireEvent.press(media);

    expect(onToggleLike).not.toHaveBeenCalled();
    expect(screen.queryByTestId("recorda-like-burst")).toBeNull();
    now.mockRestore();
  });

  it("undoes a double-tap like the server refuses", async () => {
    const onToggleLike = jest.fn().mockRejectedValue(new Error("offline"));
    renderCard(BASE_ITEM, jest.fn(), undefined, onToggleLike);
    const media = screen.getByTestId("recorda-media-press");

    fireEvent.press(media);
    fireEvent.press(media);

    await waitFor(() => {
      expect(screen.getByText("12")).toBeTruthy();
      expect(screen.getByTestId("like-button-recorda-1")).not.toBeSelected();
    });
  });

  it("reverts the optimistic like when the server request fails", async () => {
    const onToggleLike = jest.fn().mockRejectedValue(new Error("offline"));
    renderCard(
      { ...BASE_ITEM, is_liked: false, likes_count: 12 },
      jest.fn(),
      undefined,
      onToggleLike
    );

    const likeButton = screen.getByTestId("like-button-recorda-1");
    fireEvent.press(likeButton);
    expect(screen.getByText("13")).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText("12")).toBeTruthy();
      expect(likeButton).not.toBeSelected();
    });
  });
});

describe("RecordaCard daily theme", () => {
  it("labels a Recorda that answered the daily theme", () => {
    renderCard({ ...BASE_ITEM, theme: { theme_id: "th-1", title: "Música de viagem" } });
    expect(screen.getByTestId(`recorda-theme-${BASE_ITEM.recorda_id}`)).toBeTruthy();
    expect(screen.getByLabelText("Tema do dia: Música de viagem")).toBeTruthy();
  });

  it("shows no label without a theme", () => {
    renderCard({ ...BASE_ITEM, theme: null });
    expect(screen.queryByTestId(`recorda-theme-${BASE_ITEM.recorda_id}`)).toBeNull();
  });
});

describe("RecordaCard pinch zoom", () => {
  it("lets a photo be pinched up to 3x inside its frame, without fighting the feed", () => {
    renderCard(BASE_ITEM);

    const zoom = screen.getByTestId("recorda-media-zoom");
    expect(zoom).toHaveProp("maximumZoomScale", 3);
    expect(zoom).toHaveProp("minimumZoomScale", 1);
    expect(zoom).toHaveProp("bounces", false);
    expect(zoom).toHaveProp("scrollsToTop", false);
    expect(within(zoom).getByTestId("recorda-media-image")).toBeTruthy();
  });

  it("goes back to 1x when the pinch ends", () => {
    renderCard(BASE_ITEM);
    const zoomTo = jest.fn();
    const scrollView = screen
      .UNSAFE_getAllByType(ScrollView)
      .find((node) => node.props.testID === "recorda-media-zoom");
    (scrollView?.instance as { scrollResponderZoomTo: unknown }).scrollResponderZoomTo = zoomTo;
    const zoom = screen.getByTestId("recorda-media-zoom");
    fireEvent(zoom, "layout", { nativeEvent: { layout: { height: 400, width: 300, x: 0, y: 0 } } });

    fireEvent(zoom, "scrollEndDrag", { nativeEvent: { zoomScale: 1 } });
    expect(zoomTo).not.toHaveBeenCalled();

    fireEvent(zoom, "scrollEndDrag", { nativeEvent: { zoomScale: 2.2 } });
    expect(zoomTo).toHaveBeenCalledWith(
      expect.objectContaining({ animated: true, height: 400, width: 300, x: 0, y: 0 })
    );
  });

  it("leaves videos out of the zoom", () => {
    renderCard({ ...BASE_ITEM, media_type: "VIDEO", media_url: "https://cdn.example.com/v.mp4" });

    expect(screen.queryByTestId("recorda-media-zoom")).toBeNull();
  });
});
