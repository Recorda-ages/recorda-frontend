import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable, Text } from "react-native";

import { AppProviders } from "@/app/providers/AppProviders";
import { musicService, type Track } from "@/features/music/services/musicService";
import { MusicPickerSheet } from "@/features/recorda-creation/components/MusicPickerSheet";
import type { RecordaDraftSong } from "@/features/recorda-creation/types";

import { mockAudioPlayer, resetAudioMock } from "../../mocks/expoAudio";

const DREAMS: Track = {
  album: "Rumours",
  artist: "Fleetwood Mac",
  cover_url: "https://cdn.example.com/rumours.jpg",
  genre_id: 132,
  id: 101,
  preview_url: "https://cdn.example.com/dreams.mp3",
  title: "Dreams"
};

/** Opens and closes the sheet like the camera does, keeping it mounted only while open. */
function Harness({ onSelect }: Readonly<{ onSelect: (song: RecordaDraftSong) => void }>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      {open ? (
        <MusicPickerSheet
          onClose={() => setOpen(false)}
          onSelect={onSelect}
          open
          selectedSong={null}
        />
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}>
        <Text>Reopen</Text>
      </Pressable>
    </>
  );
}

async function search(text: string) {
  fireEvent.changeText(
    screen.getByLabelText("Que música você quer adicionar ao seu Recorda?"),
    text
  );
  await act(async () => {
    jest.advanceTimersByTime(400);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  resetAudioMock();
  jest.spyOn(musicService, "searchTracks").mockResolvedValue([DREAMS]);
  jest.spyOn(musicService, "getPopularTracks").mockResolvedValue([]);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it("plays the picked song's preview right away and adds it on confirm", async () => {
  const onSelect = jest.fn();
  render(
    <AppProviders>
      <Harness onSelect={onSelect} />
    </AppProviders>
  );

  await search("dreams");
  fireEvent.press(await screen.findByRole("radio", { name: /Dreams/ }));
  await act(async () => undefined);

  expect(mockAudioPlayer.replace).toHaveBeenCalledWith("https://cdn.example.com/dreams.mp3");
  expect(mockAudioPlayer.play).toHaveBeenCalled();

  fireEvent.press(screen.getByTestId("music-picker-confirm"));
  expect(onSelect).toHaveBeenCalledWith({
    artistName: "Fleetwood Mac",
    coverUrl: "https://cdn.example.com/rumours.jpg",
    deezerTrackId: "101",
    previewUrl: "https://cdn.example.com/dreams.mp3",
    title: "Dreams"
  });
});

it("keeps the last search when the sheet is closed and opened again", async () => {
  render(
    <AppProviders>
      <Harness onSelect={jest.fn()} />
    </AppProviders>
  );

  await search("fleetwood");
  fireEvent.press(screen.getAllByRole("button", { name: "Voltar" })[0]);
  expect(screen.queryByTestId("music-picker-sheet")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Reopen" }));

  expect(screen.getByLabelText("Que música você quer adicionar ao seu Recorda?")).toHaveProp(
    "value",
    "fleetwood"
  );
});

it("tells when nothing is found, and when the search fails", async () => {
  jest.mocked(musicService.searchTracks).mockResolvedValueOnce([]);
  render(
    <AppProviders>
      <Harness onSelect={jest.fn()} />
    </AppProviders>
  );

  await search("zzzz");
  expect(
    await screen.findByText("Nenhuma música encontrada. Tente outro nome ou artista.")
  ).toBeTruthy();

  jest.mocked(musicService.searchTracks).mockRejectedValueOnce(new Error("offline"));
  await search("offline");
  expect(await screen.findByText("Não foi possível buscar músicas.")).toBeTruthy();
});

it("suggests what is trending before anything is typed, and swaps it for the results", async () => {
  const HOT: Track = { ...DREAMS, id: 202, title: "Hot Song", artist: "Hot Artist" };
  jest.mocked(musicService.getPopularTracks).mockResolvedValue([HOT]);
  const onSelect = jest.fn();
  render(
    <AppProviders>
      <Harness onSelect={onSelect} />
    </AppProviders>
  );

  expect(await screen.findByTestId("music-picker-popular")).toHaveTextContent("Em alta agora");
  fireEvent.press(await screen.findByRole("radio", { name: /Hot Song/ }));
  await act(async () => undefined);
  fireEvent.press(screen.getByTestId("music-picker-confirm"));
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ deezerTrackId: "202" }));
});

it("hides the trending songs while a search is typed", async () => {
  const HOT: Track = { ...DREAMS, id: 202, title: "Hot Song", artist: "Hot Artist" };
  jest.mocked(musicService.getPopularTracks).mockResolvedValue([HOT]);
  render(
    <AppProviders>
      <Harness onSelect={jest.fn()} />
    </AppProviders>
  );

  await screen.findByTestId("music-picker-popular");
  await search("dreams");
  expect(await screen.findByRole("radio", { name: /Dreams/ })).toBeTruthy();
  expect(screen.queryByTestId("music-picker-popular")).toBeNull();
  expect(screen.queryByRole("radio", { name: /Hot Song/ })).toBeNull();
});
