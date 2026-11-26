/**
 * Screens of the Recorda creation flow. Screens opened from inside it (e.g. the share
 * card from the details screen) keep the flow alive because these stay in the stack.
 */
const CREATION_FLOW_ROUTES: ReadonlySet<string> = new Set([
  "Camera",
  "Preview",
  "RecordaMusic",
  "RecordaDetails"
]);

/** Whether any creation screen is still in the stack, i.e. the draft is still in use. */
export function isInCreationFlow(routes: readonly Readonly<{ name: string }>[]) {
  return routes.some((route) => CREATION_FLOW_ROUTES.has(route.name));
}
