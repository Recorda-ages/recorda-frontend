/** Contract of /games/daily-song (backend #187). */
export type GuessResult = "artist" | "correct" | "skip" | "wrong";
export type GameStatus = "lost" | "playing" | "won";

export type GuessTrack = { artist: string; deezer_track_id: string; title: string };

export type Guess = { result: GuessResult; track: GuessTrack | null };

export type DailySongAnswer = {
  album_title: string | null;
  artist: string;
  cover_url: string | null;
  deezer_track_id: string;
  title: string;
};

export type DailySongToday = {
  /** Only once the game is over; never while playing. */
  answer: DailySongAnswer | null;
  attempts_used: number;
  clip_seconds: number[];
  game_date: string;
  game_number: number;
  guesses: Guess[];
  next_game_at: string;
  status: GameStatus;
  unlocked_seconds: number;
};

export type DailySongGuessResponse = DailySongToday & { last_result: GuessResult };

export type DailySongFriendPlay = {
  attempts_used: number;
  results: GuessResult[];
  status: GameStatus;
  user: { profile_picture_url: string | null; user_id: string; username: string };
};

export type DailySongStats = {
  best_streak: number;
  current_streak: number;
  distribution: number[];
  played: number;
  win_rate: number;
  won: number;
};

export type DailySongGuessBody = { deezer_track_id: string } | { skip: true };
