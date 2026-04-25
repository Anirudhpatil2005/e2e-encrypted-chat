/**
 * Media upload utilities for handling images, audio, and video
 * Files are encrypted client-side before upload
 */

export type MediaType = "image" | "audio" | "video";

// Supported formats
export const SUPPORTED_FORMATS = {
  image: ["image/jpeg", "image/png", "image/gif", "image/webp"],
  audio: ["audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4"],
  video: ["video/mp4", "video/webm"],
};

export const FORMAT_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

/**
 * Validate file type and size
 */
export function validateMediaFile(
  file: File,
  mediaType: MediaType
): { valid: boolean; error?: string } {
  const supportedMimes = SUPPORTED_FORMATS[mediaType];

  if (!supportedMimes.includes(file.type)) {
    return {
      valid: false,
      error: `Unsupported ${mediaType} format. Supported: ${supportedMimes.join(", ")}`,
    };
  }

  // Size limits
  const maxSizes = {
    image: 10 * 1024 * 1024, // 10MB
    audio: 50 * 1024 * 1024, // 50MB
    video: 100 * 1024 * 1024, // 100MB
  };

  if (file.size > maxSizes[mediaType]) {
    return {
      valid: false,
      error: `File too large. Max size: ${maxSizes[mediaType] / 1024 / 1024}MB`,
    };
  }

  return { valid: true };
}

/**
 * Read file as ArrayBuffer for encryption
 */
export async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (result instanceof ArrayBuffer) {
        resolve(result);
      } else {
        reject(new Error("Failed to read file"));
      }
    };
    reader.onerror = () => reject(new Error("File read error"));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Get media type from file
 */
export function getMediaType(mimeType: string): MediaType | null {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("audio/")) return "audio";
  if (mimeType.startsWith("video/")) return "video";
  return null;
}

/**
 * Get file extension from MIME type
 */
export function getFileExtension(mimeType: string): string {
  return (FORMAT_EXTENSIONS as Record<string, string>)[mimeType] || "bin";
}

/**
 * Create a preview URL for media (for local preview before upload)
 */
export function createMediaPreviewUrl(file: File): string {
  return URL.createObjectURL(file);
}

/**
 * Revoke preview URL to free memory
 */
export function revokeMediaPreviewUrl(url: string): void {
  URL.revokeObjectURL(url);
}

/**
 * Get dimensions of an image
 */
export async function getImageDimensions(
  file: File
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("File read error"));
    reader.readAsDataURL(file);
  });
}

/**
 * Get duration of audio/video file
 */
export async function getMediaDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const media = new Audio();
      media.onloadedmetadata = () => {
        resolve(media.duration);
      };
      media.onerror = () => reject(new Error("Failed to load media"));
      media.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("File read error"));
    reader.readAsDataURL(file);
  });
}

/**
 * Format duration in seconds to HH:MM:SS
 */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Format file size to human-readable format
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}
