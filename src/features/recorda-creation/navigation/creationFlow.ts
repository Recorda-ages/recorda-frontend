/**
 * Root route that holds the Recorda creation flow, shown over the whole app: the camera,
 * then the New Recorda review that publishes.
 */
export const CREATION_FLOW_ROUTE = "Creation";

/** Whether the creation flow is still open, i.e. the draft is still in use. */
export function isInCreationFlow(rootRoutes: readonly Readonly<{ name: string }>[]) {
  return rootRoutes.some((route) => route.name === CREATION_FLOW_ROUTE);
}

type StateLike = Readonly<{
  index?: number;
  routes: readonly Readonly<{ name: string; state?: StateLike }>[];
}>;

/**
 * The camera is the center item of the tab bar, so it opens from the side it sits on
 * relative to the tab it is opened from, like a tab switch: from the Feed (on its left) it
 * comes in from the right, and from the Profile (on its right) it comes in from the left.
 * Closing it goes back out the same side.
 */
export function creationFlowAnimation(rootState: StateLike | undefined) {
  const main = rootState?.routes.find((route) => route.name === "Main")?.state;
  const focusedTab = main?.routes[main.index ?? 0]?.name;
  // Search and Profile sit right of the create button, so the flow comes in from the left.
  return focusedTab === "SearchTab" || focusedTab === "ProfileTab"
    ? "slide_from_left"
    : "simple_push";
}
