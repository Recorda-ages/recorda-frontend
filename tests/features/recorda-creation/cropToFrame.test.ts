import { centeredCrop } from "@/features/recorda-creation/utils/cropToFrame";

describe("centeredCrop", () => {
  it("keeps the full width of a tall photo and centers the height", () => {
    expect(centeredCrop({ height: 4000, width: 3000 }, 0.9)).toEqual({
      height: 3333,
      originX: 0,
      originY: 334,
      width: 3000
    });
  });

  it("keeps the full height of a wide photo and centers the width", () => {
    expect(centeredCrop({ height: 3000, width: 4000 }, 0.9)).toEqual({
      height: 3000,
      originX: 650,
      originY: 0,
      width: 2700
    });
  });

  it("leaves a photo that already has the frame's ratio untouched", () => {
    expect(centeredCrop({ height: 1000, width: 900 }, 0.9)).toEqual({
      height: 1000,
      originX: 0,
      originY: 0,
      width: 900
    });
  });
});
