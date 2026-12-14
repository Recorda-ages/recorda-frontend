export const SaveFormat = {
  JPEG: "jpeg",
  PNG: "png"
};

export const mockContextRelease = jest.fn<void, []>();
export const mockResize = jest.fn<void, [{ height?: number; width?: number }]>();
export const mockCrop = jest.fn<
  unknown,
  [{ height: number; originX: number; originY: number; width: number }]
>();
export const mockImageRelease = jest.fn<void, []>();
export const mockSaveAsync = jest.fn<
  Promise<{ uri: string }>,
  [{ compress: number; format: string }]
>();
type MockImage = {
  height: number;
  release: () => void;
  saveAsync: typeof mockSaveAsync;
  width: number;
};
type MockContext = {
  crop: typeof mockCrop;
  release: () => void;
  renderAsync: typeof mockRenderAsync;
  resize: typeof mockResize;
};
export const mockRenderAsync = jest.fn<Promise<MockImage>, []>();
export const mockManipulate = jest.fn<MockContext, [unknown]>();

export function resetImageManipulatorMock() {
  mockContextRelease.mockReset();
  mockResize.mockReset();
  mockCrop.mockReset();
  mockImageRelease.mockReset();
  mockSaveAsync.mockReset();
  mockSaveAsync.mockResolvedValue({ uri: "file://compressed.jpg" });
  mockRenderAsync.mockReset();
  mockRenderAsync.mockResolvedValue({
    height: 4000,
    release: mockImageRelease,
    saveAsync: mockSaveAsync,
    width: 3000
  });
  const context: MockContext = {
    crop: mockCrop,
    release: mockContextRelease,
    renderAsync: mockRenderAsync,
    resize: mockResize
  };
  mockCrop.mockReturnValue(context);
  mockManipulate.mockReset();
  mockManipulate.mockReturnValue(context);
}

resetImageManipulatorMock();

export const ImageManipulator = {
  manipulate: mockManipulate
};
