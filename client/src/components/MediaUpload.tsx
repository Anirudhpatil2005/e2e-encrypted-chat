import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Image, Music, Video, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  validateMediaFile,
  readFileAsArrayBuffer,
  getMediaType,
  createMediaPreviewUrl,
  revokeMediaPreviewUrl,
  formatFileSize,
} from "@/utils/mediaUpload";

interface MediaUploadProps {
  onMediaSelected: (file: File, mediaType: "image" | "audio" | "video") => Promise<void>;
  disabled?: boolean;
}

export function MediaUpload({ onMediaSelected, disabled }: MediaUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{
    url: string;
    type: "image" | "audio" | "video";
    file: File;
  } | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: File, mediaType: "image" | "audio" | "video") => {
    // Validate
    const validation = validateMediaFile(file, mediaType);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }

    // Create preview
    const previewUrl = createMediaPreviewUrl(file);
    setPreview({ url: previewUrl, type: mediaType, file });
  };

  const handleUploadConfirm = async () => {
    if (!preview) return;

    try {
      setUploading(true);
      await onMediaSelected(preview.file, preview.type);
      
      // Clear preview
      revokeMediaPreviewUrl(preview.url);
      setPreview(null);
      
      // Reset inputs
      if (imageInputRef.current) imageInputRef.current.value = "";
      if (audioInputRef.current) audioInputRef.current.value = "";
      if (videoInputRef.current) videoInputRef.current.value = "";
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed";
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  const handleCancel = () => {
    if (preview) {
      revokeMediaPreviewUrl(preview.url);
      setPreview(null);
    }
  };

  if (preview) {
    return (
      <div className="space-y-2">
        <div className="bg-slate-700 rounded-lg p-4">
          {preview.type === "image" && (
            <img
              src={preview.url}
              alt="Preview"
              className="max-w-full max-h-64 rounded"
            />
          )}
          {preview.type === "audio" && (
            <div className="flex items-center gap-2">
              <Music className="w-8 h-8 text-blue-400" />
              <div>
                <p className="font-semibold text-white">{preview.file.name}</p>
                <p className="text-sm text-slate-400">{formatFileSize(preview.file.size)}</p>
              </div>
            </div>
          )}
          {preview.type === "video" && (
            <div className="flex items-center gap-2">
              <Video className="w-8 h-8 text-blue-400" />
              <div>
                <p className="font-semibold text-white">{preview.file.name}</p>
                <p className="text-sm text-slate-400">{formatFileSize(preview.file.size)}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleUploadConfirm}
            disabled={uploading}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              "Send"
            )}
          </Button>
          <Button
            onClick={handleCancel}
            disabled={uploading}
            variant="outline"
            className="border-slate-600 text-slate-300 hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file, "image");
        }}
        disabled={disabled || uploading}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file, "audio");
        }}
        disabled={disabled || uploading}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file, "video");
        }}
        disabled={disabled || uploading}
      />

      <Button
        onClick={() => imageInputRef.current?.click()}
        disabled={disabled || uploading}
        variant="outline"
        size="sm"
        className="border-slate-600 text-slate-300 hover:bg-slate-700"
        title="Upload image"
      >
        <Image className="w-4 h-4" />
      </Button>
      <Button
        onClick={() => audioInputRef.current?.click()}
        disabled={disabled || uploading}
        variant="outline"
        size="sm"
        className="border-slate-600 text-slate-300 hover:bg-slate-700"
        title="Upload audio"
      >
        <Music className="w-4 h-4" />
      </Button>
      <Button
        onClick={() => videoInputRef.current?.click()}
        disabled={disabled || uploading}
        variant="outline"
        size="sm"
        className="border-slate-600 text-slate-300 hover:bg-slate-700"
        title="Upload video"
      >
        <Video className="w-4 h-4" />
      </Button>
    </div>
  );
}
