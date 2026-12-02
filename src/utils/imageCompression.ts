/**
 * Shrinks photos before they leave the phone.
 *
 * A modern phone photo is 12–48 MP and 3–8 MB. Nobody needs that in a chat
 * bubble or a portfolio grid, and every byte costs the uploader mobile data
 * and battery (radio time), then costs every viewer the same again when it
 * downloads. Capping the long side and re-encoding as JPEG usually brings a
 * photo down to 200–500 KB with no visible difference on a phone screen.
 */
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/** Long side for full-size images (portfolio, chat, healing photos). */
export const FULL_MAX_SIDE = 1600;
/** Long side for grid thumbnails. */
export const THUMB_MAX_SIDE = 480;

export interface CompressOptions {
  maxSide?: number;
  /** JPEG quality 0–1. */
  quality?: number;
}

/**
 * Returns a local URI of a resized JPEG. Never upscales. If anything goes
 * wrong (unsupported format, web without canvas…) the original URI is
 * returned so an upload never fails because of compression.
 */
export async function compressImage(
  uri: string,
  { maxSide = FULL_MAX_SIDE, quality = 0.72 }: CompressOptions = {}
): Promise<string> {
  try {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    const longSide = Math.max(original.width, original.height);
    let image = original;
    if (longSide > maxSide) {
      const resize =
        original.width >= original.height ? { width: maxSide } : { height: maxSide };
      image = await ImageManipulator.manipulate(original).resize(resize).renderAsync();
    }
    const result = await image.saveAsync({ compress: quality, format: SaveFormat.JPEG });
    return result.uri;
  } catch {
    return uri;
  }
}
