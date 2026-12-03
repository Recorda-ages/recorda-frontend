import { layoutsFor } from "@/features/trends/utils/layouts";
import { picksToTemplateItems, toTemplateItems } from "@/features/trends/utils/toTemplateItems";
import { toPublishRecordaDraft } from "@/features/recorda-creation/utils/toPublishRecordaDraft";

describe("layoutsFor", () => {
  it("allows only the layouts that fit each item count", () => {
    expect(layoutsFor(1)).toEqual(["HERO"]);
    expect(layoutsFor(3)).toEqual(["LIST"]);
    expect(layoutsFor(4)).toEqual(["GRID", "LIST"]);
    expect(layoutsFor(5)).toEqual(["LIST"]);
    expect(layoutsFor(6)).toEqual(["GRID", "LIST"]);
  });
});

describe("template items", () => {
  it("orders posted items by position", () => {
    const items = toTemplateItems([
      {
        deezer_id: "2",
        image_url: "b",
        item_type: "ALBUM",
        position: 2,
        subtitle: null,
        title: "B"
      },
      { deezer_id: "1", image_url: "", item_type: "ALBUM", position: 1, subtitle: "x", title: "A" }
    ]);
    expect(items.map((item) => item?.title)).toEqual(["A", "B"]);
    expect(items[0]?.imageUrl).toBeNull();
  });

  it("keeps empty slots while building", () => {
    expect(picksToTemplateItems([null])).toEqual([null]);
  });
});

describe("toPublishRecordaDraft with a daily theme", () => {
  const base = {
    description: "",
    media: { type: "photo" as const, uri: "file:///a.jpg" },
    song: { artistName: "A", coverUrl: "c", deezerTrackId: "1", previewUrl: null, title: "S" }
  };

  it("carries the theme when checked", () => {
    expect(toPublishRecordaDraft({ ...base, themeId: "t1" })?.themeId).toBe("t1");
  });

  it("leaves the theme out when unchecked", () => {
    expect(toPublishRecordaDraft({ ...base, themeId: null })).not.toHaveProperty("themeId");
  });
});
