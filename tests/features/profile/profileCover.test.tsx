import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";

import { ProfileCoverHeader } from "@/features/profile/components/ProfileCoverHeader";
import { StreakBadge } from "@/features/profile/components/StreakBadge";
import { profileCoverImages } from "@/features/profile/utils/profileCoverImages";
import { i18n } from "@/i18n";
import { AUTH_TOKEN_QUERY_KEY } from "@/services/api";
import { colors } from "@/theme";

import { mockAudioPlayer, resetAudioMock } from "../../mocks/expoAudio";

const SONG = {
  artist_name: "Muse",
  cover_url: "https://cdn/starlight.jpg",
  deezer_track_id: "3135553",
  preview_url: "https://cdn/starlight.mp3",
  title: "Starlight"
};

describe("profileCoverImages", () => {
  it("puts the favorite song first, then artists, then Recorda songs, without repeats", () => {
    expect(
      profileCoverImages(
        SONG,
        [{ pictureUrl: "https://cdn/a1.jpg" }, { pictureUrl: null }, {}],
        [
          { song_cover_url: "https://cdn/starlight.jpg" },
          { song_cover_url: "" },
          { song_cover_url: "https://cdn/r1.jpg" }
        ]
      )
    ).toEqual(["https://cdn/starlight.jpg", "https://cdn/a1.jpg", "https://cdn/r1.jpg"]);
  });

  it("keeps at most four pictures and handles a profile with nothing chosen", () => {
    const many = ["1", "2", "3", "4", "5"].map((id) => ({
      song_cover_url: `https://cdn/${id}.jpg`
    }));
    expect(profileCoverImages(null, [], many)).toHaveLength(4);
    expect(profileCoverImages({ ...SONG, cover_url: "" }, [], [])).toEqual([]);
  });
});

function renderHeader(props: Partial<Parameters<typeof ProfileCoverHeader>[0]> = {}) {
  const client = new QueryClient();
  client.setQueryData(AUTH_TOKEN_QUERY_KEY, null);
  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <ProfileCoverHeader
          avatarUrl={null}
          coverHeight={240}
          coverImageUrls={[]}
          favoriteSong={{
            artistName: "Muse",
            coverUrl: SONG.cover_url,
            previewUrl: SONG.preview_url,
            title: "Starlight"
          }}
          name="Natalia Yuk"
          username="natalia"
          {...props}
        />
      </I18nextProvider>
    </QueryClientProvider>
  );
}

describe("ProfileCoverHeader", () => {
  beforeEach(() => resetAudioMock());

  it("falls back to a green gradient cover without pictures", () => {
    renderHeader();

    expect(screen.getByTestId("profile-cover-empty", { includeHiddenElements: true })).toBeTruthy();
  });

  it("plays and pauses the favorite song preview from the mini player", () => {
    renderHeader();

    const toggle = screen.getByLabelText("Ouvir música favorita");
    fireEvent.press(toggle);
    expect(mockAudioPlayer.replace).toHaveBeenCalledWith("https://cdn/starlight.mp3");
    expect(mockAudioPlayer.play).toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText("Pausar música favorita"));
    expect(mockAudioPlayer.pause).toHaveBeenCalled();
    expect(screen.getByLabelText("Ouvir música favorita")).toBeTruthy();
  });

  it("shows the edit badge only when the avatar can be edited", () => {
    const onEdit = jest.fn();
    renderHeader({ onEditAvatar: onEdit });

    fireEvent.press(screen.getByTestId("profile-edit-avatar"));
    expect(onEdit).toHaveBeenCalled();
  });
});

describe("StreakBadge compact", () => {
  it("draws the active streak flame in Recorda green, never orange", () => {
    render(
      <I18nextProvider i18n={i18n}>
        <StreakBadge
          compact
          profile={{
            can_view_content: true,
            relationship: { follow_id: null, follow_status: "nenhuma", is_self: true },
            streak: { current_days: 4, published_today: false }
          }}
        />
      </I18nextProvider>
    );

    expect(screen.getByTestId("profile-streak-active")).toHaveStyle({
      backgroundColor: colors.secondary[900]
    });
    expect(screen.getByText("4 dias de streak")).toBeTruthy();
  });
});
