import cloudinary from "../lib/cloudinary.js";
import Conversation from "../models/conversation-model.js";
import Message from "../models/message-model.js";
import User from "../models/user-model.js";
import { getReceiverSocketId } from "../lib/socket-map.js";
import { getIo } from "../lib/io.js";

export const publicUser = "-password -blockedUsers -hiddenChats";

export const pairQuery = (firstId, secondId) => ({
  participants: { $all: [firstId, secondId], $size: 2 },
});

export const emitToUser = (userId, event, payload) => {
  const io = getIo();
  const socketId = getReceiverSocketId(String(userId));
  if (io && socketId) {
    io.to(socketId).emit(event, payload);
    return true;
  }
  return false;
};

const idSet = (ids = []) => new Set((ids || []).map((id) => String(id)));

export const isBlockedEitherWay = async (aId, bId) => {
  const [a, b] = await Promise.all([
    User.findById(aId).select("blockedUsers"),
    User.findById(bId).select("blockedUsers"),
  ]);
  if (!a || !b) return true;
  return (
    idSet(a.blockedUsers).has(String(bId)) || idSet(b.blockedUsers).has(String(aId))
  );
};

/**
 * Persist + fan-out a message (used by HTTP and Socket.IO).
 * Real-time apps: socket for live send; HTTP remains as fallback.
 */
export async function createAndDispatchMessage({
  senderId,
  receiverId,
  text = "",
  image,
  expiresAt = null,
}) {
  if (!String(text || "").trim() && !image) {
    const error = new Error("Message text or image is required.");
    error.status = 400;
    throw error;
  }
  if (String(senderId) === String(receiverId)) {
    const error = new Error("You cannot message yourself.");
    error.status = 400;
    throw error;
  }
  if (!(await User.exists({ _id: receiverId }))) {
    const error = new Error("User not found.");
    error.status = 404;
    throw error;
  }
  if (await isBlockedEitherWay(senderId, receiverId)) {
    const error = new Error("You cannot message this user.");
    error.status = 403;
    throw error;
  }

  let imageUrl = "";
  if (image) {
    const upload = await cloudinary.uploader.upload(image, {
      folder: "chat-images",
      resource_type: "image",
    });
    imageUrl = upload.secure_url;
  }

  let conversation = await Conversation.findOne(pairQuery(senderId, receiverId));
  let createdRequest = false;

  if (!conversation) {
    conversation = await Conversation.create({
      participants: [senderId, receiverId],
      initiatedBy: senderId,
      status: "pending",
    });
    createdRequest = true;
  } else if (conversation.status === "declined") {
    await Message.deleteMany({ conversationId: conversation._id });
    conversation.status = "pending";
    conversation.initiatedBy = senderId;
    conversation.acceptedAt = undefined;
    conversation.lastMessage = undefined;
    createdRequest = true;
  } else if (conversation.status === "pending") {
    const existingCount = await Message.countDocuments({
      conversationId: conversation._id,
      deleted: { $ne: true },
    });
    if (existingCount >= 1) {
      const error = new Error(
        "You can only send one message with a request. Wait until it is accepted."
      );
      error.status = 403;
      throw error;
    }
  }

  const expiry = expiresAt ? new Date(expiresAt) : null;
  if (expiry && (Number.isNaN(expiry.getTime()) || expiry <= new Date())) {
    const error = new Error("Expiration must be a future date.");
    error.status = 400;
    throw error;
  }

  const receiverOnline = Boolean(getReceiverSocketId(String(receiverId)));

  const message = await Message.create({
    conversationId: conversation._id,
    senderId,
    receiverId,
    text: String(text || "").trim(),
    image: imageUrl,
    expiresAt: expiry,
    delivered: conversation.status === "accepted" && receiverOnline,
    seen: false,
  });

  conversation.lastMessage = message._id;
  await conversation.save();

  await User.updateOne({ _id: receiverId }, { $pull: { hiddenChats: senderId } });

  const payload = message.toObject();

  if (conversation.status === "accepted") {
    emitToUser(receiverId, "newMessage", payload);
    if (receiverOnline) {
      emitToUser(senderId, "messageDelivered", {
        messageIds: [String(message._id)],
        conversationId: String(conversation._id),
      });
    }
  }

  if (createdRequest || conversation.status === "pending") {
    const receiver = await User.findById(receiverId).select("blockedUsers");
    if (!idSet(receiver?.blockedUsers).has(String(senderId))) {
      const request = await Conversation.findById(conversation._id)
        .populate("initiatedBy", publicUser)
        .populate("participants", publicUser)
        .populate("lastMessage");
      emitToUser(receiverId, "conversationRequest", request);
    }
  }

  return {
    message: payload,
    conversation,
    createdRequest,
    conversationStatus: conversation.status,
  };
}

/** Mark messages from peer as delivered (recipient device got them). */
export async function markMessagesDelivered({ receiverId, messageIds }) {
  if (!messageIds?.length) return [];
  const messages = await Message.find({
    _id: { $in: messageIds },
    receiverId,
    delivered: false,
    deleted: false,
  });
  if (!messages.length) return [];
  const ids = messages.map((m) => m._id);
  await Message.updateMany({ _id: { $in: ids } }, { $set: { delivered: true } });
  const bySender = new Map();
  for (const message of messages) {
    const key = String(message.senderId);
    if (!bySender.has(key)) bySender.set(key, []);
    bySender.get(key).push(String(message._id));
  }
  for (const [senderId, idsForSender] of bySender) {
    emitToUser(senderId, "messageDelivered", {
      messageIds: idsForSender,
      conversationId: String(messages[0].conversationId),
    });
  }
  return ids.map(String);
}

/** Mark all unread messages from peer as seen (chat opened). */
export async function markMessagesSeen({ viewerId, peerId }) {
  const conversation = await Conversation.findOne(pairQuery(viewerId, peerId));
  if (!conversation) return { messageIds: [], senderId: null };

  const unseen = await Message.find({
    conversationId: conversation._id,
    senderId: peerId,
    receiverId: viewerId,
    seen: false,
    deleted: false,
  }).select("_id senderId");

  if (!unseen.length) return { messageIds: [], senderId: null, conversationId: conversation._id };

  const messageIds = unseen.map((m) => m._id);
  await Message.updateMany(
    { _id: { $in: messageIds } },
    { $set: { seen: true, delivered: true } }
  );

  const ids = messageIds.map(String);
  emitToUser(peerId, "messagesSeen", {
    conversationId: conversation._id,
    messageIds: ids,
  });

  return {
    messageIds: ids,
    senderId: peerId,
    conversationId: conversation._id,
  };
}
