import { ImageFormat, Skia } from "@shopify/react-native-skia";
import { File, Paths } from "expo-file-system";

/**
 * Photo filters of the New Recorda review, as Skia 4x5 color matrices (rows R, G, B, A;
 * columns R, G, B, A and an offset in 0–1). "original" has none: the photo goes as taken.
 */
export type PhotoFilterId =
  "original" | "vivid" | "warm" | "cool" | "fade" | "mono" | "noir" | "sepia";

export type PhotoFilter = Readonly<{ id: PhotoFilterId; matrix: readonly number[] | null }>;

// Rec. 709 luminance weights, for the black-and-white filters.
const LR = 0.2126;
const LG = 0.7152;
const LB = 0.0722;

function saturation(amount: number): number[] {
  const inv = 1 - amount;
  // prettier-ignore
  return [
    LR * inv + amount, LG * inv, LB * inv, 0, 0,
    LR * inv, LG * inv + amount, LB * inv, 0, 0,
    LR * inv, LG * inv, LB * inv + amount, 0, 0,
    0, 0, 0, 1, 0
  ];
}

/** Applies `b` after `a` (both 4x5). */
function then(a: readonly number[], b: readonly number[]): number[] {
  const out: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      let value = col === 4 ? b[row * 5 + 4] : 0;
      for (let k = 0; k < 4; k++) value += b[row * 5 + k] * a[k * 5 + col];
      out.push(value);
    }
  }
  return out;
}

/** Scales each channel and adds an offset (contrast/tint). */
function channels(
  scale: readonly [number, number, number],
  offset: readonly [number, number, number] = [0, 0, 0]
): number[] {
  // prettier-ignore
  return [
    scale[0], 0, 0, 0, offset[0],
    0, scale[1], 0, 0, offset[1],
    0, 0, scale[2], 0, offset[2],
    0, 0, 0, 1, 0
  ];
}

const contrast = (amount: number) => {
  const offset = (1 - amount) / 2;
  return channels([amount, amount, amount], [offset, offset, offset]);
};

export const PHOTO_FILTERS: readonly PhotoFilter[] = [
  { id: "original", matrix: null },
  { id: "vivid", matrix: then(saturation(1.45), contrast(1.1)) },
  { id: "warm", matrix: then(saturation(1.1), channels([1.08, 1.0, 0.86], [0.03, 0.01, 0])) },
  { id: "cool", matrix: channels([0.9, 1.0, 1.1], [0, 0.01, 0.04]) },
  { id: "fade", matrix: then(saturation(0.75), channels([0.85, 0.85, 0.85], [0.1, 0.1, 0.1])) },
  { id: "mono", matrix: saturation(0) },
  { id: "noir", matrix: then(saturation(0), contrast(1.35)) },
  {
    id: "sepia",
    // prettier-ignore
    matrix: [
      0.393, 0.769, 0.189, 0, 0,
      0.349, 0.686, 0.168, 0, 0,
      0.272, 0.534, 0.131, 0, 0,
      0, 0, 0, 1, 0
    ]
  }
];

export function photoFilter(id: PhotoFilterId): PhotoFilter {
  return PHOTO_FILTERS.find((filter) => filter.id === id) ?? PHOTO_FILTERS[0];
}

/** JPEG quality of a filtered photo (0–100): the same as an unfiltered post (`PHOTO_COMPRESS`). */
export const FILTERED_PHOTO_QUALITY = 95;

/**
 * Draws the photo through the filter's color matrix and saves the result as a new JPEG,
 * so what is uploaded (or saved to the gallery) is what the review showed.
 */
export async function applyPhotoFilter(uri: string, matrix: readonly number[]): Promise<string> {
  const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri));
  if (!image) throw new Error("Unable to decode the photo");
  const width = image.width();
  const height = image.height();
  const surface = Skia.Surface.MakeOffscreen(width, height) ?? Skia.Surface.Make(width, height);
  if (!surface) throw new Error("Unable to create a drawing surface");

  const paint = Skia.Paint();
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix([...matrix]));
  surface.getCanvas().drawImage(image, 0, 0, paint);
  surface.flush();
  // An offscreen (GPU) snapshot is read back to the CPU before it can be encoded.
  const snapshot = surface.makeImageSnapshot();
  const bytes = (snapshot.makeNonTextureImage() ?? snapshot).encodeToBytes(
    ImageFormat.JPEG,
    FILTERED_PHOTO_QUALITY
  );

  const file = new File(Paths.cache, `recorda-filter-${Date.now()}.jpg`);
  await file.write(bytes);
  return file.uri;
}
