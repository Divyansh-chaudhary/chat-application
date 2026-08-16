import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Loader2, Send, Timer, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useChatStore } from "../store/useChatStore";
import { useAuth } from "../store/useAuth";
import { compressImage } from "../lib/image";

const MessageInput = () => {
  const [text, setText] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [disappearing, setDisappearing] = useState(false);
  const {
    sendMessage,
    selectedUser,
    isSending,
    conversationStatus,
    messages,
  } = useChatStore();
  const { socket } = useAuth();
  const fileInputRef = useRef(null);
  const typingTimer = useRef(null);

  const requestLocked =
    conversationStatus === "pending" &&
    messages.some((message) => !message.deleted && !String(message._id).startsWith("temp-"));

  const stopTyping = () => {
    clearTimeout(typingTimer.current);
    if (selectedUser && socket?.connected && conversationStatus === "accepted") {
      socket.emit("stopTyping", { to: selectedUser._id });
    }
  };

  const handleTyping = (value) => {
    if (requestLocked) return;
    setText(value);
    if (!selectedUser || !socket?.connected || conversationStatus !== "accepted") return;

    if (!value.trim()) {
      stopTyping();
      return;
    }

    socket.emit("typing", { to: selectedUser._id });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(stopTyping, 1200);
  };

  useEffect(() => () => stopTyping(), [selectedUser, socket]);

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(selectedImage);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedImage]);

  const handleImageSelection = (event) => {
    if (requestLocked) return;
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    setSelectedImage(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const clearImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (isSending || requestLocked) return;
    if (!text.trim() && !selectedImage) return;

    try {
      let imageData = null;
      if (selectedImage) {
        imageData = await compressImage(selectedImage);
        if (imageData.length > 10_000_000) {
          toast.error("Image is still too large after compression.");
          return;
        }
      }

      await sendMessage({
        text: text.trim() || "",
        image: imageData,
        expiresAt: disappearing
          ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
          : null,
      });
      stopTyping();
      setText("");
      clearImage();
    } catch {
      toast.error("Failed to send message. Please try again.");
    }
  };

  const waitingHint =
    conversationStatus === "pending" && requestLocked
      ? "Request sent — you can send more after they accept."
      : conversationStatus === "declined"
        ? "Request was declined. Send a message to request again."
        : null;

  return (
    <form
      onSubmit={handleSendMessage}
      className="flex w-full shrink-0 flex-col border-t border-base-300 bg-base-100 p-3 md:p-4"
    >
      {waitingHint && (
        <p className="mb-2 text-center text-xs text-base-content/60">{waitingHint}</p>
      )}

      {previewUrl && !requestLocked && (
        <div className="mb-3">
          <div className="relative inline-block h-16 w-16 overflow-hidden rounded-lg shadow">
            <img src={previewUrl} alt="Selected attachment" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={clearImage}
              className="absolute -right-1 -top-1 rounded-full bg-error p-0.5 text-error-content"
              aria-label="Remove image"
            >
              <XCircle size={18} />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <label htmlFor="message-composer" className="sr-only">
          Message
        </label>
        <input
          id="message-composer"
          type="text"
          value={text}
          onChange={(event) => handleTyping(event.target.value)}
          onBlur={stopTyping}
          placeholder={
            requestLocked
              ? "Waiting for request to be accepted…"
              : conversationStatus === "pending"
                ? "Send your request message…"
                : "Type a message..."
          }
          disabled={isSending || requestLocked}
          className="input input-bordered flex-1"
        />

        <label
          className={`btn btn-square ${disappearing ? "btn-primary" : "btn-ghost"} ${
            requestLocked ? "btn-disabled" : ""
          }`}
          title="Message disappears 24 hours after sending"
        >
          <Timer size={20} />
          <span className="sr-only">Toggle disappearing message (24 hours)</span>
          <input
            type="checkbox"
            className="hidden"
            checked={disappearing}
            disabled={requestLocked}
            onChange={(event) => setDisappearing(event.target.checked)}
          />
        </label>

        <label
          className={`btn btn-square btn-ghost ${requestLocked ? "btn-disabled pointer-events-none" : "cursor-pointer"}`}
        >
          <ImageIcon size={20} />
          <span className="sr-only">Attach image</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            disabled={requestLocked}
            onChange={handleImageSelection}
          />
        </label>

        <button
          type="submit"
          disabled={isSending || requestLocked || (!text.trim() && !selectedImage)}
          className="btn btn-primary btn-square"
          aria-label="Send message"
        >
          {isSending ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
        </button>
      </div>
    </form>
  );
};

export default MessageInput;
