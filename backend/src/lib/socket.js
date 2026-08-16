import { Server } from "socket.io";
import http from "http";
import express from "express";
import Conversation from "../models/conversation-model.js";
import { setIo } from "./io.js";
import {
  getOnlineUserIds,
  getReceiverSocketId,
  getUserSocket,
  removeUserSocket,
  setUserSocket,
} from "./socket-map.js";
import {
  createAndDispatchMessage,
  emitToUser,
  markMessagesDelivered,
  markMessagesSeen,
} from "../services/message-service.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

setIo(io);

io.on("connection", (socket) => {
  const userId = socket.handshake.query.userId
    ? String(socket.handshake.query.userId)
    : null;

  console.log("user connected", socket.id, userId);

  if (userId) {
    setUserSocket(userId, socket.id);
    io.emit("getOnlineUsers", getOnlineUserIds());
  }

  /** Live send — preferred over REST POST /messages/send */
  socket.on("sendMessage", async (payload = {}, ack) => {
    const respond = typeof ack === "function" ? ack : () => {};
    try {
      if (!userId) return respond({ ok: false, message: "Unauthorized" });
      const { to, text, image, expiresAt, clientTempId } = payload;
      if (!to) return respond({ ok: false, message: "Missing recipient" });

      const result = await createAndDispatchMessage({
        senderId: userId,
        receiverId: to,
        text,
        image,
        expiresAt,
      });

      respond({
        ok: true,
        clientTempId,
        message: result.message,
        conversationStatus: result.conversationStatus,
        conversationId: result.conversation._id,
      });
    } catch (error) {
      console.error("socket sendMessage:", error.message);
      respond({ ok: false, message: error.message || "Failed to send" });
    }
  });

  socket.on("markDelivered", async (payload = {}) => {
    try {
      if (!userId) return;
      await markMessagesDelivered({
        receiverId: userId,
        messageIds: payload.messageIds || [],
      });
    } catch (error) {
      console.error("markDelivered:", error.message);
    }
  });

  socket.on("markSeen", async (payload = {}) => {
    try {
      if (!userId || !payload.peerId) return;
      await markMessagesSeen({ viewerId: userId, peerId: payload.peerId });
    } catch (error) {
      console.error("markSeen:", error.message);
    }
  });

  const relayTyping = async (event, payload = {}) => {
    if (!userId || !payload.to) return;
    const conversation = await Conversation.findOne({
      participants: { $all: [userId, payload.to], $size: 2 },
      status: "accepted",
    }).select("_id");
    if (!conversation) return;

    socket.data.typingTarget = {
      to: String(payload.to),
      conversationId: String(conversation._id),
    };

    emitToUser(payload.to, event, {
      from: userId,
      conversationId: String(conversation._id),
    });
  };

  socket.on("typing", (payload) => relayTyping("typing", payload));
  socket.on("stopTyping", (payload) => {
    relayTyping("stopTyping", payload);
    socket.data.typingTarget = null;
  });

  socket.on("disconnect", () => {
    console.log("user disconnected", socket.id);
    if (!userId) return;

    if (getUserSocket(userId) === socket.id) {
      removeUserSocket(userId);
    }

    const target = socket.data.typingTarget;
    if (target) {
      emitToUser(target.to, "stopTyping", {
        from: userId,
        conversationId: target.conversationId,
      });
    }
    io.emit("getOnlineUsers", getOnlineUserIds());
  });
});

export { getReceiverSocketId, io, app, server };
