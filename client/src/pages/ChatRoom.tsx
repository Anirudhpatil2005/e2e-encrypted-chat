import { useEffect, useRef, useState } from "react";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Send, Copy, Check } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useEncryption } from "@/hooks/useEncryption";
import { MediaUpload } from "@/components/MediaUpload";
import { CompactMediaPreview } from "@/components/MediaDisplay";
import { readFileAsArrayBuffer, getFileExtension } from "@/utils/mediaUpload";
import { encryptBinaryData } from "../../../shared/crypto";
import { toast } from "sonner";

interface Message {
  id: string;
  senderDisplayName: string;
  encryptedContent: string;
  iv: string;
  messageType: "text" | "image" | "audio" | "video";
  createdAt: Date;
  decryptedContent?: string;
  mediaUrl?: string;
}

export default function ChatRoom() {
  const [, params] = useRoute("/chat/:roomId");
  const roomId = params?.roomId as string;

  const [displayName, setDisplayName] = useState<string>(() => {
    return localStorage.getItem(`chat_${roomId}_displayName`) || "";
  });
  const [hasJoined, setHasJoined] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [participants, setParticipants] = useState<any[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showMediaUpload, setShowMediaUpload] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const encryption = useEncryption();

  // Get room details
  const { data: room, isLoading: roomLoading } = trpc.chat.getRoom.useQuery(
    { roomId },
    { enabled: !!roomId }
  );

  // Get existing messages
  const { data: existingMessages } = trpc.chat.getRoomMessages.useQuery(
    { roomId },
    { enabled: !!roomId && hasJoined }
  );

  // Join room mutation
  const joinRoomMutation = trpc.chat.joinRoom.useMutation();

  // Send message mutation
  const sendMessageMutation = trpc.chat.sendMessage.useMutation();

  // Upload media mutation
  const uploadMediaMutation = trpc.chat.uploadMedia.useMutation();

  // Initialize encryption and join room
  const handleJoinRoom = async () => {
    if (!displayName.trim()) {
      toast.error("Please enter a display name");
      return;
    }

    try {
      // Initialize encryption
      await encryption.initializeEncryption();
      const publicKeyJWK = await encryption.getPublicKeyJWK();

      if (!publicKeyJWK) {
        throw new Error("Failed to generate public key");
      }

      // Join room
      const result = await joinRoomMutation.mutateAsync({
        roomId,
        displayName: displayName.trim(),
        publicKeyJWK: JSON.stringify(publicKeyJWK),
      });

      // Store display name
      localStorage.setItem(`chat_${roomId}_displayName`, displayName.trim());

      // If there are other participants, complete key exchange with the first one
      if (result.otherParticipants.length > 0) {
        const otherParticipant = result.otherParticipants[0];
        const otherPublicKeyJWK = JSON.parse(otherParticipant.publicKeyJWK);
        await encryption.completeKeyExchangeWithParticipant(otherPublicKeyJWK);
      }

      setParticipants(result.otherParticipants);
      setHasJoined(true);

      // Connect to WebSocket
      connectWebSocket(JSON.stringify(publicKeyJWK));

      toast.success(`Joined as ${displayName}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to join room";
      toast.error(message);
      console.error("Join error:", error);
    }
  };

  // Connect to WebSocket
  const connectWebSocket = (publicKeyJWK: string) => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/api/ws`;

    wsRef.current = new WebSocket(wsUrl);

    wsRef.current.onopen = () => {
      console.log("[WebSocket] Connected");
      wsRef.current?.send(
        JSON.stringify({
          type: "join",
          roomId,
          displayName,
          publicKeyJWK,
        })
      );
    };

    wsRef.current.onmessage = async (event) => {
      const message = JSON.parse(event.data);

      switch (message.type) {
        case "new_message":
          // Decrypt and add message
          try {
            if (encryption.isKeyExchangeComplete) {
              const decryptedContent = await encryption.decryptText(
                message.encryptedContent,
                message.iv
              );
              setMessages((prev) => [
                ...prev,
                {
                  id: message.messageId,
                  senderDisplayName: message.senderDisplayName,
                  encryptedContent: message.encryptedContent,
                  iv: message.iv,
                  messageType: message.messageType,
                  createdAt: new Date(message.timestamp),
                  decryptedContent,
                },
              ]);
            }
          } catch (error) {
            console.error("Failed to decrypt message:", error);
          }
          break;

        case "participant_joined":
          if (
            message.displayName !== displayName &&
            message.publicKeyJWK &&
            !encryption.isKeyExchangeComplete
          ) {
            try {
              await encryption.completeKeyExchangeWithParticipant(
                JSON.parse(message.publicKeyJWK)
              );
            } catch (error) {
              console.error("Failed to complete key exchange:", error);
            }
          }
          toast.info(`${message.displayName} joined the room`);
          break;

        case "participant_left":
          toast.info(`${message.displayName} left the room`);
          break;
      }
    };

    wsRef.current.onerror = (error) => {
      console.error("[WebSocket] Error:", error);
      toast.error("WebSocket connection error");
    };

    wsRef.current.onclose = () => {
      console.log("[WebSocket] Disconnected");
    };
  };

  // Load existing messages
  useEffect(() => {
    if (existingMessages && encryption.isKeyExchangeComplete) {
      const decryptMessages = async () => {
        const decrypted = await Promise.all(
          existingMessages.map(async (msg) => {
            try {
              const decryptedContent = await encryption.decryptText(
                msg.encryptedContent,
                msg.iv
              );
              return {
                ...msg,
                decryptedContent,
                createdAt: new Date(msg.createdAt),
              };
            } catch (error) {
              console.error("Failed to decrypt message:", error);
              return {
                ...msg,
                decryptedContent: "[Failed to decrypt]",
                createdAt: new Date(msg.createdAt),
              };
            }
          })
        );
        setMessages(decrypted);
      };

      decryptMessages();
    }
  }, [existingMessages, encryption.isKeyExchangeComplete]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Send message
  const handleSendMessage = async () => {
    if (!messageText.trim() || !encryption.isKeyExchangeComplete) {
      return;
    }

    try {
      setIsSending(true);

      // Encrypt message
      const { encrypted, iv } = await encryption.encryptText(messageText.trim());

      // Send to server
      const result = await sendMessageMutation.mutateAsync({
        roomId,
        senderDisplayName: displayName,
        encryptedContent: encrypted,
        iv,
        messageType: "text",
      });

      // Broadcast via WebSocket
      wsRef.current?.send(
        JSON.stringify({
          type: "message",
          roomId,
          displayName,
          payload: {
            messageId: result.messageId,
            senderDisplayName: displayName,
            encryptedContent: encrypted,
            iv,
            messageType: "text",
          },
        })
      );

      // Clear input
      setMessageText("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send message";
      toast.error(message);
      console.error("Send error:", error);
    } finally {
      setIsSending(false);
    }
  };

  // Handle media upload
  const handleMediaUpload = async (file: File, mediaType: "image" | "audio" | "video") => {
    if (!encryption.isKeyExchangeComplete || !encryption.encryptionContext?.sharedKey) {
      toast.error("Encryption not ready");
      return;
    }

    try {
      setIsSending(true);

      // Read file as ArrayBuffer
      const fileBuffer = await readFileAsArrayBuffer(file);

      // Encrypt file
      const { encrypted, iv } = await encryptBinaryData(
        encryption.encryptionContext.sharedKey,
        fileBuffer
      );

      // Create storage key
      const fileExtension = getFileExtension(file.type);
      const storageKey = `${roomId}/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExtension}`;

      // Send to server
      const result = await sendMessageMutation.mutateAsync({
        roomId,
        senderDisplayName: displayName,
        encryptedContent: encrypted,
        iv,
        messageType: mediaType,
      });

      // Save media metadata
      await uploadMediaMutation.mutateAsync({
        roomId,
        messageId: result.messageId,
        mediaType,
        fileFormat: getFileExtension(file.type),
        fileSize: file.size,
        storageKey,
      });

      // Broadcast via WebSocket
      wsRef.current?.send(
        JSON.stringify({
          type: "message",
          roomId,
          displayName,
          payload: {
            messageId: result.messageId,
            senderDisplayName: displayName,
            encryptedContent: encrypted,
            iv,
            messageType: mediaType,
          },
        })
      );

      setShowMediaUpload(false);
      toast.success(`${mediaType} sent!`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send media";
      toast.error(message);
      console.error("Media upload error:", error);
    } finally {
      setIsSending(false);
    }
  };

  // Copy room link
  const handleCopyLink = () => {
    const link = `${window.location.origin}/chat/${roomId}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Room link copied!");
  };

  if (roomLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="p-6">
          <p className="text-lg font-semibold">Room not found</p>
        </Card>
      </div>
    );
  }

  if (!hasJoined) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-900 to-slate-800">
        <Card className="w-full max-w-md p-8 bg-slate-800 border-slate-700">
          <h1 className="text-3xl font-bold mb-2 text-white">SecureChat</h1>
          <p className="text-slate-400 mb-6">End-to-End Encrypted Messaging</p>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Display Name
              </label>
              <Input
                type="text"
                placeholder="Enter your name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleJoinRoom()}
                className="bg-slate-700 border-slate-600 text-white placeholder-slate-500"
              />
            </div>

            <Button
              onClick={handleJoinRoom}
              disabled={!displayName.trim() || joinRoomMutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {joinRoomMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Joining...
                </>
              ) : (
                "Join Room"
              )}
            </Button>
          </div>

          <p className="text-xs text-slate-500 mt-6 text-center">
            🔒 All messages are encrypted end-to-end. Only participants can read them.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-900">
      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">SecureChat</h1>
            <p className="text-sm text-slate-400">
              {participants.length + 1} participant{participants.length !== 0 ? "s" : ""}
            </p>
          </div>
          <Button
            onClick={handleCopyLink}
            variant="outline"
            size="sm"
            className="border-slate-600 text-slate-300 hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 mr-2" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 mr-2" />
                Share Link
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-slate-500 text-center">
              No messages yet. Start the conversation!
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.senderDisplayName === displayName ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-xs px-4 py-2 rounded-lg ${
                  msg.senderDisplayName === displayName
                    ? "bg-blue-600 text-white rounded-br-none"
                    : "bg-slate-700 text-slate-100 rounded-bl-none"
                }`}
              >
                {msg.senderDisplayName !== displayName && (
                  <p className="text-xs font-semibold mb-1 text-slate-300">
                    {msg.senderDisplayName}
                  </p>
                )}
                <p className="text-sm break-words">{msg.decryptedContent}</p>
                <p className="text-xs mt-1 opacity-70">
                  {msg.createdAt.toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-slate-800 border-t border-slate-700 p-4 space-y-3">
        {!encryption.isKeyExchangeComplete ? (
          <div className="text-center text-sm text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
            Establishing secure connection...
          </div>
        ) : (
          <>
            {showMediaUpload && (
              <MediaUpload
                onMediaSelected={handleMediaUpload}
                disabled={isSending}
              />
            )}
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="Type a message..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
                disabled={isSending}
                className="bg-slate-700 border-slate-600 text-white placeholder-slate-500"
              />
              <Button
                onClick={() => setShowMediaUpload(!showMediaUpload)}
                disabled={isSending}
                variant="outline"
                size="sm"
                className="border-slate-600 text-slate-300 hover:bg-slate-700"
                title="Attach media"
              >
                📎
              </Button>
              <Button
                onClick={handleSendMessage}
                disabled={!messageText.trim() || isSending}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
