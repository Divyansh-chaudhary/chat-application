import Conversation from "../models/conversation-model.js";
import Message from "../models/message-model.js";
import User from "../models/user-model.js";
import {
  createAndDispatchMessage,
  emitToUser,
  isBlockedEitherWay,
  markMessagesSeen,
  pairQuery,
  publicUser,
} from "../services/message-service.js";

const otherParticipant = (conversation, myId) =>
  conversation.participants.find(
    (participant) => participant._id.toString() !== myId.toString()
  );

const idSet = (ids = []) => new Set((ids || []).map((id) => String(id)));

export const searchUsers = async (req, res) => {
  try {
    const query = (req.query.q || "").trim();
    if (!query) return res.status(200).json([]);

    const me = await User.findById(req.user._id).select("blockedUsers");
    const blocked = idSet(me?.blockedUsers);

    const exact = new RegExp(
      `^${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i"
    );
    const users = await User.find({
      _id: { $ne: req.user._id, $nin: [...blocked] },
      blockedUsers: { $ne: req.user._id },
      $or: [{ fullName: exact }, { username: exact }, { email: exact }],
    })
      .select(publicUser)
      .limit(20);
    res.status(200).json(users);
  } catch (error) {
    console.error("search users:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getUsersForSidebar = async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } }).select(publicUser);
    res.status(200).json(users);
  } catch (error) {
    console.error("get users:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getMessages = async (req, res) => {
  try {
    if (await isBlockedEitherWay(req.user._id, req.params.id)) {
      return res.status(403).json({ message: "You cannot view this conversation." });
    }
    const conversation = await Conversation.findOne(
      pairQuery(req.user._id, req.params.id)
    );
    if (!conversation) {
      return res.status(200).json({ messages: [], conversation: null });
    }

    // Opening a chat = read receipts (blue ticks for the sender)
    await markMessagesSeen({ viewerId: req.user._id, peerId: req.params.id });

    const messages = await Message.find({ conversationId: conversation._id }).sort({
      createdAt: 1,
    });
    res.status(200).json({
      messages,
      conversation: {
        _id: conversation._id,
        status: conversation.status,
        initiatedBy: conversation.initiatedBy,
      },
    });
  } catch (error) {
    console.error("get messages:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const searchConversationMessages = async (req, res) => {
  try {
    const query = (req.query.q || "").trim();
    const conversation = await Conversation.findOne(
      pairQuery(req.user._id, req.params.conversationId)
    );
    if (!conversation || !query) return res.status(200).json([]);
    const messages = await Message.find(
      {
        conversationId: conversation._id,
        deleted: false,
        $text: { $search: query },
      },
      { score: { $meta: "textScore" } }
    )
      .sort({ score: { $meta: "textScore" }, createdAt: 1 })
      .limit(50);
    res.status(200).json(messages);
  } catch (error) {
    console.error("search messages:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

/** HTTP fallback — preferred path is Socket.IO `sendMessage`. */
export const sendMessage = async (req, res) => {
  try {
    const { text = "", image, expiresAt = null } = req.body;
    const result = await createAndDispatchMessage({
      senderId: req.user._id,
      receiverId: req.params.id,
      text,
      image,
      expiresAt,
    });
    res.status(201).json({
      ...result.message,
      conversationStatus: result.conversationStatus,
      conversationId: result.conversation._id,
    });
  } catch (error) {
    console.error("send message:", error.message);
    res.status(error.status || 500).json({ message: error.message || "Internal server error" });
  }
};

const ownedMessage = async (req, res) => {
  const message = await Message.findOne({
    _id: req.params.messageId,
    senderId: req.user._id,
  });
  if (!message) {
    res.status(404).json({ message: "Message not found or not owned by you." });
    return null;
  }
  return message;
};

export const editMessage = async (req, res) => {
  try {
    const message = await ownedMessage(req, res);
    if (!message) return;
    if (message.deleted)
      return res.status(400).json({ message: "Deleted messages cannot be edited." });
    const text = (req.body.text || "").trim();
    if (!text) return res.status(400).json({ message: "Message text is required." });
    message.text = text;
    message.edited = true;
    await message.save();
    emitToUser(message.receiverId, "messageEdited", message);
    res.status(200).json(message);
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const message = await ownedMessage(req, res);
    if (!message) return;
    if (message.deleted)
      return res.status(400).json({ message: "Message is already deleted." });
    message.deleted = true;
    message.text = "";
    message.image = "";
    await message.save();
    emitToUser(message.receiverId, "messageDeleted", {
      _id: message._id,
      conversationId: message.conversationId,
    });
    res.status(200).json(message);
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getChats = async (req, res) => {
  try {
    const me = await User.findById(req.user._id).select("blockedUsers hiddenChats");
    const blocked = idSet(me?.blockedUsers);
    const hidden = idSet(me?.hiddenChats);

    const conversations = await Conversation.find({
      participants: req.user._id,
      status: "accepted",
    })
      .populate("participants", publicUser)
      .populate("lastMessage")
      .sort({ updatedAt: -1 });

    res.status(200).json(
      conversations
        .map((conversation) => {
          const user = otherParticipant(conversation, req.user._id);
          if (!user) return null;
          const peerId = String(user._id);
          if (blocked.has(peerId) || hidden.has(peerId)) return null;
          return {
            _id: conversation._id,
            user,
            lastMessage: conversation.lastMessage,
            updatedAt: conversation.updatedAt,
          };
        })
        .filter(Boolean)
    );
  } catch (error) {
    console.error("get chats:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getRequests = async (req, res) => {
  try {
    const me = await User.findById(req.user._id).select("blockedUsers");
    const blocked = idSet(me?.blockedUsers);

    const requests = await Conversation.find({
      participants: req.user._id,
      initiatedBy: { $ne: req.user._id },
      status: "pending",
    })
      .populate("participants", publicUser)
      .populate("initiatedBy", publicUser)
      .populate("lastMessage")
      .sort({ updatedAt: -1 });

    res.status(200).json(
      requests
        .map((conversation) => {
          const user = otherParticipant(conversation, req.user._id);
          if (!user || blocked.has(String(user._id))) return null;
          return { ...conversation.toObject(), user };
        })
        .filter(Boolean)
    );
  } catch (error) {
    console.error("get requests:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const removeChat = async (req, res) => {
  try {
    const peerId = req.params.userId;
    if (String(peerId) === String(req.user._id)) {
      return res.status(400).json({ message: "Invalid user." });
    }
    if (!(await User.exists({ _id: peerId }))) {
      return res.status(404).json({ message: "User not found." });
    }
    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { hiddenChats: peerId },
    });
    res.status(200).json({ message: "Chat removed from your list.", userId: peerId });
  } catch (error) {
    console.error("remove chat:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const blockUser = async (req, res) => {
  try {
    const peerId = req.params.userId;
    if (String(peerId) === String(req.user._id)) {
      return res.status(400).json({ message: "Invalid user." });
    }
    if (!(await User.exists({ _id: peerId }))) {
      return res.status(404).json({ message: "User not found." });
    }
    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { blockedUsers: peerId, hiddenChats: peerId },
    });
    res.status(200).json({ message: "User blocked.", userId: peerId });
  } catch (error) {
    console.error("block user:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const unblockUser = async (req, res) => {
  try {
    const peerId = req.params.userId;
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { blockedUsers: peerId },
    });
    res.status(200).json({ message: "User unblocked.", userId: peerId });
  } catch (error) {
    console.error("unblock user:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

const respondToRequest = async (req, res, status) => {
  const conversation = await Conversation.findOne({
    _id: req.params.id,
    participants: req.user._id,
    initiatedBy: { $ne: req.user._id },
    status: "pending",
  });
  if (!conversation) return res.status(404).json({ message: "Pending request not found." });

  conversation.status = status;
  if (status === "accepted") {
    conversation.acceptedAt = new Date();
  } else if (status === "declined") {
    await Message.deleteMany({ conversationId: conversation._id });
    conversation.lastMessage = undefined;
  }
  await conversation.save();

  const populated = await Conversation.findById(conversation._id)
    .populate("participants", publicUser)
    .populate("initiatedBy", publicUser)
    .populate("lastMessage");
  const initiator = otherParticipant(populated, req.user._id);
  emitToUser(initiator._id, "conversationUpdated", populated);
  emitToUser(req.user._id, "conversationUpdated", populated);
  res.status(200).json(populated);
};

export const acceptRequest = (req, res) =>
  respondToRequest(req, res, "accepted").catch((error) => {
    console.error("accept request:", error.message);
    res.status(500).json({ message: "Internal server error" });
  });

export const rejectRequest = (req, res) =>
  respondToRequest(req, res, "declined").catch((error) => {
    console.error("reject request:", error.message);
    res.status(500).json({ message: "Internal server error" });
  });
