import type { PropsWithChildren } from "react";
import { View } from "react-native";

// Skia draws natively (or through CanvasKit, too heavy for unit tests). The mock renders
// plain views carrying the props, and records what applyPhotoFilter draws.

/** What the image passed to useImage decodes to in tests: a stand-in object. */
export const mockSkImage = { height: () => 1200, width: () => 900 };

/** null until a test sets it; then useImage returns it for any source. */
export const mockUseImage = jest.fn((source: unknown) => (source ? mockSkImage : null));
export const useImage = (source: unknown) => mockUseImage(source);

export function Canvas({ children, ...props }: PropsWithChildren<Record<string, unknown>>) {
  return (
    <View testID="skia-canvas" {...props}>
      {children}
    </View>
  );
}

export function Image({ children, ...props }: PropsWithChildren<Record<string, unknown>>) {
  return (
    <View testID="skia-image" {...props}>
      {children}
    </View>
  );
}

export function ColorMatrix(props: { matrix: number[] }) {
  return <View testID="skia-color-matrix" {...props} />;
}

export function Fill({ children }: PropsWithChildren) {
  return <View testID="skia-fill">{children}</View>;
}

export function Shader(props: { uniforms: Record<string, unknown> }) {
  return <View testID="skia-shader" {...props} />;
}

export const ImageFormat = { JPEG: 3, PNG: 4, WEBP: 6 };

export const mockDrawImage = jest.fn();
export const mockSetColorFilter = jest.fn();
export const mockEncodeToBytes = jest.fn(() => new Uint8Array([0xff, 0xd8]));

const snapshot = { encodeToBytes: mockEncodeToBytes, makeNonTextureImage: () => null };
const surface = {
  flush: jest.fn(),
  getCanvas: () => ({ drawImage: mockDrawImage }),
  makeImageSnapshot: () => snapshot
};

export const Skia = {
  ColorFilter: { MakeMatrix: (matrix: number[]) => ({ matrix }) },
  Data: { fromURI: jest.fn(async (uri: string) => ({ uri })) },
  Image: { MakeImageFromEncoded: jest.fn(() => mockSkImage) },
  Paint: () => ({ setColorFilter: mockSetColorFilter }),
  RuntimeEffect: { Make: jest.fn((sksl: string) => ({ sksl })) },
  Surface: { Make: jest.fn(() => surface), MakeOffscreen: jest.fn(() => surface) }
};
