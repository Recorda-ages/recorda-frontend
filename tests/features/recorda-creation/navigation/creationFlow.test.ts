import { isInCreationFlow } from "@/features/recorda-creation/navigation/creationFlow";

describe("isInCreationFlow", () => {
  it("is true while the creation modal is in the root stack", () => {
    expect(isInCreationFlow([{ name: "Main" }, { name: "Creation" }])).toBe(true);
  });

  it("is false once the creation modal has left the root stack", () => {
    expect(isInCreationFlow([{ name: "Main" }])).toBe(false);
    // The share card opened from the feed is not part of the creation flow.
    expect(isInCreationFlow([{ name: "Main" }, { name: "ShareCard" }])).toBe(false);
    expect(isInCreationFlow([])).toBe(false);
  });
});
