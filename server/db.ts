import { eq, and } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, chatRooms, roomParticipants, messages, mediaFiles } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Chat room queries
export async function createChatRoom(roomId: string, creatorDisplayName: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(users).values({
    id: undefined,
    openId: `room_${roomId}`,
    name: creatorDisplayName,
    role: "user",
  }).onDuplicateKeyUpdate({ set: {} });
  
  const result = await db.insert(chatRooms).values({
    id: roomId,
    creatorDisplayName,
  });
  
  return { id: roomId, creatorDisplayName };
}

export async function getChatRoom(roomId: string) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(chatRooms).where(eq(chatRooms.id, roomId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function addRoomParticipant(roomId: string, displayName: string, publicKeyJWK: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(roomParticipants).values({
    roomId,
    displayName,
    publicKeyJWK,
  });
  
  return result;
}

export async function updateRoomParticipantPublicKey(participantId: number, publicKeyJWK: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .update(roomParticipants)
    .set({ publicKeyJWK })
    .where(eq(roomParticipants.id, participantId));
}

export async function getRoomParticipants(roomId: string) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(roomParticipants).where(eq(roomParticipants.roomId, roomId));
}

export async function saveMessage(
  messageId: string,
  roomId: string,
  senderDisplayName: string,
  encryptedContent: string,
  iv: string,
  messageType: "text" | "image" | "audio" | "video" = "text"
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(messages).values({
    id: messageId,
    roomId,
    senderDisplayName,
    encryptedContent,
    iv,
    messageType,
  });
}

export async function getRoomMessages(roomId: string) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(messages).where(eq(messages.roomId, roomId)).orderBy(messages.createdAt);
}

export async function saveMediaFile(
  mediaId: string,
  messageId: string,
  roomId: string,
  mediaType: "image" | "audio" | "video",
  fileFormat: string,
  storageKey: string,
  fileSize: number
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(mediaFiles).values({
    id: mediaId,
    messageId,
    roomId,
    mediaType,
    fileFormat,
    storageKey,
    fileSize,
  });
}

export async function getMediaForMessage(messageId: string) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(mediaFiles).where(eq(mediaFiles.messageId, messageId));
}

export async function getParticipantByName(roomId: string, displayName: string) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(roomParticipants)
    .where(and(
      eq(roomParticipants.roomId, roomId),
      eq(roomParticipants.displayName, displayName)
    ))
    .limit(1);
  
  return result.length > 0 ? result[0] : undefined;
}
