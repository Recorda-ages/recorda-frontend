import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { ScreenHeader } from "@/components/ui";

describe("ScreenHeader", () => {
  it("shows the title as the screen header and goes back from the labelled button", () => {
    const onBack = jest.fn();
    render(<ScreenHeader backLabel="Voltar" onBack={onBack} title="Configurações" />);

    expect(screen.getByRole("header", { name: "Configurações" })).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("renders the right action and keeps the back button test id", () => {
    render(
      <ScreenHeader
        backLabel="Voltar"
        backTestID="custom-back"
        onBack={jest.fn()}
        right={<Text>Ação</Text>}
        title="Amigos"
      />
    );

    expect(screen.getByTestId("custom-back")).toBeTruthy();
    expect(screen.getByText("Ação")).toBeTruthy();
  });

  it("gives the back button a 44pt touch target", () => {
    render(<ScreenHeader backLabel="Voltar" onBack={jest.fn()} title="Idioma" />);

    expect(screen.getByRole("button", { name: "Voltar" })).toHaveStyle({ height: 44, width: 44 });
  });
});
