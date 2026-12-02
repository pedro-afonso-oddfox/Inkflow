/**
 * useMediaUpload HOOK
 *
 * 📚 LESSON: File uploads in React Native have 3 steps:
 * 1. Pick the file from camera/gallery (expo-image-picker)
 * 2. Upload it to Firebase Storage (get a download URL back)
 * 3. Save the URL to Firestore so other users can see it
 *
 * Firebase Storage works like this:
 * - ref(storage, "path/filename.jpg") → creates a reference (a pointer)
 * - uploadBytesResumable(ref, bytes) → starts the upload, fires progress events
 * - getDownloadURL(ref) → returns the public HTTPS URL after upload
 *
 * We track upload progress (0–1) so we can show a progress bar in the UI.
 * The `onProgress` callback lets the caller update their own state.
 */

import { useState } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { storage } from "@services/firebase/config";
import { STORAGE_PATHS } from "@utils/constants";
import { compressImage, THUMB_MAX_SIDE } from "@utils/imageCompression";

export type MediaType = "image" | "video";

export interface UploadedMedia {
  url: string;
  thumbnailUrl: string; // same as url for images; first frame for video (future)
  type: MediaType;
  width?: number;
  height?: number;
  duration?: number; // seconds, for video
}

interface UseMediaUploadOptions {
  onProgress?: (progress: number) => void;
}

/**
 * Pick from camera roll and upload to Firebase Storage.
 * Returns the public download URL.
 */
export function useMediaUpload(options: UseMediaUploadOptions = {}) {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  /**
   * Opens the device image/video picker.
   * Returns null if the user cancelled.
   *
   * 📖 ImagePicker.launchImageLibraryAsync is non-blocking — it opens the
   * OS picker and resolves when the user picks something or cancels.
   * `allowsEditing: true` shows a crop UI before returning.
   */
  const pickMedia = async (
    mediaTypes: "images" | "videos" | "all" = "images",
    allowsEditing = false
  ): Promise<ImagePicker.ImagePickerAsset | null> => {
    // Request permission first
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setError("Camera roll permission is required to upload photos.");
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes:
        mediaTypes === "images"
          ? ImagePicker.MediaTypeOptions.Images
          : mediaTypes === "videos"
            ? ImagePicker.MediaTypeOptions.Videos
            : ImagePicker.MediaTypeOptions.All,
      allowsEditing,
      aspect: allowsEditing ? [1, 1] : undefined,
      // Picker quality is only a first pass: uploadToStorage resizes and
      // re-encodes every image anyway, so skip the extra work here.
      quality: 1,
      videoMaxDuration: 60, // seconds
      // iOS: export 720p instead of the original (often 4K). Android has no
      // equivalent picker option; the 60 s cap still bounds the size there.
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    });

    if (result.canceled) return null;
    return result.assets[0];
  };

  /**
   * Takes a photo with the device camera.
   */
  const takePhoto = async (): Promise<ImagePicker.ImagePickerAsset | null> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      setError("Camera permission is required to take photos.");
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });

    if (result.canceled) return null;
    return result.assets[0];
  };

  /**
   * Uploads a local file URI to Firebase Storage.
   *
   * 📖 Steps:
   * 1. Fetch the local file as a Blob (binary data)
   * 2. Create a Storage reference at the given path
   * 3. uploadBytesResumable fires onSnapshot events with progress
   * 4. On complete, getDownloadURL gives us the public URL
   */
  const uploadToStorage = async (
    localUri: string,
    storagePath: string,
    mimeType: string = "image/jpeg",
    /** Long side in px for images. Defaults to full size (1600). */
    maxSide?: number
  ): Promise<string> => {
    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      // Images are resized + re-encoded first: a 5 MB phone photo becomes
      // ~300 KB, which saves data and battery for the uploader and for
      // everyone who views it later.
      const uploadUri = mimeType.startsWith("image/")
        ? await compressImage(localUri, maxSide ? { maxSide } : undefined)
        : localUri;

      // Convert local URI to Blob
      // React Native's `fetch` can read local file:// URIs
      const response = await fetch(uploadUri);
      const blob = await response.blob();

      // Create the Firebase Storage reference
      const storageRef = ref(storage, storagePath);

      // Start the upload — resumable means we get progress events
      return await new Promise((resolve, reject) => {
        const uploadTask = uploadBytesResumable(storageRef, blob, {
          contentType: mimeType,
          // Uploaded files never change (new upload = new path), so let
          // phones and the CDN keep them for a year instead of re-downloading.
          cacheControl: "public, max-age=31536000, immutable",
        });

        uploadTask.on(
          "state_changed",
          (snapshot) => {
            // Progress: bytesTransferred / totalBytes = 0 → 1
            const p = snapshot.bytesTransferred / snapshot.totalBytes;
            setProgress(p);
            options.onProgress?.(p);
          },
          (err) => {
            setError(err.message);
            setIsUploading(false);
            reject(err);
          },
          async () => {
            // Upload complete — get the public HTTPS download URL
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
            setIsUploading(false);
            setProgress(1);
            resolve(downloadUrl);
          }
        );
      });
    } catch (err: any) {
      setError(err.message ?? "Upload failed");
      setIsUploading(false);
      throw err;
    }
  };

  /**
   * Uploads a small grid thumbnail (480 px long side) next to an image.
   * Grids and lists load this instead of the full image.
   */
  const uploadThumbnail = (localUri: string, storagePath: string): Promise<string> =>
    uploadToStorage(localUri, storagePath, "image/jpeg", THUMB_MAX_SIDE);

  /**
   * Deletes a file from Firebase Storage by its full path.
   * Call this when the user removes a portfolio post or profile photo.
   */
  const deleteFromStorage = async (storagePath: string): Promise<void> => {
    const storageRef = ref(storage, storagePath);
    await deleteObject(storageRef);
  };

  /**
   * High-level helper: pick from library + upload in one call.
   * Returns the download URL, or null if the user cancelled.
   */
  const pickAndUpload = async (
    storagePath: string,
    opts?: {
      mediaTypes?: "images" | "videos" | "all";
      allowsEditing?: boolean;
    }
  ): Promise<UploadedMedia | null> => {
    const asset = await pickMedia(opts?.mediaTypes, opts?.allowsEditing);
    if (!asset) return null;

    const mimeType =
      asset.type === "video" ? "video/mp4" : "image/jpeg";

    const url = await uploadToStorage(asset.uri, storagePath, mimeType);

    return {
      url,
      thumbnailUrl: url, // for video, you'd generate a thumbnail separately
      type: (asset.type as MediaType) ?? "image",
      width: asset.width,
      height: asset.height,
      duration: asset.duration ?? undefined,
    };
  };

  return {
    pickMedia,
    takePhoto,
    uploadToStorage,
    uploadThumbnail,
    deleteFromStorage,
    pickAndUpload,
    isUploading,
    progress,
    error,
  };
}
