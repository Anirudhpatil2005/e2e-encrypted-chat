import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Lock, MessageSquare, Zap } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function Home() {
  const [, setLocation] = useLocation();
  const [displayName, setDisplayName] = useState("");
  const createRoomMutation = trpc.chat.createRoom.useMutation();

  const handleCreateRoom = async () => {
    if (!displayName.trim()) {
      toast.error("Please enter a display name");
      return;
    }

    try {
      const result = await createRoomMutation.mutateAsync({
        displayName: displayName.trim(),
      });

      localStorage.setItem(`chat_${result.roomId}_displayName`, displayName.trim());

      // Redirect to the new room
      setLocation(result.shareLink);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create room";
      toast.error(message);
      console.error("Create room error:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Navigation */}
      <nav className="border-b border-slate-700 bg-slate-900/50 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-6 h-6 text-blue-500" />
            <h1 className="text-2xl font-bold text-white">SecureChat</h1>
          </div>
          <p className="text-sm text-slate-400">End-to-End Encrypted Messaging</p>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="max-w-6xl mx-auto px-4 py-20">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          {/* Left Column - Features */}
          <div className="space-y-8">
            <div>
              <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
                Private Conversations, Forever
              </h2>
              <p className="text-xl text-slate-400">
                Share a link, chat securely. All messages are encrypted end-to-end using military-grade cryptography.
              </p>
            </div>

            {/* Features */}
            <div className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Lock className="w-6 h-6 text-blue-500 mt-1" />
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">End-to-End Encrypted</h3>
                  <p className="text-slate-400 text-sm">
                    All messages encrypted client-side. Server never sees plaintext.
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <MessageSquare className="w-6 h-6 text-blue-500 mt-1" />
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">Permanent Links</h3>
                  <p className="text-slate-400 text-sm">
                    Share a link that never expires. Chat history preserved forever.
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Zap className="w-6 h-6 text-blue-500 mt-1" />
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">Real-Time Messaging</h3>
                  <p className="text-slate-400 text-sm">
                    Instant message delivery with WebSocket support.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Create Room Form */}
          <div className="flex items-center justify-center">
            <Card className="w-full max-w-md p-8 bg-slate-800 border-slate-700 shadow-2xl">
              <h3 className="text-2xl font-bold text-white mb-2">Start Chatting</h3>
              <p className="text-slate-400 mb-6">Create a new secure room in seconds</p>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Your Display Name
                  </label>
                  <Input
                    type="text"
                    placeholder="Enter your name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && handleCreateRoom()}
                    className="bg-slate-700 border-slate-600 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-blue-500"
                  />
                </div>

                <Button
                  onClick={handleCreateRoom}
                  disabled={!displayName.trim() || createRoomMutation.isPending}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 h-10"
                >
                  {createRoomMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating Room...
                    </>
                  ) : (
                    "Create Room"
                  )}
                </Button>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-700">
                <p className="text-xs text-slate-500 text-center">
                  🔒 No account needed. No data collection. Pure privacy.
                </p>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-slate-700 mt-20 py-8 bg-slate-900/50">
        <div className="max-w-6xl mx-auto px-4 text-center text-slate-400 text-sm">
          <p>Built with Web Crypto API • ECDH Key Exchange • AES-GCM Encryption</p>
        </div>
      </div>
    </div>
  );
}
