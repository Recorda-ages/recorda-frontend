import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Button } from "@/components/ui";
import { PRIMARY_BUTTON_GRADIENT } from "@/components/ui/Button";

describe("Button", () => {
  it("calls onPress when pressed", () => {
    const onPress = jest.fn();

    render(<Button label="Salvar" onPress={onPress} />);

    fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("draws the primary action as on the welcome screen: green gloss, dark bold label", () => {
    expect(PRIMARY_BUTTON_GRADIENT).toEqual(["#00D9A3", "#65F4D4", "#CAFFF1"]);
    render(<Button label="Continuar" onPress={jest.fn()} />);

    const button = screen.getByRole("button", { name: "Continuar" });
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({
      borderRadius: 16,
      minHeight: 52
    });
    expect(screen.UNSAFE_getByProps({ colors: PRIMARY_BUTTON_GRADIENT })).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText("Continuar").props.style)).toMatchObject({
      color: "#001B14",
      fontSize: 16
    });
  });

  it("turns flat grey, without the gloss, when the primary action is disabled", () => {
    const onPress = jest.fn();
    render(<Button disabled label="Continuar" onPress={onPress} />);

    const button = screen.getByRole("button", { name: "Continuar" });
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ backgroundColor: "#292929" });
    expect(screen.UNSAFE_queryByProps({ colors: PRIMARY_BUTTON_GRADIENT })).toBeNull();
    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
