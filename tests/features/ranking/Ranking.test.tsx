import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";

import { RankingScreen, RankingSection } from "@/features/ranking";
import { rankingService } from "@/features/ranking/services/rankingService";
import type { RankingEntry, RankingResponse } from "@/features/ranking/types";
import { i18n } from "@/i18n";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate })
}));

jest.mock("@/features/ranking/services/rankingService", () => ({
  rankingService: { getRanking: jest.fn() }
}));

const getRanking = jest.mocked(rankingService.getRanking);

function entry(position: number, username: string, count: number, change: number | null = null) {
  return {
    name: username.toUpperCase(),
    position,
    position_change: change,
    profile_picture_url: null,
    recordas_count: count,
    user_id: `id-${username}`,
    username
  } satisfies RankingEntry;
}

function response(entries: RankingEntry[], me: Partial<RankingResponse["me"]> = {}) {
  return {
    entries,
    me: {
      name: "Eu",
      position: 7,
      position_change: 2,
      profile_picture_url: null,
      recordas_count: 6,
      user_id: "id-me",
      username: "eu",
      ...me
    },
    period: "week",
    scope: "friends"
  } satisfies RankingResponse;
}

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </I18nextProvider>
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  await i18n.changeLanguage("pt-BR");
});

describe("RankingSection", () => {
  it("shows this week's top 3 among friends and the user's place below", async () => {
    getRanking.mockResolvedValue(
      response([entry(1, "juliaa", 14, 1), entry(2, "marina", 11), entry(3, "pedro", 9, -2)])
    );
    const onOpenRanking = jest.fn();
    const onOpenProfile = jest.fn();
    wrap(<RankingSection onOpenProfile={onOpenProfile} onOpenRanking={onOpenRanking} />);

    expect(await screen.findByText("Ranking da semana")).toBeTruthy();
    expect(getRanking).toHaveBeenCalledWith(
      { limit: 3, period: "week", scope: "friends" },
      expect.anything()
    );
    expect(screen.getByText("@juliaa")).toBeTruthy();
    expect(screen.getByText("▲ 1")).toBeTruthy();
    expect(screen.getByText("▼ 2")).toBeTruthy();
    expect(screen.getByTestId("search-ranking-me")).toHaveTextContent(/7.*você.*6/);

    fireEvent.press(screen.getByTestId("search-ranking-row-id-marina"));
    expect(onOpenProfile).toHaveBeenCalledWith("id-marina");
    fireEvent.press(screen.getByRole("button", { name: "Ver tudo" }));
    expect(onOpenRanking).toHaveBeenCalledTimes(1);
  });

  it("doesn't repeat the user's row when they are in the top 3", async () => {
    getRanking.mockResolvedValue(
      response(
        [entry(1, "eu", 6)].map((item) => ({ ...item, user_id: "id-me" })),
        {
          position: 1
        }
      )
    );
    wrap(<RankingSection onOpenProfile={jest.fn()} onOpenRanking={jest.fn()} />);

    expect(await screen.findByText("você")).toBeTruthy();
    expect(screen.queryByTestId("search-ranking-me")).toBeNull();
  });

  it("invites to post when nobody posted this week", async () => {
    getRanking.mockResolvedValue(response([], { position: null, recordas_count: 0 }));
    wrap(<RankingSection onOpenProfile={jest.fn()} onOpenRanking={jest.fn()} />);

    expect(await screen.findByText(/Ninguém que você segue postou/)).toBeTruthy();
    expect(screen.getByText("Ainda sem Recordas no período")).toBeTruthy();
  });

  it("stays out of the search while it fails", async () => {
    getRanking.mockRejectedValue(new Error("offline"));
    wrap(<RankingSection onOpenProfile={jest.fn()} onOpenRanking={jest.fn()} />);

    await waitFor(() => expect(getRanking).toHaveBeenCalled());
    expect(screen.queryByTestId("search-ranking")).toBeNull();
  });
});

describe("RankingScreen", () => {
  const top = [
    entry(1, "juliaa", 14),
    entry(2, "marina", 11),
    entry(3, "pedro", 9),
    entry(4, "bebel", 8, 1)
  ];

  it("puts the top 3 on the podium, the rest in a list and the user's place at the bottom", async () => {
    getRanking.mockResolvedValue(response(top));
    wrap(<RankingScreen />);

    expect(await screen.findByTestId("ranking-podium")).toBeTruthy();
    expect(screen.getByTestId("ranking-podium-1")).toHaveTextContent(/juliaa.*14 Recordas/);
    expect(screen.getByText("1º lugar")).toBeTruthy();
    expect(screen.getByTestId("ranking-row-id-bebel")).toBeTruthy();
    expect(screen.getByTestId("ranking-me")).toHaveTextContent(/você/);

    fireEvent.press(screen.getByTestId("ranking-podium-2"));
    expect(mockNavigate).toHaveBeenCalledWith("UserProfile", { userId: "id-marina" });
  });

  it("asks again for another period and for everyone", async () => {
    getRanking.mockResolvedValue(response(top));
    wrap(<RankingScreen />);
    await screen.findByTestId("ranking-podium");

    fireEvent.press(screen.getByTestId("ranking-period-month"));
    await waitFor(() =>
      expect(getRanking).toHaveBeenLastCalledWith(
        { limit: 50, period: "month", scope: "friends" },
        expect.anything()
      )
    );
    fireEvent.press(screen.getByTestId("ranking-scope-all"));
    await waitFor(() =>
      expect(getRanking).toHaveBeenLastCalledWith(
        { limit: 50, period: "month", scope: "all" },
        expect.anything()
      )
    );
  });

  it("shows an error with a retry", async () => {
    getRanking.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(response(top));
    wrap(<RankingScreen />);

    fireEvent.press(await screen.findByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByTestId("ranking-podium")).toBeTruthy();
  });

  it("goes back from the header", async () => {
    getRanking.mockResolvedValue(response([]));
    wrap(<RankingScreen />);

    expect(await screen.findByTestId("ranking-empty")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});
