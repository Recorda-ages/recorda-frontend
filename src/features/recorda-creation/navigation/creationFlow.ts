/**
 * Root route that holds the whole Recorda creation flow (Camera, Preview, RecordaMusic,
 * RecordaDetails and the share card opened from it), shown over the whole app.
 */
export const CREATION_FLOW_ROUTE = "Creation";

/** Whether the creation flow is still open, i.e. the draft is still in use. */
export function isInCreationFlow(rootRoutes: readonly Readonly<{ name: string }>[]) {
  return rootRoutes.some((route) => route.name === CREATION_FLOW_ROUTE);
}
