import { requireNativeModule } from "expo";

/**
 * The local `modules/photo-filter` native module: draws a photo through a 4x5 color matrix
 * (Core Image on iOS, ColorMatrix on Android) and saves the result as a JPEG in the cache.
 * It replaced Skia, which weighed several MB in the app for this one job.
 */
type PhotoFilterModule = Readonly<{
  /**
   * Resolves to the `file://` uri of the filtered JPEG. `maxSize` is the longest side of the
   * result in pixels (0 keeps the photo's size); `quality` is the JPEG quality, 0–1.
   */
  applyColorMatrix(
    uri: string,
    matrix: number[],
    maxSize: number,
    quality: number
  ): Promise<string>;
}>;

export const PhotoFilterNative = requireNativeModule<PhotoFilterModule>("PhotoFilter");
