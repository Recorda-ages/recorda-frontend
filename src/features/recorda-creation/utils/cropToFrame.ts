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

/**
 * Crops a photo to what the camera frame showed (the frame displays it with a cover fit)
 * and compresses it. The Feed shows posts in the same frame, so the post looks exactly
 * like the shot did.
 */
export async function cropPhotoToFrame(uri: string, aspectRatio: number): Promise<string> {
  const source = ImageManipulator.manipulate(uri);
  const original = await source.renderAsync();
  const cropping = ImageManipulator.manipulate(original).crop(centeredCrop(original, aspectRatio));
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
