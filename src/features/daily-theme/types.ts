/** The theme of the day, the same for everyone. */
export type DailyTheme = {
  day: string;
  theme_id: string;
  title: string;
};

/** The theme a Recorda answered, as the reads return it. */
export type RecordaTheme = {
  theme_id: string;
  title: string;
};
