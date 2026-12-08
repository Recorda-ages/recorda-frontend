import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import * as registerApi from "@/features/auth/api/register";
import { getStartedService } from "@/features/get-started/api/getStartedService";
import * as Haptics from "expo-haptics";
import { FirstTrendScreen } from "@/features/get-started/screens/FirstTrendScreen";
import { SignUpDetailsScreen } from "@/features/get-started/screens/SignUpDetailsScreen";
import { SignUpHandleScreen } from "@/features/get-started/screens/SignUpHandleScreen";
import { SignUpIntroScreen } from "@/features/get-started/screens/SignUpIntroScreen";
import { WelcomeScreen } from "@/features/get-started/screens/WelcomeScreen";
import { firstTrendDraft } from "@/features/get-started/state/firstTrendDraft";
import { trendService } from "@/features/trends/api/trendService";
import { ApiError } from "@/services/api";

import {
  apiError,
  buildCurrentTrend,
  buildResponse,
  renderWithProviders
} from "../trends/trendFixtures";
import { DRAFT } from "./getStartedFixtures";

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockReset = jest.fn();
let mockParams: Record<string, unknown> | undefined;

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate, reset: mockReset }),
  useRoute: () => ({ name: "Route", params: mockParams })
}));

jest.mock("@/services/storage", () => ({
  secureStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    removeItem: jest.fn().mockResolvedValue(undefined),
    setItem: jest.fn().mockResolvedValue(undefined)
  }
}));

const SESSION = {
  access_token: "jwt",
  token_type: "bearer",
  user: {
    language: "pt-BR" as const,
    name: "Maria Clara",
    onboarding_completed: false,
    role: "USER" as const,
    user_id: "new-1",
    username: "maria.clara"
  }
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = undefined;
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
});
afterEach(() => {
  jest.restoreAllMocks();
  firstTrendDraft.clear();
});

describe("WelcomeScreen", () => {
  it("shows the promise over the album wall and leads to the first trend or sign-in", async () => {
    jest.spyOn(getStartedService, "getWelcomeCovers").mockResolvedValue(["a.jpg", "b.jpg"]);
    renderWithProviders(<WelcomeScreen />, undefined);

    expect(screen.getByText("As músicas que você ama contam a sua história.")).toBeTruthy();
    expect(
      await screen.findByTestId("welcome-album-wall", { includeHiddenElements: true })
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId("welcome-start"));
    expect(mockNavigate).toHaveBeenCalledWith("FirstTrend");
    fireEvent.press(screen.getByTestId("welcome-sign-in"));
    expect(mockNavigate).toHaveBeenCalledWith("Login");
  });

  it("keeps the wall still when the system asks for less motion, and hides it without covers", async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
    const covers = jest.spyOn(getStartedService, "getWelcomeCovers").mockResolvedValue([]);
    renderWithProviders(<WelcomeScreen />);

    await waitFor(() => expect(covers).toHaveBeenCalled());
    expect(screen.queryByTestId("welcome-album-wall", { includeHiddenElements: true })).toBeNull();
  });
});

