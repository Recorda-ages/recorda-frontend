import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react-native";
import { useEffect } from "react";
import { I18nextProvider } from "react-i18next";
import { AppState, type AppStateStatus } from "react-native";

import { RecordaCard } from "@/features/feed/components/RecordaCard";
import { FeedAudioProvider, useFeedAudioActions } from "@/features/feed/state/FeedAudioContext";
import type { FeedItem } from "@/features/feed/types";
import { CapturedMedia } from "@/features/recorda-creation/components/CapturedMedia";
import { ScreenVisibilityProvider } from "@/hooks/ScreenVisibilityContext";
import { i18n } from "@/i18n";

import { mockUseVideoPlayer, resetVideoMock } from "../../mocks/expoVideo";

type NavigationListener = () => void;
const mockListeners: Record<string, NavigationListener[]> = {};

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({
    addListener: (event: string, listener: NavigationListener) => {
      (mockListeners[event] ??= []).push(listener);
      return () => undefined;
    },
    goBack: jest.fn(),
    navigate: jest.fn()
  }),
  useRoute: () => ({ params: { type: "video", uri: "file://clip.mp4" } })
}));

jest.mock("@/features/recorda-creation/context/RecordaDraftContext", () => ({
  useRecordaDraft: () => ({ setMedia: jest.fn() })
}));

const VIDEO_ITEM: FeedItem = {
  author: { profile_picture_url: null, user_id: "user-1", username: "lucas" },
  created_at: "2026-01-01T12:00:00Z",
  description: "",
  is_liked: false,
  likes_count: 0,
  media_type: "VIDEO",
  media_url: "https://cdn.example.com/media.mp4",
  recorda_id: "recorda-1",
  song_artist_name: "Artist",
  song_cover_url: "",
  song_preview_url: null,
  song_title: "Song"
};

// Like the real hook: one player instance across renders.
const player = {
  addListener: () => ({ remove: () => undefined }),
  loop: false,
  muted: false,
  pause: jest.fn(),
  play: jest.fn(),
  playing: false,
  status: "readyToPlay"
};

const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });

let appStateListener: ((state: AppStateStatus) => void) | undefined;

beforeEach(() => {
  player.pause.mockClear();
  player.play.mockClear();
  for (const key of Object.keys(mockListeners)) delete mockListeners[key];
  mockUseVideoPlayer.mockImplementation(() => player);
  appStateListener = undefined;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appStateListener = listener;
    return { remove: () => undefined };
  });
});

afterEach(() => {
  queryClient.clear();
  resetVideoMock();
  jest.restoreAllMocks();
});

function lastCall() {
  const play = player.play.mock.invocationCallOrder.at(-1) ?? 0;
  const pause = player.pause.mock.invocationCallOrder.at(-1) ?? 0;
  return play > pause ? "play" : "pause";
}

function FocusCard() {
  const { setActivePreview } = useFeedAudioActions();
  useEffect(() => setActivePreview("recorda-1", null), [setActivePreview]);
  return null;
}

function FeedCard({ visible }: { visible: boolean }) {
  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <FeedAudioProvider>
          <FocusCard />
          <ScreenVisibilityProvider visible={visible}>
            <RecordaCard
              item={VIDEO_ITEM}
              onAuthorPress={jest.fn()}
              onComment={jest.fn()}
              onPress={jest.fn()}
              onReport={jest.fn()}
              onToggleLike={jest.fn()}
              ownership="other"
            />
          </ScreenVisibilityProvider>
        </FeedAudioProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}

describe("feed card video", () => {
  it("pauses while another screen covers the feed and resumes when it comes back", () => {
    const { rerender } = render(<FeedCard visible />);
    expect(lastCall()).toBe("play");

    rerender(<FeedCard visible={false} />);
    expect(lastCall()).toBe("pause");

    rerender(<FeedCard visible />);
    expect(lastCall()).toBe("play");
  });

  it("pauses while the app is in the background", () => {
    render(<FeedCard visible />);
    expect(lastCall()).toBe("play");

    act(() => appStateListener?.("background"));
    expect(lastCall()).toBe("pause");

    act(() => appStateListener?.("active"));
    expect(lastCall()).toBe("play");
  });
});

describe("video shot in the camera frame", () => {
  // The camera passes `active` as "on screen and in front": it is off under the music
  // picker and while the app is in the background.
  const shot = { type: "video" as const, uri: "file://video.mp4" };

  it("stops under the music picker instead of playing over the song previews", () => {
    const { rerender } = render(<CapturedMedia active shot={shot} />);
    expect(lastCall()).toBe("play");

    rerender(<CapturedMedia active={false} shot={shot} />);
    expect(lastCall()).toBe("pause");

    rerender(<CapturedMedia active shot={shot} />);
    expect(lastCall()).toBe("play");
  });
});
