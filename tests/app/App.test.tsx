import { render, screen } from "@testing-library/react-native";
import { setAudioModeAsync } from "expo-audio";

import App from "../../App";
import { secureStorage } from "@/services/storage/secureStorage";

jest.mock("@/services/storage/secureStorage", () => ({
  secureStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    removeItem: jest.fn(),
    setItem: jest.fn()
  }
}));

const mockGetItem = secureStorage.getItem as jest.Mock;
// Set once when the app loads, before any test clears the mocks.
const audioModeAtStartup = jest.mocked(setAudioModeAsync).mock.calls[0];

describe("App", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
  });

  it("plays song previews even with the iPhone's silent switch on", () => {
    expect(audioModeAtStartup).toEqual([
      { interruptionMode: "mixWithOthers", playsInSilentMode: true }
    ]);
  });

  it("renders the splash screen as the initial route once startup assets are ready", async () => {
    render(<App />);

    expect(await screen.findByTestId("splash-screen-container")).toBeTruthy();
  });
});
