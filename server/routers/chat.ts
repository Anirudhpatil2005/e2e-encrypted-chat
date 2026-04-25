import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { nanoid } from "nanoid";
import {
  createChatRoom,
  getChatRoom,
  addRoomParticipant,
  getRoomParticipants,
  saveMessage,
  getRoomMessages,
  saveMediaFile,
  getMediaForMessage,
  getParticipantByName,
  updateRoomParticipantPublicKey,
} from "../db";

export const chatRouter = router({
  /**
   * Create a new chat room
   * Returns a unique room ID that can be shared as a link
   */
  createRoom: publicProcedure
    .input(
      z.object({
        displayName: z.string().min(1).max(255),
      })
    )
    .mutation(async ({ input }) => {
      const roomId = nanoid(12);
      await createChatRoom(roomId, input.displayName);

      return {
        roomId,
        shareLink: `/chat/${roomId}`,
      };
    }),

  /**
   * Get chat room details
   */
  getRoom: publicProcedure
    .input(z.object({ roomId: z.string() }))
    .query(async ({ input }) => {
      const room = await getChatRoom(input.roomId);
      if (!room) {
        throw new Error("Chat room not found");
      }
      return room;
    }),

  /**
   * Join a chat room as a participant
   * Stores the participant's public key for ECDH key exchange
   */
  joinRoom: publicProcedure
    .input(
      z.object({
        roomId: z.string(),
        displayName: z.string().min(1).max(255),
        publicKeyJWK: z.string(), // JSON stringified JWK
      })
    )
    .mutation(async ({ input }) => {
      const room = await getChatRoom(input.roomId);
      if (!room) {
        throw new Error("Chat room not found");
      }

      // Check if participant already exists
      const existing = await getParticipantByName(input.roomId, input.displayName);
      if (existing) {
        await updateRoomParticipantPublicKey(existing.id, input.publicKeyJWK);

        const otherParticipants = (await getRoomParticipants(input.roomId)).filter(
          (participant) => participant.id !== existing.id
        );

        // Return existing participant data
        return {
          participantId: existing.id,
          otherParticipants,
        };
      }

      // Add new participant
      await addRoomParticipant(input.roomId, input.displayName, input.publicKeyJWK);

      // Return only other participants so the client does not derive a shared
      // key from its own public key.
      const participants = await getRoomParticipants(input.roomId);
      const newParticipant = participants.find(
        (participant) => participant.displayName === input.displayName
      );

      return {
        participantId: newParticipant?.id,
        otherParticipants: participants.filter(
          (participant) => participant.id !== newParticipant?.id
        ),
      };
    }),

  /**
   * Get all participants in a room
   */
  getRoomParticipants: publicProcedure
    .input(z.object({ roomId: z.string() }))
    .query(async ({ input }) => {
      return await getRoomParticipants(input.roomId);
    }),

  /**
   * Send an encrypted message
   * Message is already encrypted client-side before being sent
   */
  sendMessage: publicProcedure
    .input(
      z.object({
        roomId: z.string(),
        senderDisplayName: z.string(),
        encryptedContent: z.string(), // Base64-encoded encrypted message
        iv: z.string(), // Base64-encoded IV
        messageType: z.enum(["text", "image", "audio", "video"]).default("text"),
      })
    )
    .mutation(async ({ input }) => {
      const messageId = nanoid(12);

      await saveMessage(
        messageId,
        input.roomId,
        input.senderDisplayName,
        input.encryptedContent,
        input.iv,
        input.messageType
      );

      return {
        messageId,
        createdAt: new Date(),
      };
    }),

  /**
   * Get all messages in a room
   * Messages are encrypted - client must decrypt them
   */
  getRoomMessages: publicProcedure
    .input(z.object({ roomId: z.string() }))
    .query(async ({ input }) => {
      return await getRoomMessages(input.roomId);
    }),

  /**
   * Upload media file and get storage reference
   * Media is encrypted client-side before upload
   */
  uploadMedia: publicProcedure
    .input(
      z.object({
        roomId: z.string(),
        messageId: z.string(),
        mediaType: z.enum(["image", "audio", "video"]),
        fileFormat: z.string(), // e.g., "jpeg", "mp3", "mp4"
        fileSize: z.number(),
        storageKey: z.string(), // S3 storage key
      })
    )
    .mutation(async ({ input }) => {
      const mediaId = nanoid(12);

      await saveMediaFile(
        mediaId,
        input.messageId,
        input.roomId,
        input.mediaType,
        input.fileFormat,
        input.storageKey,
        input.fileSize
      );

      return {
        mediaId,
        storageKey: input.storageKey,
      };
    }),

  /**
   * Get media files for a message
   */
  getMessageMedia: publicProcedure
    .input(z.object({ messageId: z.string() }))
    .query(async ({ input }) => {
      return await getMediaForMessage(input.messageId);
    }),

  /**
   * Get a signed URL for media file download
   * URL is time-limited and tied to the room
   */
  getMediaUrl: publicProcedure
    .input(
      z.object({
        roomId: z.string(),
        storageKey: z.string(),
        expiresIn: z.number().default(3600), // 1 hour default
      })
    )
    .query(async ({ input }) => {
      // This would call the storage helper to get a signed URL
      // For now, return a placeholder that the client will handle
      return {
        url: `/api/media/${input.roomId}/${input.storageKey}`,
        expiresIn: input.expiresIn,
      };
    }),
});
