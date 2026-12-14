import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";
import { PaperProvider } from "react-native-paper";

import { ToastProvider } from "@/components/ui";
import { SafeAreaProvider } from "react-native-safe-area-context";

import * as signInApi from "@/features/auth/api/signIn";
import { SignInScreen } from "@/features/auth/screens/SignInScreen";
import { firstTrendDraft } from "@/features/get-started/state/firstTrendDraft";
import { trendService } from "@/features/trends/api/trendService";
import { i18n } from "@/i18n";
import { ApiError } from "@/services/api/errors";
import { secureStorage } from "@/services/storage";
import { paperTheme } from "@/theme";

import { DRAFT } from "../get-started/getStartedFixtures";
import { buildResponse } from "../trends/trendFixtures";

const mockNavigation = {
  getState: jest.fn(() => ({ routes: [{ name: "Welcome" }, { name: "Login" }] })),
  goBack: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  reset: jest.fn()
};

jest.mock("@react-navigation/native", () => {
  const actualNav = jest.requireActual("@react-navigation/native");
  return {
    ...actualNav,
    useNavigation: () => mockNavigation
  };
});

jest.mock("@/services/storage", () => ({
  secureStorage: {
    getItem: jest.fn(),
    removeItem: jest.fn(),
    setItem: jest.fn()
  }
}));

let testQueryClient: QueryClient | null = null;

function renderSignInScreen() {
  testQueryClient = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      queries: { gcTime: Infinity, retry: false }
    }
  });

  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={testQueryClient}>
        <SafeAreaProvider>
          <PaperProvider theme={paperTheme}>
            <ToastProvider>
              <SignInScreen />
            </ToastProvider>
          </PaperProvider>
        </SafeAreaProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );

  return mockNavigation;
}

