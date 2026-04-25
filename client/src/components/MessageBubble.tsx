import { formatDuration } from "@/utils/mediaUpload";

interface MessageBubbleProps {
  id: string;
  senderDisplayName: string;
  messageType: "text" | "image" | "audio" | "video";
  decryptedContent?: string;
  mediaUrl?: string;
  createdAt: Date;
  isOwn: boolean;
}

export function MessageBubble({
  id,
  senderDisplayName,
  messageType,
  decryptedContent,
  mediaUrl,
  createdAt,
  isOwn,
}: MessageBubbleProps) {
  const bubbleClasses = `rounded-lg ${
    isOwn
      ? "bg-blue-600 text-white rounded-br-none"
      : "bg-slate-700 text-slate-100 rounded-bl-none"
  }`;

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-md ${bubbleClasses}`}>
        {!isOwn && (
          <p className="text-xs font-semibold mb-1 px-4 pt-2 text-slate-300">
            {senderDisplayName}
          </p>
        )}

        {messageType === "text" && (
          <div className="px-4 py-2">
            <p className="text-sm break-words">{decryptedContent}</p>
          </div>
        )}

        {messageType === "image" && mediaUrl && (
          <div className="p-2">
            <img
              src={mediaUrl}
              alt="Shared image"
              className="max-w-xs h-auto rounded"
              loading="lazy"
            />
          </div>
        )}

        {messageType === "audio" && mediaUrl && (
          <div className="p-3">
            <audio
              controls
              className="w-full max-w-xs"
              controlsList="nodownload"
              preload="metadata"
            >
              <source src={mediaUrl} type="audio/mpeg" />
              Your browser does not support audio playback.
            </audio>
          </div>
        )}

        {messageType === "video" && mediaUrl && (
          <div className="p-2">
            <video
              controls
              className="max-w-xs h-auto rounded"
              controlsList="nodownload"
              preload="metadata"
            >
              <source src={mediaUrl} type="video/mp4" />
              Your browser does not support video playback.
            </video>
          </div>
        )}

        <p className="text-xs mt-1 opacity-70 px-4 pb-2">
          {createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </div>
  );
}
