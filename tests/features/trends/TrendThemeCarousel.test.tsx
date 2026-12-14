import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { TrendThemeCarousel } from "@/features/trends/components/TrendThemeCarousel";
import type { TrendTheme } from "@/features/trends/types";

const THEMES: readonly TrendTheme[] = ["DARK", "COVER", "PAPER"];

function renderCarousel(theme: TrendTheme, onChange = jest.fn()) {
  const renderCard = jest.fn((option: TrendTheme) => <Text>{`card ${option}`}</Text>);
  const utils = render(
    <TrendThemeCarousel
      onChange={onChange}
      renderCard={renderCard}
      theme={theme}
      themes={THEMES}
      width={200}
    />
  );
  return { ...utils, onChange, renderCard };
}

describe("TrendThemeCarousel", () => {
  it("keeps every theme's card drawn, so switching reloads nothing", () => {
    renderCarousel("COVER");
    expect(screen.getByText("card DARK", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("card COVER")).toBeTruthy();
    expect(screen.getByText("card PAPER", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId("trend-theme-card")).toHaveTextContent("card COVER");
  });

  it("keeps the same cards mounted when the theme changes", () => {
    const { rerender, renderCard } = renderCarousel("DARK");
    const before = screen.getByText("card PAPER", { includeHiddenElements: true });
    rerender(
      <TrendThemeCarousel
        onChange={jest.fn()}
        renderCard={renderCard}
        theme="PAPER"
        themes={THEMES}
        width={200}
      />
    );
    expect(screen.getByText("card PAPER", { includeHiddenElements: true })).toBe(before);
    expect(screen.getByTestId("trend-theme-card")).toHaveTextContent("card PAPER");
  });

  it("chooses a theme from its dot", () => {
    const { onChange } = renderCarousel("DARK");
    fireEvent.press(screen.getByTestId("trend-theme-PAPER"));
    expect(onChange).toHaveBeenCalledWith("PAPER");
  });
});
