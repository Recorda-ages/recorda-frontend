import { useCallback, useEffect, useRef, useState } from "react";

import {
  PHOTO_FILTERS,
  type PhotoFilter,
  type PhotoFilterId,
  photoFilter,
  renderFilterPreview
} from "../utils/photoFilters";

export type FilterPreviews = Readonly<Partial<Record<PhotoFilterId, string>>>;

const keyOf = (photoUri: string, id: PhotoFilterId) => `${photoUri}|${id}`;

/**
 * The photo rendered through each filter, for the review's thumbnails and main preview.
 * They are rendered one by one in the background, the chosen filter first; until one is
 * ready it is missing from the result (and the original shows in its place).
 */
export function useFilterPreviews(
  photoUri: string | null,
  selected: PhotoFilterId
): FilterPreviews {
  const [rendered, setRendered] = useState<Readonly<Record<string, string>>>({});
  // Renders started (or done), so each runs once; a failed one is dropped to be retried.
  const started = useRef(new Map<string, Promise<void>>());

  const render = useCallback((uri: string, filter: PhotoFilter): Promise<void> => {
    if (!filter.matrix) return Promise.resolve();
    const key = keyOf(uri, filter.id);
    const existing = started.current.get(key);
    if (existing) return existing;

    const job = renderFilterPreview(uri, filter.matrix).then(
      (previewUri) => setRendered((current) => ({ ...current, [key]: previewUri })),
      (error: unknown) => {
        started.current.delete(key);
        // The original stands in for it; choosing the filter again retries.
        console.warn("erro ao gerar a prévia do filtro:", error);
      }
    );
    started.current.set(key, job);
    return job;
  }, []);

  // The chosen filter jumps the queue.
  useEffect(() => {
    if (photoUri) void render(photoUri, photoFilter(selected));
  }, [photoUri, render, selected]);

  useEffect(() => {
    if (!photoUri) return;
    let cancelled = false;
    void (async () => {
      for (const filter of PHOTO_FILTERS) {
        if (cancelled) return;
        await render(photoUri, filter);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [photoUri, render]);

  const previews: Partial<Record<PhotoFilterId, string>> = {};
  if (photoUri) {
    for (const filter of PHOTO_FILTERS) {
      const previewUri = rendered[keyOf(photoUri, filter.id)];
      if (previewUri) previews[filter.id] = previewUri;
    }
  }
  return previews;
}
