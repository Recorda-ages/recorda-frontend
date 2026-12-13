export type RankingPeriod = "week" | "month" | "all";
export type RankingScope = "friends" | "all";

type RankedPerson = {
  name: string;
  profile_picture_url: string | null;
  user_id: string;
  username: string;
};

export type RankingEntry = RankedPerson & {
  /** Ties share it: 1, 1, 3. */
  position: number;
  /** Places gained (positive) or lost since last week or month; null when new or "all". */
  position_change: number | null;
  recordas_count: number;
};

export type RankingMe = RankedPerson & {
  /** Null while the person hasn't posted in the period. */
  position: number | null;
  position_change: number | null;
  recordas_count: number;
};

export type RankingResponse = {
  entries: RankingEntry[];
  me: RankingMe;
  period: RankingPeriod;
  scope: RankingScope;
};
