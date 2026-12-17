import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { Share } from "react-native";

import { ToastProvider } from "@/components/ui";
import { DailySongCard, DailySongGameScreen } from "@/features/daily-song-game";
import { dailySongService } from "@/features/daily-song-game/services/dailySongService";
import type {
  DailySongGuessResponse,
  DailySongToday,
  Guess
} from "@/features/daily-song-game/types";
import { formatCountdown, resultSquares, shareText } from "@/features/daily-song-game/utils/result";
import { musicService } from "@/features/music/services/musicService";
import { i18n } from "@/i18n";
import { ApiError } from "@/services/api";

import { mockAudioPlayer, resetAudioMock } from "../../mocks/expoAudio";

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate })
}));

jest.mock("@/features/daily-song-game/services/dailySongService", () => ({
  dailySongService: {
    audioUrl: (seconds: number) => `https://api.test/games/daily-song/today/audio?s=${seconds}`,
    getFriends: jest.fn(),
    getStats: jest.fn(),
    getToday: jest.fn(),
    guess: jest.fn()
  }
}));

jest.mock("@/features/music/services/musicService", () => ({
  musicService: { searchTracks: jest.fn() }
}));

const service = jest.mocked(dailySongService);
const searchTracks = jest.mocked(musicService.searchTracks);

const CLIPS = [1, 2, 4, 7, 11, 16];

function today(overrides: Partial<DailySongToday> = {}): DailySongToday {
  return {
    answer: null,
    attempts_used: 0,
    clip_seconds: CLIPS,
    game_date: "2026-12-16",
    game_number: 47,
    guesses: [],
    next_game_at: "2026-12-17T03:00:00Z",
    status: "playing",
    unlocked_seconds: 1,
    ...overrides
  };
}

const ANSWER = {
  album_title: "Litoral Norte",
  artist: "Banda Farol",
  cover_url: "https://cdn.test/cover.jpg",
  deezer_track_id: "99",
  title: "Maré Alta"
};

const WRONG: Guess = {
  result: "wrong",
  track: { artist: "Céu de Abril", deezer_track_id: "11", title: "Ainda Ontem" }
};
const ARTIST: Guess = {
  result: "artist",
  track: { artist: "Banda Farol", deezer_track_id: "12", title: "Luz de Farol" }
};

const STATS = {
  best_streak: 11,
  current_streak: 6,
  distribution: [0, 1, 2, 3, 0, 1],
  played: 47,
  win_rate: 0.81,
  won: 38
};

function wrap(children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      queries: { gcTime: Infinity, retry: false }
    }
  });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  resetAudioMock();
  await i18n.changeLanguage("pt-BR");
  service.getFriends.mockResolvedValue({ items: [] });
  service.getStats.mockResolvedValue(STATS);
  searchTracks.mockResolvedValue([]);
});

describe("result helpers", () => {
  it("shares only the number, the score and the squares", () => {
    const game = today({
      answer: ANSWER,
      attempts_used: 3,
      guesses: [WRONG, { result: "skip", track: null }, { ...ARTIST, result: "correct" }],
      status: "won"
    });
    const text = shareText(game, "Adivinha o som");
    expect(text).toBe("Adivinha o som #47 3/6\n🟥⬜🟩⬛⬛⬛");
    expect(text).not.toContain("Maré");
  });

  it("scores a lost game as X", () => {
    const game = today({ attempts_used: 6, guesses: Array(6).fill(WRONG), status: "lost" });
    expect(shareText(game, "Adivinha o som")).toBe("Adivinha o som #47 X/6\n🟥🟥🟥🟥🟥🟥");
  });

  it("pads the squares and formats the countdown", () => {
    expect(resultSquares(["artist"])).toBe("🟨⬛⬛⬛⬛⬛");
    expect(formatCountdown(14 * 3600_000 + 22 * 60_000 + 8_000)).toBe("14:22:08");
    expect(formatCountdown(-5)).toBe("00:00:00");
  });
});

