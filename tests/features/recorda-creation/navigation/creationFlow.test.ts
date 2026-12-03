import {
  creationFlowAnimation,
  isInCreationFlow
} from "@/features/recorda-creation/navigation/creationFlow";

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

describe("creationFlowAnimation", () => {
  // The tab bar's order: Home, Trends, create (the camera), Search, Profile.
  const TABS = ["FeedTab", "TrendsTab", "CameraTab", "SearchTab", "ProfileTab"];
  const rootOn = (tab: string) => ({
    index: 0,
    routes: [
      {
        name: "Main",
        state: { index: TABS.indexOf(tab), routes: TABS.map((name) => ({ name })) }
      }
    ]
  });

  it("comes in from the right when opened from the Feed, on the camera's left", () => {
    expect(creationFlowAnimation(rootOn("FeedTab"))).toBe("simple_push");
  });

  it("comes in from the left when opened from the Profile, on the camera's right", () => {
    expect(creationFlowAnimation(rootOn("ProfileTab"))).toBe("slide_from_left");
  });

  it("follows the bar's order for Trends (left of the camera) and Search (right of it)", () => {
    expect(creationFlowAnimation(rootOn("TrendsTab"))).toBe("simple_push");
    expect(creationFlowAnimation(rootOn("SearchTab"))).toBe("slide_from_left");
  });

  it("defaults to the Feed's side when the tabs aren't known yet", () => {
    expect(creationFlowAnimation(undefined)).toBe("simple_push");
    expect(creationFlowAnimation({ routes: [{ name: "Main" }] })).toBe("simple_push");
  });
});
