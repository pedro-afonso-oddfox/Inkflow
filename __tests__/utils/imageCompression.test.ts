/**
 * compressImage: photos are shrunk before upload to save mobile data.
 */
import { ImageManipulator } from "expo-image-manipulator";
import { compressImage, FULL_MAX_SIDE, THUMB_MAX_SIDE } from "../../src/utils/imageCompression";

const manipulate = ImageManipulator.manipulate as jest.Mock;

function fakeImage(width: number, height: number) {
  const saved = { uri: "file://out.jpg", width, height };
  const image = { width, height, saveAsync: jest.fn(() => Promise.resolve(saved)) };
  return image;
}

describe("compressImage", () => {
  beforeEach(() => manipulate.mockReset());

  it("resizes the long side of a large landscape photo and saves as JPEG", async () => {
    const original = fakeImage(4000, 3000);
    const resized = fakeImage(FULL_MAX_SIDE, 1200);
    const resize = jest.fn();
    manipulate
      .mockReturnValueOnce({ renderAsync: () => Promise.resolve(original) })
      .mockReturnValueOnce({
        resize: (arg: unknown) => {
          resize(arg);
          return { renderAsync: () => Promise.resolve(resized) };
        },
      });

    const uri = await compressImage("file://big.jpg");

    expect(resize).toHaveBeenCalledWith({ width: FULL_MAX_SIDE });
    expect(resized.saveAsync).toHaveBeenCalledWith({ compress: 0.72, format: "jpeg" });
    expect(uri).toBe("file://out.jpg");
  });

  it("uses the height for portrait photos and honours a custom max side", async () => {
    const original = fakeImage(3000, 4000);
    const resize = jest.fn();
    manipulate
      .mockReturnValueOnce({ renderAsync: () => Promise.resolve(original) })
      .mockReturnValueOnce({
        resize: (arg: unknown) => {
          resize(arg);
          return { renderAsync: () => Promise.resolve(fakeImage(360, THUMB_MAX_SIDE)) };
        },
      });

    await compressImage("file://tall.jpg", { maxSide: THUMB_MAX_SIDE });

    expect(resize).toHaveBeenCalledWith({ height: THUMB_MAX_SIDE });
  });

  it("never upscales a small image, only re-encodes it", async () => {
    const original = fakeImage(800, 600);
    manipulate.mockReturnValueOnce({ renderAsync: () => Promise.resolve(original) });

    await compressImage("file://small.jpg");

    expect(manipulate).toHaveBeenCalledTimes(1);
    expect(original.saveAsync).toHaveBeenCalled();
  });

  it("falls back to the original URI when compression fails", async () => {
    manipulate.mockReturnValueOnce({ renderAsync: () => Promise.reject(new Error("unsupported")) });

    await expect(compressImage("file://weird.heic")).resolves.toBe("file://weird.heic");
  });
});
