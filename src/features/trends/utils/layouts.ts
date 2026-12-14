import type { TrendLayout, TrendTheme } from "../types";

/** Layouts each item count allows; the first is the default. */
export function layoutsFor(count: number): TrendLayout[] {
  switch (count) {
    case 1:
      return ["HERO"];
    case 4:
    case 6:
      return ["GRID", "LIST"];
    default:
      return ["LIST"];
  }
}

export const TREND_THEMES: TrendTheme[] = ["DARK", "COVER", "PAPER"];

/** Columns and rows of the grid layout. */
export const GRID_DIMENSIONS: Record<number, [number, number]> = { 4: [2, 2], 6: [2, 3] };
