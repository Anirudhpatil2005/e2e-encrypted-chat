import { Server as HTTPServer } from "http";
import { WebSocketServer, WebSocket } from "ws";

interface RoomConnection {
  ws: WebSocket;
  roomId: string;
  displayName: string;
  publicKeyJWK?: string;
}

const roomConnections = new Map<string, Set<RoomConnection>>();
const clientConnections = new Map<WebSocket, RoomConnection>();

export function setupWebSocket(server: HTTPServer) {
  const wss = new WebSocketServer({ server, path: "/api/ws" });

  wss.on("connection", (ws: WebSocket) => {
    console.log("[WebSocket] New client connected");

    ws.on("message", (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());
        handleWebSocketMessage(ws, message);
      } catch (error) {
        console.error("[WebSocket] Failed to parse message:", error);
        ws.send(
          JSON.stringify({
            type: "error",
            error: "Invalid message format",
          })
        );
      }
    });

    ws.on("close", () => {
      handleClientDisconnect(ws);
      console.log("[WebSocket] Client disconnected");
    });

    ws.on("error", (error: Error) => {
      console.error("[WebSocket] Error:", error);
    });
  });

  return wss;
}

function handleWebSocketMessage(
  ws: WebSocket,
  message: Record<string, any>
) {
  const { type, roomId, displayName, publicKeyJWK, payload } = message;

  switch (type) {
    case "join":
      handleJoinRoom(ws, roomId, displayName, publicKeyJWK);
      break;

    case "message":
      handleNewMessage(ws, roomId, payload);
      break;

    case "typing":
      handleTypingIndicator(ws, roomId, displayName);
      break;

    case "leave":
      handleLeaveRoom(ws, roomId);
      break;

    default:
      console.warn(`[WebSocket] Unknown message type: ${type}`);
  }
}

function handleJoinRoom(
  ws: WebSocket,
  roomId: string,
  displayName: string,
  publicKeyJWK?: string
) {
  const connection: RoomConnection = { ws, roomId, displayName, publicKeyJWK };

  // Store connection
  clientConnections.set(ws, connection);

  if (!roomConnections.has(roomId)) {
    roomConnections.set(roomId, new Set());
  }
  roomConnections.get(roomId)!.add(connection);

  // Notify all clients in the room that someone joined
  broadcastToRoom(roomId, {
    type: "participant_joined",
    displayName,
    publicKeyJWK,
    timestamp: new Date().toISOString(),
  });

  // Send confirmation to the joining client
  ws.send(
    JSON.stringify({
      type: "joined",
      roomId,
      displayName,
      timestamp: new Date().toISOString(),
    })
  );

  console.log(`[WebSocket] ${displayName} joined room ${roomId}`);
}

function handleNewMessage(ws: WebSocket, roomId: string, payload: any) {
  const connection = clientConnections.get(ws);
  if (!connection) {
    ws.send(JSON.stringify({ type: "error", error: "Not in a room" }));
    return;
  }

  // Broadcast message to all clients in the room
  broadcastToRoom(roomId, {
    type: "new_message",
    messageId: payload.messageId,
    senderDisplayName: payload.senderDisplayName,
    encryptedContent: payload.encryptedContent,
    iv: payload.iv,
    messageType: payload.messageType,
    timestamp: new Date().toISOString(),
  });
}

function handleTypingIndicator(ws: WebSocket, roomId: string, displayName: string) {
  // Broadcast typing indicator to all other clients in the room
  broadcastToRoom(roomId, {
    type: "user_typing",
    displayName,
    timestamp: new Date().toISOString(),
  });
}

function handleLeaveRoom(ws: WebSocket, roomId: string) {
  const connection = clientConnections.get(ws);
  if (!connection) return;

  const room = roomConnections.get(roomId);
  if (room) {
    room.delete(connection);
    if (room.size === 0) {
      roomConnections.delete(roomId);
    }
  }

  clientConnections.delete(ws);

  // Notify remaining clients
  broadcastToRoom(roomId, {
    type: "participant_left",
    displayName: connection.displayName,
    timestamp: new Date().toISOString(),
  });

  console.log(`[WebSocket] ${connection.displayName} left room ${roomId}`);
}

function handleClientDisconnect(ws: WebSocket) {
  const connection = clientConnections.get(ws);
  if (!connection) return;

  const room = roomConnections.get(connection.roomId);
  if (room) {
    room.delete(connection);
    if (room.size === 0) {
      roomConnections.delete(connection.roomId);
    } else {
      // Notify remaining clients
      broadcastToRoom(connection.roomId, {
        type: "participant_left",
        displayName: connection.displayName,
        timestamp: new Date().toISOString(),
      });
    }
  }

  clientConnections.delete(ws);
}

function broadcastToRoom(roomId: string, message: any) {
  const room = roomConnections.get(roomId);
  if (!room) return;

  const messageStr = JSON.stringify(message);
  room.forEach((connection) => {
    if (connection.ws.readyState === WebSocket.OPEN) {
      connection.ws.send(messageStr);
    }
  });
}

/**
 * Get the number of active connections in a room
 */
export function getRoomConnectionCount(roomId: string): number {
  return roomConnections.get(roomId)?.size ?? 0;
}

/**
 * Broadcast a server-side notification to a room
 */
export function notifyRoom(roomId: string, message: any) {
  broadcastToRoom(roomId, message);
}
