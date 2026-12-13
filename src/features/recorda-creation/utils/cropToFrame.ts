import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/**
 * JPEG quality of the posted photo, at the camera's full resolution. It was 0.6 (visible
 * blocks and soft detail); 0.95 is indistinguishable from 1 on a phone at about half the
 * file size, which keeps the Feed fast on mobile data.
 */
export const PHOTO_COMPRESS = 0.95;

export type CropRect = { height: number; originX: number; originY: number; width: number };

/**
 * The largest centered rectangle with the given aspect ratio (width / height) inside an
 * image: what a "cover" fit of that image shows in a frame of that ratio.
 */
export function centeredCrop(
  image: Readonly<{ height: number; width: number }>,
  aspectRatio: number
): CropRect {
  let width = image.width;
  let height = Math.round(width / aspectRatio);

  if (height > image.height) {
    height = image.height;
    width = Math.round(height * aspectRatio);
  }

  return {
    height,
    originX: Math.round((image.width - width) / 2),
    originY: Math.round((image.height - height) / 2),
    width
  };
}

type Size = Readonly<{ height: number; width: number }>;

/**
 * How the person framed a photo: a zoom over the cover fit (1 = cover) and how far the
 * photo's center moved from the frame's center, in frame points.
 */
export type PhotoAdjust = Readonly<{ scale: number; x: number; y: number }>;

export const NO_PHOTO_ADJUST: PhotoAdjust = { scale: 1, x: 0, y: 0 };
export const MAX_PHOTO_SCALE = 4;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** The scale at which the photo just covers the frame. */
export function coverScale(image: Size, frame: Size) {
  return Math.max(frame.width / image.width, frame.height / image.height);
}

/** Keeps the zoom between cover and the maximum, and the photo always covering the frame. */
export function clampPhotoAdjust(image: Size, frame: Size, adjust: PhotoAdjust): PhotoAdjust {
  const scale = clamp(adjust.scale, 1, MAX_PHOTO_SCALE);
  const shown = coverScale(image, frame) * scale;
  const maxX = Math.max(0, (image.width * shown - frame.width) / 2);
  const maxY = Math.max(0, (image.height * shown - frame.height) / 2);
  // "|| 0" turns -0 into 0, so an untouched photo reads as exactly NO_PHOTO_ADJUST.
  return { scale, x: clamp(adjust.x, -maxX, maxX) || 0, y: clamp(adjust.y, -maxY, maxY) || 0 };
}

/** The part of the image the frame shows with this adjust, in image pixels. */
export function adjustedCrop(image: Size, frame: Size, adjust: PhotoAdjust): CropRect {
  const { scale, x, y } = clampPhotoAdjust(image, frame, adjust);
  if (scale === 1 && x === 0 && y === 0) return centeredCrop(image, frame.width / frame.height);

  const shown = coverScale(image, frame) * scale;
  const width = Math.min(image.width, Math.round(frame.width / shown));
  const height = Math.min(image.height, Math.round(frame.height / shown));
  const centerX = image.width / 2 - x / shown;
  const centerY = image.height / 2 - y / shown;

  return {
    height,
    originX: clamp(Math.round(centerX - width / 2), 0, image.width - width),
    originY: clamp(Math.round(centerY - height / 2), 0, image.height - height),
    width
  };
}

/**
 * Crops a photo to what the camera frame showed (a cover fit, plus the person's zoom and
 * position) and compresses it. The Feed shows posts in the same frame, so the post looks
 * exactly like the shot did.
 */
export async function cropPhotoToFrame(
  uri: string,
  frame: Size,
  adjust: PhotoAdjust = NO_PHOTO_ADJUST
): Promise<string> {
  const source = ImageManipulator.manipulate(uri);
  const original = await source.renderAsync();
  const cropping = ImageManipulator.manipulate(original).crop(
    adjustedCrop(original, frame, adjust)
  );
  const cropped = await cropping.renderAsync();

  try {
    const result = await cropped.saveAsync({ compress: PHOTO_COMPRESS, format: SaveFormat.JPEG });
    return result.uri;
  } finally {
    source.release();
    original.release();
    cropping.release();
    cropped.release();
  }
}