describe("DailySongCard", () => {
  it("invites to play with the streak and friends who played", async () => {
    service.getToday.mockResolvedValue(today());
    service.getFriends.mockResolvedValue({
      items: [
        {
          attempts_used: 2,
          results: ["wrong", "correct"],
          status: "won",
          user: { profile_picture_url: null, user_id: "u1", username: "marina" }
        }
      ]
    });
    const onPlay = jest.fn();
    wrap(<DailySongCard onPlay={onPlay} />);

    expect(await screen.findByText("Adivinha o som")).toBeTruthy();
    expect(screen.getByText("Nº 47")).toBeTruthy();
    expect(screen.getByText("Jogar")).toBeTruthy();
    expect(await screen.findByText("Sequência 6 dias")).toBeTruthy();
    expect(await screen.findByLabelText("1 amigo já jogou hoje")).toBeTruthy();
    fireEvent.press(screen.getByTestId("daily-song-card-open"));
    expect(onPlay).toHaveBeenCalled();
  });

  it("shows the result once played", async () => {
    service.getToday.mockResolvedValue(
      today({ answer: ANSWER, attempts_used: 3, status: "won", unlocked_seconds: 16 })
    );
    wrap(<DailySongCard onPlay={jest.fn()} />);
    expect(await screen.findByText("Você acertou em 3")).toBeTruthy();
    expect(screen.getByText("Ver resultado")).toBeTruthy();
  });

  it("stays out of the Search tab when there is no game today", async () => {
    service.getToday.mockRejectedValue(new ApiError("not_found", "no game", 404, null));
    wrap(<DailySongCard onPlay={jest.fn()} />);
    await waitFor(() => expect(service.getToday).toHaveBeenCalled());
    expect(screen.queryByTestId("daily-song-card")).toBeNull();
  });
});

