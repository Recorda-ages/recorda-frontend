// The local photo-filter module draws natively. The mock records each call and resolves to
// a new cache file, like the real module.
let mockRenderCount = 0;

export const mockApplyColorMatrix = jest.fn(
  async (_uri: string, _matrix: number[], _maxSize: number, _quality: number) =>
    `file:///cache/recorda-filter-${++mockRenderCount}.jpg`
);

export const PhotoFilterNative = { applyColorMatrix: mockApplyColorMatrix };
