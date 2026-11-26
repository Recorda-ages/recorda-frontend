import { isInCreationFlow } from "@/features/recorda-creation/navigation/creationFlow";

describe("isInCreationFlow", () => {
  it("is true while any creation screen is in the stack", () => {
    expect(isInCreationFlow([{ name: "Feed" }, { name: "Camera" }])).toBe(true);
    expect(
      isInCreationFlow([
        { name: "Feed" },
        { name: "Camera" },
        { name: "Preview" },
        { name: "RecordaMusic" },
        { name: "RecordaDetails" },
        { name: "ShareCard" }
      ])
    ).toBe(true);
  });

  it("is false once the flow has left the stack", () => {
    expect(isInCreationFlow([{ name: "Feed" }])).toBe(false);
    expect(isInCreationFlow([{ name: "Feed" }, { name: "Profile" }, { name: "ShareCard" }])).toBe(
      false
    );
    expect(isInCreationFlow([])).toBe(false);
  });
});
