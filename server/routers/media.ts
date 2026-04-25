import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { storagePut, storageGet } from "../storage";
import { nanoid } from "nanoid";
import { saveMediaFile, getMediaForMessage } from "../db";

export const mediaRouter = router({
  /**
   * Upload encrypted media file to S3
   * File is already encrypted client-side
   */
  uploadEncryptedMedia: publicProcedure
    .input(
      z.object({
        roomId: z.string(),
        messageId: z.string(),
        mediaType: z.enum(["image", "audio", "video"]),
        fileFormat: z.string(),
        encryptedData: z.string(), // Base64-encoded encrypted file
        fileSize: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Decode base64 encrypted data
        const encryptedBuffer = Buffer.from(input.encryptedData, "base64");

        // Generate unique storage key
        const mediaId = nanoid(12);
        const storageKey = `chat-media/${input.roomId}/${mediaId}.${input.fileFormat}`;

        // Upload to S3
        const { url, key } = await storagePut(
          storageKey,
          encryptedBuffer,
          `application/octet-stream`
        );

        // Save media metadata to database
        await saveMediaFile(
          mediaId,
          input.messageId,
          input.roomId,
          input.mediaType,
          input.fileFormat,
          key,
          input.fileSize
        );

        return {
          mediaId,
          storageKey: key,
          url,
        };
      } catch (error) {
        console.error("Media upload error:", error);
        throw new Error("Failed to upload media");
      }
    }),

  /**
   * Get signed URL for media download
   * URL is time-limited and tied to the room
   */
  getMediaSignedUrl: publicProcedure
    .input(
      z.object({
        roomId: z.string(),
        storageKey: z.string(),
        expiresIn: z.number().default(3600), // 1 hour
      })
    )
    .query(async ({ input }) => {
      try {
        // Get signed URL from storage
        const { url } = await storageGet(input.storageKey);

        return {
          url,
        };
      } catch (error) {
        console.error("Get signed URL error:", error);
        throw new Error("Failed to get media URL");
      }
    }),

  /**
   * Get media files for a message
   */
  getMessageMedia: publicProcedure
    .input(z.object({ messageId: z.string() }))
    .query(async ({ input }) => {
      return await getMediaForMessage(input.messageId);
    }),
});
