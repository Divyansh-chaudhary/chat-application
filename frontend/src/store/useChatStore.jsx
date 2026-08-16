import toast from "react-hot-toast";
import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import { decryptText, encryptText } from "../lib/encryption";
import { useAuth } from "./useAuth";

const sortChats = (items) =>
  [...items].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

const sameId = (a, b) => {
  if (a == null || b == null) return false;
  return String(a) === String(b);
};

const hydrate = async (message, peer) => {
  const me = useAuth.getState().authUser;
  return {
    ...message,
    displayText: message.deleted ? "" : await decryptText(message.text, me, peer),
  };
};

const otherParticipant = (conversation, myId) =>
  conversation?.participants?.find((participant) => !sameId(participant._id, myId));

const applyReceipt = (messages, messageIds, patch) => {
  const idSet = new Set((messageIds || []).map(String));
  return messages.map((message) =>
    idSet.has(String(message._id)) ? { ...message, ...patch } : message
  );
};

export const useChatStore = create((set, get) => ({
  messages: [],
  selectedUser: null,
  conversationStatus: null,
  conversationInitiatedBy: null,
  isUserLoading: false,
  isMessageLoading: false,
  isSending: false,
  chatList: [],
  requests: [],
  searchResults: [],
  searchQuery: "",
  hasSearched: false,
  activeTab: "chats",
  typing: false,
  messageSearch: "",
  messageMatchIds: [],
  unreadByUser: {},

  isRequestLocked: () => {
    const { conversationStatus, messages } = get();
    if (conversationStatus !== "pending") return false;
    return messages.some((message) => !message.deleted && !message.pending);
  },

  getChats: async () => {
    const initial = get().chatList.length === 0;
    if (initial) set({ isUserLoading: true });
    try {
      const { data } = await axiosInstance.get("/messages/conversations");
      set({ chatList: sortChats(data) });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch chats.");
    } finally {
      if (initial) set({ isUserLoading: false });
    }
  },

  getRequests: async () => {
    try {
      const { data } = await axiosInstance.get("/messages/requests");
      set({ requests: data });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch requests.");
    }
  },

  searchUsers: async (query) => {
    const trimmed = query.trim();
    set({ searchQuery: query, hasSearched: Boolean(trimmed) });
    if (!trimmed) return set({ searchResults: [] });
    try {
      const { data } = await axiosInstance.get("/messages/search", { params: { q: trimmed } });
      set({ searchResults: data });
    } catch (error) {
      toast.error(error.response?.data?.message || "Search failed.");
    }
  },

  clearSearch: () => set({ searchQuery: "", searchResults: [], hasSearched: false }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  getMessages: async (userId) => {
    set({ isMessageLoading: true, typing: false });
    try {
      const { data } = await axiosInstance.get(`/messages/${userId}`);
      const list = Array.isArray(data) ? data : data.messages || [];
      const conversation = Array.isArray(data) ? null : data.conversation;
      const peer = get().selectedUser;
      set({
        messages: await Promise.all(list.map((message) => hydrate(message, peer))),
        conversationStatus: conversation?.status || null,
        conversationInitiatedBy: conversation?.initiatedBy || null,
      });
      set((state) => {
        const unreadByUser = { ...state.unreadByUser };
        delete unreadByUser[userId];
        return { unreadByUser };
      });

      // Also notify via socket for live blue ticks (HTTP path already marks seen)
      const socket = useAuth.getState().socket;
      if (socket?.connected && conversation?.status === "accepted") {
        socket.emit("markSeen", { peerId: userId });
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch messages.");
    } finally {
      set({ isMessageLoading: false });
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser, messages } = get();
    const me = useAuth.getState().authUser;
    const socket = useAuth.getState().socket;
    if (!selectedUser || get().isSending) return;
    if (get().isRequestLocked()) {
      toast.error("Wait until your request is accepted before sending more messages.");
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      _id: tempId,
      senderId: me._id,
      text: messageData.text,
      displayText: messageData.text || "",
      image: messageData.image || "",
      createdAt: new Date().toISOString(),
      expiresAt: messageData.expiresAt,
      seen: false,
      delivered: false,
      pending: true,
    };

    set({ messages: [...messages, optimistic], isSending: true });

    try {
      const text = await encryptText(messageData.text || "", me, selectedUser);
      const payload = {
        to: selectedUser._id,
        text,
        image: messageData.image || null,
        expiresAt: messageData.expiresAt || null,
        clientTempId: tempId,
      };

      let data;
      if (socket?.connected) {
        data = await new Promise((resolve, reject) => {
          socket.timeout(20000).emit("sendMessage", payload, (err, response) => {
            if (err) {
              reject(new Error("Send timed out. Check your connection."));
              return;
            }
            if (!response?.ok) {
              reject(new Error(response?.message || "Failed to send message."));
              return;
            }
            resolve({
              ...response.message,
              conversationStatus: response.conversationStatus,
              conversationId: response.conversationId,
            });
          });
        });
      } else {
        const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, {
          ...messageData,
          text,
        });
        data = res.data;
      }

      const hydrated = await hydrate(data, selectedUser);
      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === tempId
            ? { ...hydrated, pending: false, delivered: Boolean(data.delivered), seen: Boolean(data.seen) }
            : message
        ),
        conversationStatus: data.conversationStatus || state.conversationStatus,
      }));
      if (data.conversationStatus === "accepted") get().getChats();
      if (data.conversationStatus === "pending") get().clearSearch();
    } catch (error) {
      set((state) => ({
        messages: state.messages.filter((message) => message._id !== tempId),
      }));
      toast.error(error.message || error.response?.data?.message || "Failed to send message.");
    } finally {
      set({ isSending: false });
    }
  },

  editMessage: async (messageId, text) => {
    const { selectedUser } = get();
    try {
      const encrypted = await encryptText(text, useAuth.getState().authUser, selectedUser);
      const { data } = await axiosInstance.patch(`/messages/${messageId}`, { text: encrypted });
      const updated = await hydrate(data, selectedUser);
      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === messageId ? updated : message
        ),
      }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not edit message.");
    }
  },

  deleteMessage: async (messageId) => {
    try {
      const { data } = await axiosInstance.delete(`/messages/${messageId}`);
      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === messageId ? { ...data, displayText: "" } : message
        ),
      }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete message.");
    }
  },

  searchMessages: async (query) => {
    set({ messageSearch: query });
    const localIds = get()
      .messages.filter((message) =>
        message.displayText?.toLowerCase().includes(query.toLowerCase())
      )
      .map((message) => message._id);
    if (!query.trim() || !get().selectedUser) return set({ messageMatchIds: [] });
    try {
      const { data } = await axiosInstance.get(
        `/messages/conversation/${get().selectedUser._id}/search`,
        { params: { q: query } }
      );
      set({
        messageMatchIds: [...new Set([...localIds, ...data.map((message) => message._id)])],
      });
    } catch {
      set({ messageMatchIds: localIds });
    }
  },

  pruneExpired: () =>
    set((state) => ({
      messages: state.messages.filter(
        (message) => !message.expiresAt || new Date(message.expiresAt) > new Date()
      ),
    })),

  respondToRequest: async (id, action) => {
    try {
      const { data } = await axiosInstance.put(`/messages/requests/${id}/${action}`);
      set((state) => ({
        requests: state.requests.filter((request) => request._id !== id),
      }));
      if (action === "accept") {
        set({ activeTab: "chats" });
        get().getChats();
        const peer = otherParticipant(data, useAuth.getState().authUser?._id);
        if (peer && sameId(get().selectedUser?._id, peer._id)) {
          set({ conversationStatus: "accepted" });
          get().getMessages(peer._id);
        }
      }
      return data;
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update request.");
    }
  },

  removeChat: async (userId) => {
    try {
      await axiosInstance.post(`/messages/users/${userId}/remove`);
      set((state) => ({
        chatList: state.chatList.filter((chat) => !sameId(chat.user?._id, userId)),
        selectedUser: sameId(state.selectedUser?._id, userId) ? null : state.selectedUser,
        messages: sameId(state.selectedUser?._id, userId) ? [] : state.messages,
      }));
      toast.success("Chat removed from your list");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not remove chat.");
    }
  },

  blockUser: async (userId) => {
    try {
      await axiosInstance.post(`/messages/users/${userId}/block`);
      set((state) => ({
        chatList: state.chatList.filter((chat) => !sameId(chat.user?._id, userId)),
        requests: state.requests.filter((request) => !sameId(request.user?._id, userId)),
        selectedUser: sameId(state.selectedUser?._id, userId) ? null : state.selectedUser,
        messages: sameId(state.selectedUser?._id, userId) ? [] : state.messages,
        searchResults: state.searchResults.filter((user) => !sameId(user._id, userId)),
      }));
      toast.success("User blocked");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not block user.");
    }
  },

  subscribeToMessages: () => {
    const socket = useAuth.getState().socket;
    if (!socket) return;

    socket.off("newMessage").on("newMessage", async (message) => {
      const selectedId = get().selectedUser?._id;
      const senderId = message.senderId?._id || message.senderId;
      const openWithSender = sameId(senderId, selectedId);

      // Always ack delivery for double gray ticks
      socket.emit("markDelivered", { messageIds: [String(message._id)] });

      if (openWithSender) {
        set({
          messages: [...get().messages, await hydrate(message, get().selectedUser)],
          typing: false,
        });
        // Chat is open → blue ticks
        socket.emit("markSeen", { peerId: senderId });
      } else {
        set((state) => ({
          unreadByUser: {
            ...state.unreadByUser,
            [String(senderId)]: (state.unreadByUser[String(senderId)] || 0) + 1,
          },
        }));
      }
      get().getChats();
    });

    socket.off("messageDelivered").on("messageDelivered", ({ messageIds }) => {
      set((state) => ({
        messages: applyReceipt(state.messages, messageIds, { delivered: true }),
      }));
    });

    socket.off("messagesSeen").on("messagesSeen", ({ messageIds }) => {
      set((state) => ({
        messages: applyReceipt(state.messages, messageIds, {
          delivered: true,
          seen: true,
        }),
      }));
    });

    socket.off("messageEdited").on("messageEdited", async (message) => {
      const senderId = message.senderId?._id || message.senderId;
      if (!sameId(senderId, get().selectedUser?._id)) return;
      const updated = await hydrate(message, get().selectedUser);
      set((state) => ({
        messages: state.messages.map((item) =>
          sameId(item._id, message._id) ? updated : item
        ),
      }));
    });

    socket.off("messageDeleted").on("messageDeleted", ({ _id }) =>
      set((state) => ({
        messages: state.messages.map((message) =>
          sameId(message._id, _id)
            ? { ...message, deleted: true, text: "", image: "", displayText: "" }
            : message
        ),
      }))
    );

    socket.off("typing").on("typing", ({ from }) => {
      if (sameId(from, get().selectedUser?._id)) set({ typing: true });
    });

    socket.off("stopTyping").on("stopTyping", ({ from }) => {
      if (sameId(from, get().selectedUser?._id)) set({ typing: false });
    });

    socket.off("conversationRequest").on("conversationRequest", (request) => {
      const myId = useAuth.getState().authUser?._id;
      const user = otherParticipant(request, myId);
      if (!user) {
        get().getRequests();
        return;
      }
      set((state) => ({
        activeTab: state.activeTab === "chats" ? "requests" : state.activeTab,
        requests: [
          { ...request, user },
          ...state.requests.filter((item) => !sameId(item._id, request._id)),
        ],
      }));
      toast("New conversation request");
      get().getRequests();
    });

    socket.off("conversationUpdated").on("conversationUpdated", (conversation) => {
      set((state) => ({
        requests: state.requests.filter((request) => !sameId(request._id, conversation._id)),
      }));
      if (conversation.status === "accepted") {
        get().getChats();
        const myId = useAuth.getState().authUser?._id;
        const peer = otherParticipant(conversation, myId);
        if (peer && sameId(get().selectedUser?._id, peer._id)) {
          set({ conversationStatus: "accepted" });
          get().getMessages(peer._id);
        }
        const initiatedBy = conversation.initiatedBy?._id || conversation.initiatedBy;
        if (sameId(initiatedBy, myId)) {
          toast.success("Your conversation request was accepted");
        }
      } else if (conversation.status === "declined") {
        const myId = useAuth.getState().authUser?._id;
        const peer = otherParticipant(conversation, myId);
        if (peer && sameId(get().selectedUser?._id, peer._id)) {
          set({ conversationStatus: "declined", messages: [] });
        }
        const initiatedBy = conversation.initiatedBy?._id || conversation.initiatedBy;
        if (sameId(initiatedBy, myId)) {
          toast.error("Your conversation request was declined");
        }
      }
    });
  },

  unsubscribeFromMessages: () => {
    const socket = useAuth.getState().socket;
    [
      "newMessage",
      "messageDelivered",
      "messagesSeen",
      "messageEdited",
      "messageDeleted",
      "typing",
      "stopTyping",
      "conversationRequest",
      "conversationUpdated",
    ].forEach((event) => socket?.off(event));
  },

  setSelectedUser: (selectedUser) => {
    if (selectedUser && sameId(get().selectedUser?._id, selectedUser._id)) {
      set((state) => {
        const unreadByUser = { ...state.unreadByUser };
        delete unreadByUser[selectedUser._id];
        return { unreadByUser };
      });
      return;
    }

    set({
      selectedUser,
      messages: [],
      conversationStatus: null,
      conversationInitiatedBy: null,
      typing: false,
      messageSearch: "",
      messageMatchIds: [],
    });
    if (selectedUser?._id) {
      set((state) => {
        const unreadByUser = { ...state.unreadByUser };
        delete unreadByUser[selectedUser._id];
        return { unreadByUser };
      });
    }
  },

  clearTyping: () => set({ typing: false }),

  setActiveTab: (activeTab) => set({ activeTab, searchResults: [], hasSearched: false }),

  setChatList: (chatList) => set({ chatList: sortChats(chatList) }),
}));