describe("FirstTrendScreen", () => {
  it("keeps the trend hidden until the record lands", async () => {
    // Held before the spin starts: the test Animated finishes at once, so this is the
    // only moment before the landing that a test can see.
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockReturnValue(new Promise(() => {}));
    jest
      .spyOn(getStartedService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend({ item_count: 1, title: "Um álbum perfeito" }));
    renderWithProviders(<FirstTrendScreen />);

    expect(await screen.findByText("Tocando a trend da semana")).toBeTruthy();
    expect(screen.getByTestId("record-draw", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByLabelText("Um álbum perfeito")).toBeNull();
    expect(screen.getByTestId("first-trend-start")).toBeDisabled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("reveals the trend of the week and opens its editor", async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
    jest
      .spyOn(getStartedService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend({ item_count: 1, title: "Um álbum perfeito" }));
    renderWithProviders(<FirstTrendScreen />);

    expect(await screen.findByLabelText("Um álbum perfeito", {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.getByText("A trend da semana é…")).toBeTruthy();
    expect(screen.getByText("1 álbum")).toBeTruthy();
    // Haptics only, no sound.
    expect(Haptics.impactAsync).toHaveBeenCalled();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith("success");
    fireEvent.press(screen.getByTestId("first-trend-start"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendBuild", {
      firstTrend: true,
      trendId: "trend-1"
    });

    // The automatic step does not open the editor a second time.
    await act(() => new Promise((resolve) => setTimeout(resolve, 1200)));
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it("opens the editor on its own a moment after the trend lands", async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
    jest.spyOn(getStartedService, "getCurrentTrend").mockResolvedValue(buildCurrentTrend());
    renderWithProviders(<FirstTrendScreen />);

    await waitFor(
      () =>
        expect(mockNavigate).toHaveBeenCalledWith("TrendBuild", {
          firstTrend: true,
          trendId: "trend-1"
        }),
      { timeout: 4000 }
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it("goes on to the account when trends are off", async () => {
    jest.spyOn(getStartedService, "getCurrentTrend").mockResolvedValue(null);
    renderWithProviders(<FirstTrendScreen />);

    fireEvent.press(await screen.findByTestId("first-trend-create-account"));
    expect(mockNavigate).toHaveBeenCalledWith("SignUpIntro");
  });

  it("offers a retry when the trend can't load", async () => {
    const get = jest.spyOn(getStartedService, "getCurrentTrend").mockRejectedValue(apiError(500));
    renderWithProviders(<FirstTrendScreen />);

    fireEvent.press(await screen.findByTestId("first-trend-retry", {}, { timeout: 4000 }));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
    fireEvent.press(screen.getByLabelText("Voltar"));
    expect(mockGoBack).toHaveBeenCalled();
  });
});

describe("SignUpIntroScreen", () => {
  it("shows the card waiting to be posted and keeps it when the person says not now", () => {
    firstTrendDraft.set(DRAFT);
    renderWithProviders(<SignUpIntroScreen />);

    expect(screen.getByTestId("sign-up-intro-card")).toBeTruthy();
    expect(screen.getByText("Sua primeira trend está pronta. Falta postar.")).toBeTruthy();
    fireEvent.press(screen.getByTestId("sign-up-intro-not-now"));
    expect(
      screen.getByText("Seu card continua aqui. Você pode compartilhar sem conta.")
    ).toBeTruthy();
    expect(mockGoBack).toHaveBeenCalled();
    expect(firstTrendDraft.get()).toBe(DRAFT);
  });

  it("without a card, leads to e-mail sign-up or sign-in", () => {
    renderWithProviders(<SignUpIntroScreen />);

    expect(screen.queryByTestId("sign-up-intro-card")).toBeNull();
    fireEvent.press(screen.getByTestId("sign-up-intro-email"));
    expect(mockNavigate).toHaveBeenCalledWith("SignUpDetails");
    fireEvent.press(screen.getByTestId("sign-up-intro-sign-in"));
    expect(mockNavigate).toHaveBeenCalledWith("Login");
    fireEvent.press(screen.getByTestId("sign-up-intro-not-now"));
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("has a floating back button instead of a header bar", () => {
    renderWithProviders(<SignUpIntroScreen />);

    expect(screen.queryByText("Criar conta", { exact: true })).toBeNull();
    mockGoBack.mockClear();
    fireEvent.press(screen.getByTestId("sign-up-intro-screen-back"));
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});

describe("SignUpDetailsScreen", () => {
  it("checks name, e-mail and password in that order, one message at a time", () => {
    renderWithProviders(<SignUpDetailsScreen />);
    const next = () => fireEvent.press(screen.getByTestId("sign-up-details-continue"));

    next();
    expect(screen.getByText("Informe seu nome.")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("sign-up-name"), "Maria Clara");
    expect(screen.queryByText("Informe seu nome.")).toBeNull();

    fireEvent.changeText(screen.getByTestId("sign-up-email"), "maria@");
    next();
    expect(screen.getByText("Confira o e-mail.")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("sign-up-email"), " maria@exemplo.com ");

    fireEvent.changeText(screen.getByTestId("sign-up-password"), "1234");
    expect(screen.getByText("Pelo menos 8 caracteres.")).toBeTruthy();
    next();
    expect(screen.getByText("A senha precisa de pelo menos 8 caracteres.")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("sign-up-password"), "12345678");
    expect(screen.getByText("Senha válida")).toBeTruthy();

    next();
    expect(mockNavigate).toHaveBeenCalledWith("SignUpHandle", {
      email: "maria@exemplo.com",
      name: "Maria Clara",
      password: "12345678",
      suggestion: "maria.clara"
    });
  });
});

describe("SignUpHandleScreen", () => {
  const PARAMS = {
    email: "maria@exemplo.com",
    name: "Maria Clara",
    password: "12345678",
    suggestion: "maria.clara"
  };

  beforeEach(() => {
    mockParams = PARAMS;
  });

  it("says as it is typed whether the @ works and is free", async () => {
    jest
      .spyOn(getStartedService, "checkUsername")
      .mockImplementation(async (username) => ({ available: username !== "ana", username }));
    renderWithProviders(<SignUpHandleScreen />);
    const input = screen.getByTestId("sign-up-username");

    expect(await screen.findByText("@maria.clara está disponível")).toBeTruthy();
    expect(screen.getByText("@maria.clara")).toBeTruthy();

    fireEvent.changeText(input, "@An");
    expect(screen.getByText("Use pelo menos 3 caracteres")).toBeTruthy();
    expect(screen.getByTestId("sign-up-handle-submit")).toBeDisabled();

    fireEvent.changeText(input, "ana-b");
    expect(screen.getByText("Só letras minúsculas, números, ponto e _")).toBeTruthy();

    fireEvent.changeText(input, "ana");
    expect(await screen.findByText("@ana já está em uso")).toBeTruthy();
    expect(screen.getByTestId("sign-up-handle-submit")).toBeDisabled();
  });

  it("creates the account, posts the waiting card and opens music onboarding", async () => {
    firstTrendDraft.set(DRAFT);
    jest.spyOn(getStartedService, "checkUsername").mockResolvedValue(null);
    const register = jest.spyOn(registerApi, "registerUser").mockResolvedValue(SESSION);
    const create = jest.spyOn(trendService, "createResponse").mockResolvedValue(buildResponse());
    renderWithProviders(<SignUpHandleScreen />);

    fireEvent.press(screen.getByText("Criar conta e postar"));

    await waitFor(() =>
      expect(mockReset).toHaveBeenCalledWith({
        index: 0,
        routes: [{ name: "OnboardingArtists" }]
      })
    );
    expect(register).toHaveBeenCalledWith({
      email: "maria@exemplo.com",
      language: "pt-BR",
      name: "Maria Clara",
      password: "12345678",
      username: "maria.clara"
    });
    expect(create).toHaveBeenCalledWith("trend-1", DRAFT.payload);
    expect(screen.getByText("Conta criada. Seu card está no seu perfil.")).toBeTruthy();
  });

  it("tells when the card couldn't be posted, and when there was none", async () => {
    jest.spyOn(getStartedService, "checkUsername").mockResolvedValue(null);
    jest.spyOn(registerApi, "registerUser").mockResolvedValue(SESSION);
    jest.spyOn(trendService, "createResponse").mockRejectedValue(apiError(502));

    firstTrendDraft.set(DRAFT);
    const { unmount } = renderWithProviders(<SignUpHandleScreen />);
    fireEvent.press(screen.getByTestId("sign-up-handle-submit"));
    expect(
      await screen.findByText(
        "Não foi possível postar seu card agora. A trend da semana continua aberta para você."
      )
    ).toBeTruthy();
    unmount();

    renderWithProviders(<SignUpHandleScreen />);
    expect(screen.getAllByText("Criar conta")).toHaveLength(2);
    fireEvent.press(screen.getByTestId("sign-up-handle-submit"));
    expect(await screen.findByText("Conta criada. Boas-vindas ao Recorda.")).toBeTruthy();
  });

  it("explains conflicts and failures without losing what was typed", async () => {
    jest.spyOn(getStartedService, "checkUsername").mockResolvedValue(null);
    const conflict = (field: string) =>
      new ApiError("CONFLICT", "Conflict", 409, { fields: [{ field, message: "taken" }] });
    const register = jest
      .spyOn(registerApi, "registerUser")
      .mockRejectedValueOnce(conflict("email"))
      .mockRejectedValueOnce(apiError(500))
      .mockRejectedValueOnce(new ApiError("NETWORK_ERROR", "offline", 0, null))
      .mockRejectedValueOnce(conflict("username"));
    renderWithProviders(<SignUpHandleScreen />);
    const submit = () => fireEvent.press(screen.getByTestId("sign-up-handle-submit"));

    submit();
    expect(
      await screen.findByText("Esse e-mail já tem uma conta. Volte e use outro, ou entre com ele.")
    ).toBeTruthy();
    submit();
    expect(
      await screen.findByText("Não foi possível criar a conta agora. Tente novamente.")
    ).toBeTruthy();
    submit();
    expect(
      await screen.findByText("Sem conexão. Confira a internet e tente novamente.")
    ).toBeTruthy();
    submit();
    expect(await screen.findByText("@maria.clara já está em uso")).toBeTruthy();
    expect(register).toHaveBeenCalledTimes(4);
    expect(mockReset).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(screen.getByLabelText("Voltar"));
    });
    expect(mockGoBack).toHaveBeenCalled();
  });
});
