import { E2E_PREFIX } from "../constants";

export const formatMessageTime = (dateString) => {
  if (!dateString) return "";
  return new Date(dateString).toLocaleString("en-US", {
    hour: "numeric",
    minute: "numeric",
    hour12: true,
  });
};

/** Safe sidebar/chat-list preview — never show ciphertext. */
export const getMessagePreview = (text, fallback = "Sent an image") => {
  if (!text) return fallback;
  if (text.startsWith(E2E_PREFIX)) return "Encrypted message";
  return text;
};
