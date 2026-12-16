import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";

import { FeedTrendButton } from "@/features/feed/components/FeedTrendButton";
import { i18n } from "@/i18n";

let mockReduceMotion = false;
jest.mock("@/hooks/useReduceMotion", () => ({ useReduceMotion: () => mockReduceMotion }));

function renderButton(answered: boolean, onPress = jest.fn()) {
  render(
    <I18nextProvider i18n={i18n}>
      <FeedTrendButton answered={answered} onPress={onPress} title="3 álbuns que contam" />
    </I18nextProvider>
  );
  return onPress;
}

describe("FeedTrendButton", () => {
  beforeEach(() => {
    mockReduceMotion = false;
  });

  it("calls to make the trend, with a pulse, until it is made", () => {
    const onPress = renderButton(false);

    expect(screen.getByText("Fazer trend")).toBeTruthy();
    expect(screen.getByTestId("feed-trend-pulse")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Trend da semana: 3 álbuns que contam" });
    expect(button.props.accessibilityHint).toBe("Abre a montagem do seu card da trend");

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("calms down once the trend is made", () => {
    renderButton(true);

    expect(screen.getByText("Trend")).toBeTruthy();
    expect(screen.queryByText("Fazer trend")).toBeNull();
    expect(screen.queryByTestId("feed-trend-pulse")).toBeNull();
  });

  it("keeps still when the system asks for reduced motion", () => {
    mockReduceMotion = true;
    renderButton(false);

    expect(screen.getByText("Fazer trend")).toBeTruthy();
    expect(screen.queryByTestId("feed-trend-pulse")).toBeNull();
  });
});
