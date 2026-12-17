import type { DailySongToday, GuessResult } from "../types";

export const MAX_ATTEMPTS = 6;

const SQUARE: Record<GuessResult, string> = {
  artist: "🟨",
  correct: "🟩",
  skip: "⬜",
  wrong: "🟥"
};
const UNUSED = "⬛";

/** The six squares of a game, without saying which song it was. */
export function resultSquares(results: readonly GuessResult[]) {
  const squares = results.slice(0, MAX_ATTEMPTS).map((result) => SQUARE[result]);
  while (squares.length < MAX_ATTEMPTS) squares.push(UNUSED);
  return squares.join("");
}

/** "Adivinha o som #47 3/6" and the squares: the spoiler-free text that is shared. */
export function shareText(today: DailySongToday, title: string) {
  const score = today.status === "won" ? String(today.attempts_used) : "X";
  return `${title} #${today.game_number} ${score}/${MAX_ATTEMPTS}\n${resultSquares(
    today.guesses.map((guess) => guess.result)
  )}`;
}

/** "14:22:08" until the next disc; never negative. */
export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

/** "0:07" for the clock under the disc. */
export function formatClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