describe("DailySongGameScreen", () => {
  it("shows the clip length and its cuts", async () => {
    service.getToday.mockResolvedValue(
      today({ attempts_used: 2, guesses: [WRONG, WRONG], unlocked_seconds: 4 })
    );
    wrap(<DailySongGameScreen />);
    expect(await screen.findByLabelText("0 de 4 segundos")).toBeTruthy();
    expect(screen.getByTestId("daily-song-timeline", { includeHiddenElements: true })).toBeTruthy();
  });

  it("plays only the unlocked clip, with the auth header source", async () => {
    service.getToday.mockResolvedValue(today());
    wrap(<DailySongGameScreen />);

    const play = await screen.findByLabelText("Tocar trecho de 1 segundo");
    fireEvent.press(play);
    expect(mockAudioPlayer.replace).toHaveBeenCalledWith(
      expect.objectContaining({ uri: "https://api.test/games/daily-song/today/audio?s=1" })
    );
    expect(mockAudioPlayer.play).toHaveBeenCalled();
    expect(screen.getByLabelText("Parar")).toBeTruthy();
    expect(screen.getByLabelText("Pular, mais 1 segundo")).toBeTruthy();
  });

  it("skips: the clip grows and the slot says so", async () => {
    service.getToday.mockResolvedValue(today());
    service.guess.mockResolvedValue({
      ...today({
        attempts_used: 1,
        guesses: [{ result: "skip", track: null }],
        unlocked_seconds: 2
      }),
      last_result: "skip"
    } satisfies DailySongGuessResponse);
    wrap(<DailySongGameScreen />);

    fireEvent.press(await screen.findByTestId("daily-song-skip"));
    await waitFor(() => expect(service.guess).toHaveBeenCalledWith({ skip: true }));
    expect(await screen.findByText("+1s de sulco")).toBeTruthy();
    expect(screen.getByText("Pulou")).toBeTruthy();
    expect(screen.getByLabelText("Tocar trecho de 2 segundos")).toBeTruthy();
  });

  it("guesses a track from the music search and marks a miss and the right artist", async () => {
    service.getToday.mockResolvedValue(
      today({ attempts_used: 1, guesses: [WRONG], unlocked_seconds: 2 })
    );
    searchTracks.mockResolvedValue([
      {
        album: "Litoral Norte",
        artist: "Banda Farol",
        cover_url: null,
        genre_id: null,
        id: 12,
        preview_url: null,
        title: "Luz de Farol"
      },
      {
        album: "x",
        artist: "Céu de Abril",
        cover_url: null,
        genre_id: null,
        id: 11,
        preview_url: null,
        title: "Ainda Ontem"
      }
    ]);
    service.guess.mockResolvedValue({
      ...today({ attempts_used: 2, guesses: [WRONG, ARTIST], unlocked_seconds: 4 }),
      last_result: "artist"
    });
    wrap(<DailySongGameScreen />);

    expect(await screen.findByLabelText("Ainda Ontem, de Céu de Abril: Errou")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("daily-song-input"), "farol");
    // The track already guessed is not offered again.
    const option = await screen.findByTestId("daily-song-option-12");
    expect(screen.queryByTestId("daily-song-option-11")).toBeNull();
    fireEvent.press(option);

    await waitFor(() => expect(service.guess).toHaveBeenCalledWith({ deezer_track_id: "12" }));
    expect(
      await screen.findByLabelText("Luz de Farol, de Banda Farol: Artista certo")
    ).toBeTruthy();
    expect(screen.getByTestId("daily-song-slot-1-artist")).toBeTruthy();
    expect(screen.getByTestId("daily-song-slot-0-wrong")).toBeTruthy();
  });

  it("tells when a guess does not count", async () => {
    service.getToday.mockResolvedValue(today());
    service.guess.mockRejectedValue(new ApiError("invalid", "repeated", 422, null));
    wrap(<DailySongGameScreen />);
    fireEvent.press(await screen.findByTestId("daily-song-skip"));
    expect(await screen.findByText("Esse palpite não vale. Escolha outra música.")).toBeTruthy();
  });

  it("offers to give up on the last try", async () => {
    service.getToday.mockResolvedValue(
      today({ attempts_used: 5, guesses: Array(5).fill(WRONG), unlocked_seconds: 16 })
    );
    wrap(<DailySongGameScreen />);
    expect(await screen.findByLabelText("Desistir e ver a música")).toBeTruthy();
  });

  it("reveals the song, the stamp, the stats and shares without spoiler", async () => {
    const shareSpy = jest
      .spyOn(Share, "share")
      .mockResolvedValue({ action: "sharedAction", activityType: undefined });
    service.getToday.mockResolvedValue(
      today({
        answer: ANSWER,
        attempts_used: 3,
        guesses: [WRONG, ARTIST, { ...ARTIST, result: "correct" }],
        status: "won",
        unlocked_seconds: 16
      })
    );
    wrap(<DailySongGameScreen />);

    expect(await screen.findByTestId("daily-song-reveal")).toBeTruthy();
    expect(screen.getByText("Em 3 tentativas, com 4 segundos")).toBeTruthy();
    expect(screen.getByText("Maré Alta")).toBeTruthy();
    expect(screen.getByText("Banda Farol · Litoral Norte")).toBeTruthy();
    expect(await screen.findByText("6 dias seguidos · 81% de acerto · 47 jogos")).toBeTruthy();
    expect(screen.getByLabelText("3 de 6 tentativas usadas")).toBeTruthy();
    expect(screen.queryByTestId("daily-song-input")).toBeNull();

    await act(async () => {
      fireEvent.press(screen.getByTestId("daily-song-share"));
    });
    expect(shareSpy).toHaveBeenCalledWith({ message: "Adivinha o som #47 3/6\n🟥🟨🟩⬛⬛⬛" });
  });

  it("says it is for tomorrow after a lost game", async () => {
    service.getToday.mockResolvedValue(
      today({ answer: ANSWER, attempts_used: 6, guesses: Array(6).fill(WRONG), status: "lost" })
    );
    wrap(<DailySongGameScreen />);
    expect(await screen.findByText("Ficou para amanhã")).toBeTruthy();
  });

  it("closes", async () => {
    service.getToday.mockResolvedValue(today());
    wrap(<DailySongGameScreen />);
    fireEvent.press(await screen.findByTestId("daily-song-close"));
    expect(mockGoBack).toHaveBeenCalled();
  });
});
