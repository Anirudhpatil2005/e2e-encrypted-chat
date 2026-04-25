import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, longtext } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Chat rooms - each room has a unique ID and stores the creator's display name
 * No authentication required - anyone with the room link can join
 */
export const chatRooms = mysqlTable("chat_rooms", {
  id: varchar("id", { length: 32 }).primaryKey(), // Unique room ID (e.g., nanoid)
  creatorDisplayName: varchar("creatorDisplayName", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ChatRoom = typeof chatRooms.$inferSelect;
export type InsertChatRoom = typeof chatRooms.$inferInsert;

/**
 * Room participants - tracks who has joined each room and their public keys for ECDH
 */
export const roomParticipants = mysqlTable("room_participants", {
  id: int("id").autoincrement().primaryKey(),
  roomId: varchar("roomId", { length: 32 }).notNull(),
  displayName: varchar("displayName", { length: 255 }).notNull(),
  publicKeyJWK: longtext("publicKeyJWK").notNull(), // JSON Web Key format for ECDH public key
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
});

export type RoomParticipant = typeof roomParticipants.$inferSelect;
export type InsertRoomParticipant = typeof roomParticipants.$inferInsert;

/**
 * Messages - all messages are encrypted client-side before storage
 * The server stores encrypted content and IV but cannot decrypt
 */
export const messages = mysqlTable("messages", {
  id: varchar("id", { length: 32 }).primaryKey(), // Unique message ID (e.g., nanoid)
  roomId: varchar("roomId", { length: 32 }).notNull(),
  senderDisplayName: varchar("senderDisplayName", { length: 255 }).notNull(),
  encryptedContent: longtext("encryptedContent").notNull(), // Base64-encoded encrypted message
  iv: varchar("iv", { length: 255 }).notNull(), // Base64-encoded IV (12 bytes)
  messageType: mysqlEnum("messageType", ["text", "image", "audio", "video"]).default("text").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;

/**
 * Media files - stores references to encrypted media in S3
 * Each media file has a unique encrypted URL and is tied to a message
 */
export const mediaFiles = mysqlTable("media_files", {
  id: varchar("id", { length: 32 }).primaryKey(),
  messageId: varchar("messageId", { length: 32 }).notNull(),
  roomId: varchar("roomId", { length: 32 }).notNull(),
  mediaType: mysqlEnum("mediaType", ["image", "audio", "video"]).notNull(),
  fileFormat: varchar("fileFormat", { length: 20 }).notNull(), // e.g., "jpeg", "mp3", "mp4"
  storageKey: varchar("storageKey", { length: 512 }).notNull(), // S3 storage key
  fileSize: int("fileSize").notNull(), // File size in bytes
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MediaFile = typeof mediaFiles.$inferSelect;
export type InsertMediaFile = typeof mediaFiles.$inferInsert;