describe("SignInScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    testQueryClient?.clear();
    testQueryClient = null;
    jest.restoreAllMocks();
  });

  it("renders only username and password fields with recovery and sign-up links", () => {
    renderSignInScreen();

    expect(screen.getByTestId("sign-in-screen")).toBeTruthy();
    expect(screen.getByText("recorda.")).toBeTruthy();
    expect(screen.getByText("Bem-vindo de volta")).toBeTruthy();
    expect(screen.getByTestId("input-username")).toBeTruthy();
    expect(screen.getByTestId("input-password")).toBeTruthy();
    expect(screen.queryByTestId("input-email")).toBeNull();
    expect(screen.queryByTestId("input-name")).toBeNull();
    expect(screen.getByTestId("forgot-password-link")).toBeTruthy();
    expect(screen.getByTestId("sign-up-link")).toBeTruthy();
  });

  it("keeps submit disabled until username and password are filled", async () => {
    const signInSpy = jest.spyOn(signInApi, "signInUser");
    renderSignInScreen();

    const submitButton = screen.getByTestId("submit-button");

    expect(submitButton).toBeDisabled();
    fireEvent.press(submitButton);
    expect(signInSpy).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByTestId("input-username"), "eduardo");
    expect(submitButton).toBeDisabled();

    fireEvent.changeText(screen.getByTestId("input-password"), "senha123");

    await waitFor(() => {
      expect(submitButton).toBeEnabled();
    });
  });

  it("logs in a common account, stores session and redirects to the main tabs", async () => {
    jest.spyOn(signInApi, "signInUser").mockResolvedValueOnce({
      access_token: "jwt_common",
      token_type: "bearer",
      user: {
        role: "USER",
        user_id: "user-1",
        name: "Eduardo",
        onboarding_completed: true,
        username: "eduardo"
      }
    });

    const navigation = renderSignInScreen();

    fireEvent.changeText(screen.getByTestId("input-username"), " eduardo ");
    fireEvent.changeText(screen.getByTestId("input-password"), "senha123");

    await waitFor(() => {
      expect(screen.getByTestId("submit-button")).toBeEnabled();
    });

    fireEvent.press(screen.getByTestId("submit-button"));

    await waitFor(() => {
      expect(signInApi.signInUser).toHaveBeenCalledWith({
        password: "senha123",
        username: "eduardo"
      });
    });

    expect(secureStorage.setItem).toHaveBeenCalledWith("auth_token", "jwt_common");
    expect(secureStorage.setItem).toHaveBeenCalledWith("role", "USER");
    expect(navigation.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [{ name: "Main" }]
    });
  });

  it("sends an account with incomplete musical preferences to onboarding", async () => {
    jest.spyOn(signInApi, "signInUser").mockResolvedValueOnce({
      access_token: "jwt_common",
      token_type: "bearer",
      user: {
        role: "USER",
        user_id: "user-1",
        name: "Eduardo",
        onboarding_completed: false,
        username: "eduardo"
      }
    });

    const navigation = renderSignInScreen();

    fireEvent.changeText(screen.getByTestId("input-username"), "eduardo");
    fireEvent.changeText(screen.getByTestId("input-password"), "senha123");

    await waitFor(() => {
      expect(screen.getByTestId("submit-button")).toBeEnabled();
    });

    fireEvent.press(screen.getByTestId("submit-button"));

    await waitFor(() => {
      expect(navigation.reset).toHaveBeenCalledWith({
        index: 0,
        routes: [{ name: "OnboardingArtists" }]
      });
    });
  });

  it("logs in an admin account and redirects to Admin", async () => {
    jest.spyOn(signInApi, "signInUser").mockResolvedValueOnce({
      access_token: "jwt_admin",
      token_type: "bearer",
      user: {
        role: "ADMIN",
        user_id: "user-2",
        name: "Admin",
        onboarding_completed: false,
        username: "admin"
      }
    });

    const navigation = renderSignInScreen();

    fireEvent.changeText(screen.getByTestId("input-username"), "admin");
    fireEvent.changeText(screen.getByTestId("input-password"), "senha123");

    await waitFor(() => {
      expect(screen.getByTestId("submit-button")).toBeEnabled();
    });

    fireEvent.press(screen.getByTestId("submit-button"));

    await waitFor(() => {
      expect(navigation.reset).toHaveBeenCalledWith({
        index: 0,
        routes: [{ name: "Admin" }]
      });
    });
  });

  it("shows a single generic error for invalid credentials", async () => {
    jest
      .spyOn(signInApi, "signInUser")
      .mockRejectedValueOnce(new ApiError("UNAUTHORIZED", "Senha incorreta", 401, null));

    renderSignInScreen();

    fireEvent.changeText(screen.getByTestId("input-username"), "eduardo");
    fireEvent.changeText(screen.getByTestId("input-password"), "senha-errada");

    await waitFor(() => {
      expect(screen.getByTestId("submit-button")).toBeEnabled();
    });

    fireEvent.press(screen.getByTestId("submit-button"));

    expect(await screen.findByText("Usuário ou senha inválidos.")).toBeTruthy();
    expect(screen.queryByText("Senha incorreta")).toBeNull();
    expect(mockNavigation.reset).not.toHaveBeenCalled();
  });

  it("shows a retry message instead of invalid credentials when the server fails", async () => {
    jest
      .spyOn(signInApi, "signInUser")
      .mockRejectedValueOnce(new ApiError("INTERNAL_SERVER_ERROR", "Erro interno", 500, null));

    renderSignInScreen();

    fireEvent.changeText(screen.getByTestId("input-username"), "eduardo");
    fireEvent.changeText(screen.getByTestId("input-password"), "senha123");

    await waitFor(() => {
      expect(screen.getByTestId("submit-button")).toBeEnabled();
    });

    fireEvent.press(screen.getByTestId("submit-button"));

    expect(await screen.findByText("Não foi possível entrar. Tente novamente.")).toBeTruthy();
    expect(screen.queryByText("Usuário ou senha inválidos.")).toBeNull();
  });

  it("preserves fields and shows network error when the request cannot reach the API", async () => {
    jest
      .spyOn(signInApi, "signInUser")
      .mockRejectedValueOnce(new ApiError("NETWORK_ERROR", "Unable to reach API", 0, null));

    renderSignInScreen();

    fireEvent.changeText(screen.getByTestId("input-username"), "eduardo");
    fireEvent.changeText(screen.getByTestId("input-password"), "senha123");

    await waitFor(() => {
      expect(screen.getByTestId("submit-button")).toBeEnabled();
    });

    fireEvent.press(screen.getByTestId("submit-button"));

    expect(
      await screen.findByText("Não foi possível conectar ao servidor. Tente novamente.")
    ).toBeTruthy();
    expect(screen.getByTestId("input-username").props.value).toBe("eduardo");
    expect(screen.getByTestId("input-password").props.value).toBe("senha123");
  });

  it("navigates to recovery and sign-up from their links", () => {
    const navigation = renderSignInScreen();

    fireEvent.press(screen.getByTestId("forgot-password-link"));
    expect(navigation.navigate).toHaveBeenCalledWith("PasswordRecovery");

    fireEvent.press(screen.getByTestId("sign-up-link"));
    expect(navigation.navigate).toHaveBeenCalledWith("Welcome");
  });

  it("goes back to Create account, keeping the card, when it came from there", () => {
    const navigation = renderSignInScreen();
    navigation.getState.mockReturnValueOnce({
      routes: [{ name: "TrendBuild" }, { name: "SignUpIntro" }, { name: "Login" }]
    });

    fireEvent.press(screen.getByTestId("sign-up-link"));

    expect(navigation.goBack).toHaveBeenCalled();
    expect(navigation.navigate).not.toHaveBeenCalledWith("Welcome");
  });

  it("shows the welcome copy, no back button, and drops a typed @ from the username", () => {
    renderSignInScreen();

    expect(
      screen.getByText("Eternize sua paixão pela música e os momentos inesquecíveis que ela cria.")
    ).toBeTruthy();
    expect(screen.queryByLabelText("Voltar")).toBeNull();
    // Same format as the password field: its label as placeholder, no "@" prefix.
    expect(screen.getByTestId("input-username").props.placeholder).toBe("Usuário");
    expect(screen.getByTestId("input-password").props.placeholder).toBe("Senha");
    expect(screen.queryByText("@")).toBeNull();
    fireEvent.changeText(screen.getByTestId("input-username"), "@Eduardo");
    expect(screen.getByTestId("input-username").props.value).toBe("eduardo");
  });

  it("posts a card made before signing in, and says when it couldn't", async () => {
    const session = {
      access_token: "jwt_common",
      token_type: "bearer",
      user: {
        name: "Eduardo",
        onboarding_completed: true,
        role: "USER" as const,
        user_id: "user-1",
        username: "eduardo"
      }
    };
    jest.spyOn(signInApi, "signInUser").mockResolvedValue(session);
    const create = jest
      .spyOn(trendService, "createResponse")
      .mockResolvedValueOnce(buildResponse())
      .mockRejectedValueOnce(new ApiError("ERR", "Bad gateway", 502, null));

    for (const message of [
      "Bem-vindo de volta. Card postado.",
      "Não foi possível postar seu card agora. A trend da semana continua aberta para você."
    ]) {
      firstTrendDraft.set(DRAFT);
      const navigation = renderSignInScreen();
      fireEvent.changeText(screen.getByTestId("input-username"), "eduardo");
      fireEvent.changeText(screen.getByTestId("input-password"), "senha123");
      await waitFor(() => expect(screen.getByTestId("submit-button")).toBeEnabled());
      fireEvent.press(screen.getByTestId("submit-button"));

      expect(await screen.findByText(message)).toBeTruthy();
      expect(navigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: "Main" }] });
      screen.unmount();
    }
    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledWith("trend-1", DRAFT.payload);
  });
});
