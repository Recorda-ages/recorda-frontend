import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { AnchoredMenu } from "@/components/ui";

// The test window is 750 x 1334.
const ANCHOR = { height: 40, width: 40, x: 690, y: 60 };

function renderMenu(props: Partial<React.ComponentProps<typeof AnchoredMenu>> = {}) {
  const onClose = jest.fn();
  const onEdit = jest.fn();
  render(
    <AnchoredMenu
      align="right"
      anchor={ANCHOR}
      closeLabel="Fechar menu"
      onClose={onClose}
      sections={[
        [{ icon: "pencil", label: "Editar", onPress: onEdit, testID: "menu-edit" }],
        [
          {
            destructive: true,
            icon: "trash-can-outline",
            label: "Remover",
            onPress: jest.fn(),
            testID: "menu-remove"
          }
        ]
      ]}
      testID="menu"
      visible
      {...props}
    />
  );
  return { onClose, onEdit };
}

const menuStyle = () => StyleSheet.flatten(screen.getByTestId("menu").props.style);

it("opens right under the button, lined up with its right edge", () => {
  renderMenu();
  expect(menuStyle().top).toBe(ANCHOR.y + ANCHOR.height + 8);
  expect(menuStyle().left + 240).toBe(ANCHOR.x + ANCHOR.width);
});

it("opens above the button when there is no room below", () => {
  renderMenu({ anchor: { ...ANCHOR, y: 1280 } });
  expect(menuStyle().top).toBeLessThan(1280);
});

it("closes first and then runs the item", () => {
  const { onClose, onEdit } = renderMenu();
  fireEvent.press(screen.getByRole("button", { name: "Editar" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onEdit).toHaveBeenCalledTimes(1);
});

it("closes on a tap outside", () => {
  const { onClose } = renderMenu();
  fireEvent.press(screen.getByTestId("menu-backdrop", { includeHiddenElements: true }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
