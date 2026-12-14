import {
  adjustedCrop,
  centeredCrop,
  clampPhotoAdjust,
  MAX_PHOTO_SCALE,
  NO_PHOTO_ADJUST
} from "@/features/recorda-creation/utils/cropToFrame";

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

describe("adjustedCrop", () => {
  // A 3000 x 4000 photo in a 300 x 400 frame: cover scale 0.1, no slack at 1x.
  const image = { height: 4000, width: 3000 };
  const frame = { height: 400, width: 300 };

  it("is the centered crop when the person didn't touch the photo", () => {
    expect(adjustedCrop(image, frame, NO_PHOTO_ADJUST)).toEqual(centeredCrop(image, 0.75));
  });

  it("keeps the middle half at 2x", () => {
    expect(adjustedCrop(image, frame, { scale: 2, x: 0, y: 0 })).toEqual({
      height: 2000,
      originX: 750,
      originY: 1000,
      width: 1500
    });
  });

  it("shows the top of the photo when it is dragged down", () => {
    // At 2x the photo is 600 x 800 points; dragging it 200 down reaches its top edge.
    expect(adjustedCrop(image, frame, { scale: 2, x: 0, y: 200 })).toMatchObject({
      originY: 0
    });
  });

  it("never leaves the frame uncovered nor zooms past the limit", () => {
    expect(clampPhotoAdjust(image, frame, { scale: 1, x: 80, y: -50 })).toEqual(NO_PHOTO_ADJUST);
    expect(clampPhotoAdjust(image, frame, { scale: 0.5, x: 0, y: 0 }).scale).toBe(1);
    expect(clampPhotoAdjust(image, frame, { scale: 9, x: 0, y: 0 }).scale).toBe(MAX_PHOTO_SCALE);
    expect(clampPhotoAdjust(image, frame, { scale: 2, x: 999, y: 0 }).x).toBe(150);
  });
});
