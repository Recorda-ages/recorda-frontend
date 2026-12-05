import { act, render, screen } from "@testing-library/react-native";
import { Keyboard, type KeyboardEvent, StyleSheet } from "react-native";

import { CommentsSheet } from "@/features/feed/components/CommentsSheet";

jest.mock("@/features/auth/hooks/useCurrentUser", () => ({ useCurrentUser: () => null }));
jest.mock("@/features/feed/hooks/useRecordaComments", () => ({
  useRecordaComments: () => ({
    comments: { data: [], isError: false, isPending: false, refetch: jest.fn() },
    createComment: { isError: false, isPending: false, mutateAsync: jest.fn() },
    removeComment: { isError: false, isPending: false, mutate: jest.fn() }
  })
}));

const KEYBOARD_HEIGHT = 336;

function sheetStyle() {
  return StyleSheet.flatten(screen.getByTestId("comments-sheet").props.style);
}

it("sits right on the keyboard and stays below the status bar", () => {
  const listeners: Record<string, (event: KeyboardEvent) => void> = {};
  jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
    listeners[name] = listener as (event: KeyboardEvent) => void;
    return { remove: jest.fn() } as never;
  });

  render(
    <CommentsSheet
      authorId="u-1"
      onClose={jest.fn()}
      onOpenProfile={jest.fn()}
      recordaId="r-1"
      visible
    />
  );
  const closedHeight = sheetStyle().height;

  act(() =>
    listeners.keyboardWillShow({ endCoordinates: { height: KEYBOARD_HEIGHT } } as KeyboardEvent)
  );
  const avoider = StyleSheet.flatten(
    screen.getByTestId("comments-sheet-keyboard-area").props.style
  );
  expect(avoider.paddingBottom).toBe(KEYBOARD_HEIGHT);
  // The test window is 1334pt tall: 76% of it doesn't fit over the keyboard, so it shrinks.
  expect(sheetStyle().height).toBeLessThan(closedHeight);

  act(() => listeners.keyboardWillHide({} as KeyboardEvent));
  expect(sheetStyle().height).toBe(closedHeight);
});
