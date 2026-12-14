import { act, render, screen } from "@testing-library/react-native";

import { AppProviders } from "@/app/providers/AppProviders";
import { TrendCountdown, splitRemaining } from "@/features/trends/components/TrendCountdown";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function renderCountdown(msLeft: number, onElapsed = jest.fn()) {
  render(
    <AppProviders>
      <TrendCountdown
        onElapsed={onElapsed}
        target={new Date(NOW + msLeft).toISOString()}
        testID="countdown"
      />
    </AppProviders>
  );
  return onElapsed;
}

/** Moves the clock a minute at a time, letting each tick render and schedule the next. */
function advanceMinutes(minutes: number) {
  for (let i = 0; i < minutes; i++) act(() => jest.advanceTimersByTime(MINUTE));
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
});
afterEach(() => jest.useRealTimers());

describe("splitRemaining", () => {
  it("rounds the minutes up and never goes negative", () => {
    expect(splitRemaining(2 * DAY + 5 * HOUR + 30_000)).toEqual({ days: 2, hours: 5, minutes: 1 });
    expect(splitRemaining(59_000)).toEqual({ days: 0, hours: 0, minutes: 1 });
    expect(splitRemaining(-5)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});

describe("TrendCountdown", () => {
  it("shows days and hours while more than a day is left", () => {
    renderCountdown(2 * DAY + 5 * HOUR);

    expect(screen.getByText("Nova em 2d 5h")).toBeTruthy();
    expect(screen.getByLabelText("A próxima trend sai em 2 dias e 5 horas")).toBeTruthy();
  });

  it("shows hours and minutes on the last day, and minutes in the last hour", () => {
    renderCountdown(HOUR + 12 * MINUTE);

    expect(screen.getByText("Nova em 1h 12min")).toBeTruthy();
    expect(screen.getByLabelText("A próxima trend sai em 1 hora e 12 minutos")).toBeTruthy();

    advanceMinutes(30);

    expect(screen.getByText("Nova em 42min")).toBeTruthy();
    expect(screen.getByLabelText("A próxima trend sai em 42 minutos")).toBeTruthy();
  });

  it("names a whole day without zero units", () => {
    renderCountdown(DAY + MINUTE);

    expect(screen.getByLabelText("A próxima trend sai em 1 dia")).toBeTruthy();
  });

  it("asks for the new trend once the time is up", () => {
    const onElapsed = renderCountdown(2 * MINUTE);
    expect(onElapsed).not.toHaveBeenCalled();

    advanceMinutes(3);

    expect(screen.getByText("Nova trend chegando")).toBeTruthy();
    expect(onElapsed).toHaveBeenCalledTimes(1);

    advanceMinutes(10);
    expect(onElapsed).toHaveBeenCalledTimes(1);
  });

  it("shows nothing for an unreadable date", () => {
    render(
      <AppProviders>
        <TrendCountdown target="not-a-date" testID="countdown" />
      </AppProviders>
    );

    expect(screen.queryByTestId("countdown")).toBeNull();
  });
});
