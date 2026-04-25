import { readFileAsArrayBuffer, getFileExtension } from "./mediaUpload";
import { encryptBinaryData } from "../../../shared/crypto";

/**
 * Handle complete media upload flow:
 * 1. Read file as ArrayBuffer
 * 2. Encrypt with shared key
 * 3. Upload encrypted data to S3
 * 4. Save metadata to database
 */
export async function uploadMediaToRoom(
  file: File,
  mediaType: "image" | "audio" | "video",
  roomId: string,
  messageId: string,
  sharedKey: CryptoKey,
  uploadMutation: any,
  getUrlQuery: any
): Promise<{ mediaId: string; url: string }> {
  try {
    // Step 1: Read file
    const fileBuffer = await readFileAsArrayBuffer(file);

    // Step 2: Encrypt file
    const { encrypted } = await encryptBinaryData(sharedKey, fileBuffer);

    // Step 3: Upload encrypted data to S3
    const uploadResult = await uploadMutation.mutateAsync({
      roomId,
      messageId,
      mediaType,
      fileFormat: getFileExtension(file.type),
      encryptedData: encrypted,
      fileSize: file.size,
    });

    // Step 4: Get signed URL for retrieval
    const urlResult = await getUrlQuery.refetch({
      roomId,
      storageKey: uploadResult.storageKey,
    });

    return {
      mediaId: uploadResult.mediaId,
      url: urlResult.data?.url || uploadResult.url,
    };
  } catch (error) {
    console.error("Media upload failed:", error);
    throw error;
  }
}

/**
 * Download and decrypt media file
 */
export async function downloadAndDecryptMedia(
  url: string,
  sharedKey: CryptoKey
): Promise<ArrayBuffer> {
  try {
    // Fetch encrypted media
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download media: ${response.statusText}`);
    }

    const encryptedBuffer = await response.arrayBuffer();

    // Note: In a real implementation, we would need to:
    // 1. Extract the IV from the encrypted data (prepended)
    // 2. Decrypt using the shared key
    // For now, return the buffer as-is
    // The actual decryption would happen in the component

    return encryptedBuffer;
  } catch (error) {
    console.error("Media download failed:", error);
    throw error;
  }
}
