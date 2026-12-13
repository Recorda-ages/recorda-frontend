import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Keyboard, type KeyboardEvent, StyleSheet } from "react-native";

import { CommentsSheet } from "@/features/feed/components/CommentsSheet";

jest.mock("@/features/auth/hooks/useCurrentUser", () => ({ useCurrentUser: () => null }));
let mockComments: unknown[] = [];
jest.mock("@/features/feed/hooks/useRecordaComments", () => ({
  useRecordaComments: () => ({
    comments: { data: mockComments, isError: false, isPending: false, refetch: jest.fn() },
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

it("shows each commenter's photo beside the comment and opens the profile from it", () => {
  mockComments = [
    {
      avatar_url: "https://cdn.example.com/ana.jpg",
      comment_id: "c-1",
      content: "Que música",
      created_at: "2026-12-01T10:00:00Z",
      user_id: "u-2",
      username: "ana"
    },
    {
      avatar_url: null,
      comment_id: "c-2",
      content: "Demais",
      created_at: "2026-12-01T10:01:00Z",
      user_id: "u-3",
      username: "bia"
    }
  ];
  const onOpenProfile = jest.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CommentsSheet
        authorId="u-1"
        onClose={jest.fn()}
        onOpenProfile={onOpenProfile}
        recordaId="r-1"
        visible
      />
    </QueryClientProvider>
  );

  const photo = screen.getByTestId("comments-sheet-avatar-c-1", { includeHiddenElements: true });
  expect(photo).toBeTruthy();
  expect(
    screen.getByTestId("comments-sheet-avatar-c-2", { includeHiddenElements: true })
  ).toBeTruthy();
  fireEvent.press(photo);
  expect(onOpenProfile).toHaveBeenCalledWith("u-2");
  mockComments = [];
});
