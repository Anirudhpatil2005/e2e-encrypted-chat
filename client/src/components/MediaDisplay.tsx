import { useState } from "react";
import { Play, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/utils/mediaUpload";

interface MediaDisplayProps {
  mediaType: "image" | "audio" | "video";
  url: string;
  fileName?: string;
  fileSize?: number;
  onDownload?: () => void;
}

export function MediaDisplay({
  mediaType,
  url,
  fileName,
  fileSize,
  onDownload,
}: MediaDisplayProps) {
  const [loading, setLoading] = useState(true);
  const [duration, setDuration] = useState<number | null>(null);

  if (mediaType === "image") {
    return (
      <div className="relative inline-block max-w-xs rounded-lg overflow-hidden">
        <img
          src={url}
          alt="Shared image"
          className="max-w-full h-auto rounded-lg"
          onLoad={() => setLoading(false)}
        />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Loader2 className="w-6 h-6 animate-spin text-white" />
          </div>
        )}
      </div>
    );
  }

  if (mediaType === "audio") {
    return (
      <div className="bg-slate-700 rounded-lg p-3 max-w-xs">
        <audio
          controls
          className="w-full"
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration);
            setLoading(false);
          }}
        >
          <source src={url} type="audio/mpeg" />
          Your browser does not support the audio element.
        </audio>
        {fileName && (
          <p className="text-xs text-slate-400 mt-2 truncate">{fileName}</p>
        )}
      </div>
    );
  }

  if (mediaType === "video") {
    return (
      <div className="relative inline-block max-w-xs rounded-lg overflow-hidden bg-black">
        <video
          controls
          className="max-w-full h-auto rounded-lg"
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration);
            setLoading(false);
          }}
        >
          <source src={url} type="video/mp4" />
          Your browser does not support the video element.
        </video>
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Loader2 className="w-6 h-6 animate-spin text-white" />
          </div>
        )}
      </div>
    );
  }

  return null;
}

/**
 * Compact media preview for message list
 */
export function CompactMediaPreview({
  mediaType,
  url,
  fileName,
}: MediaDisplayProps) {
  if (mediaType === "image") {
    return (
      <img
        src={url}
        alt="Shared image"
        className="max-w-xs h-auto rounded-lg"
      />
    );
  }

  if (mediaType === "audio") {
    return (
      <div className="flex items-center gap-2 bg-slate-700 rounded px-3 py-2">
        <Play className="w-4 h-4 text-blue-400" />
        <span className="text-sm text-slate-300 truncate">{fileName || "Audio"}</span>
      </div>
    );
  }

  if (mediaType === "video") {
    return (
      <div className="flex items-center gap-2 bg-slate-700 rounded px-3 py-2">
        <Play className="w-4 h-4 text-blue-400" />
        <span className="text-sm text-slate-300 truncate">{fileName || "Video"}</span>
      </div>
    );
  }

  return null;
}
