import { useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Clock3, Search } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuth } from "../store/useAuth";
import ChatHeader from "./ChatHeader";
import MessageInput from "./MessageInput";
import MessageSkeleton from "./skeleton/MessageSkeleton";
import MessageActionsMenu from "./chat/MessageActionsMenu";
import Avatar from "./ui/Avatar";
import ConfirmDialog from "./ui/ConfirmDialog";
import { formatMessageTime } from "../lib/format";

const sameId = (a, b) => String(a) === String(b);

const ChatContainer = () => {
  const {
    messages,
    getMessages,
    isMessageLoading,
    selectedUser,
    editMessage,
    deleteMessage,
    messageSearch,
    messageMatchIds,
    searchMessages,
    pruneExpired,
    clearTyping,
  } = useChatStore();
  const { authUser, onlineUsers } = useAuth();
  const bottomRef = useRef(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editText, setEditText] = useState("");
  const [deleteId, setDeleteId] = useState(null);

  useEffect(() => {
    if (selectedUser?._id) getMessages(selectedUser._id);
  }, [selectedUser?._id, getMessages]);

  useEffect(() => {
    const timer = setInterval(pruneExpired, 30000);
    return () => clearInterval(timer);
  }, [pruneExpired]);

  useEffect(() => {
    if (selectedUser && !onlineUsers.some((id) => String(id) === String(selectedUser._id))) {
      clearTyping();
    }
  }, [onlineUsers, selectedUser, clearTyping]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (isMessageLoading) {
    return (
      <div className="flex h-full flex-1 flex-col overflow-hidden">
        <ChatHeader />
        <MessageSkeleton />
        <MessageInput />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-base-100">
      <ChatHeader />

      <div className="px-3 py-2">
        <label htmlFor="message-search" className="sr-only">
          Search messages
        </label>
        <div className="input input-bordered flex w-full items-center gap-2">
          <Search size={17} aria-hidden />
          <input
            id="message-search"
            value={messageSearch}
            onChange={(event) => searchMessages(event.target.value)}
            placeholder="Search messages in this conversation"
            className="grow bg-transparent outline-none"
          />
          {messageSearch && (
            <span className="text-xs text-base-content/60">
              {messageMatchIds.length} match{messageMatchIds.length === 1 ? "" : "es"}
            </span>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
        {messages?.length > 0 ? (
          messages.map((message) => {
            const mine = sameId(message.senderId, authUser._id);
            return (
              <div
                key={message._id}
                className={`flex ${mine ? "justify-end" : "justify-start"} ${
                  message.pending ? "opacity-70" : ""
                }`}
              >
                <div
                  className={`flex max-w-[85%] items-end gap-1 md:max-w-[70%] ${
                    mine ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  <Avatar
                    src={mine ? authUser.profilePic : selectedUser?.profilePic}
                    alt={mine ? authUser.fullName : selectedUser?.fullName}
                    size="sm"
                  />

                  {mine && !message.deleted && !message.pending && (
                    <MessageActionsMenu
                      mine
                      canEdit={Boolean(message.displayText)}
                      onEdit={() => {
                        setEditTarget(message);
                        setEditText(message.displayText);
                      }}
                      onDelete={() => setDeleteId(message._id)}
                    />
                  )}

                  <div
                    className={`rounded-2xl p-3 shadow-sm md:p-4 ${
                      messageMatchIds.some((id) => sameId(id, message._id))
                        ? "ring-2 ring-warning"
                        : ""
                    } ${
                      mine
                        ? "rounded-br-none bg-primary text-primary-content"
                        : "rounded-bl-none bg-base-200 text-base-content"
                    }`}
                  >
                    {message.deleted ? (
                      <p className="italic opacity-70">This message was deleted</p>
                    ) : (
                      <>
                        {message.displayText && (
                          <p className="whitespace-pre-wrap break-words">{message.displayText}</p>
                        )}
                        {message.edited && (
                          <span className="text-xs opacity-60">(edited)</span>
                        )}
                      </>
                    )}
                    {message.image && !message.deleted && (
                      <img
                        src={message.image}
                        alt="Attachment"
                        className="mt-2 max-h-64 max-w-full rounded-lg object-cover"
                      />
                    )}
                    <div className="mt-1 flex items-center justify-end gap-1 text-xs opacity-60">
                      <span>{formatMessageTime(message.createdAt)}</span>
                      {message.expiresAt && !message.deleted && (
                        <Clock3 size={13} title="Disappears in 24 hours" />
                      )}
                      {mine && !message.deleted && (
                        message.pending ? (
                          <Clock3 size={13} title="Sending…" className="opacity-70" />
                        ) : message.seen ? (
                          <CheckCheck size={15} className="text-sky-400" title="Seen" />
                        ) : message.delivered ? (
                          <CheckCheck size={15} title="Delivered" />
                        ) : (
                          <Check size={15} title="Sent" />
                        )
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <p className="mt-12 text-center font-medium text-base-content/50">
            No messages yet. Say hello to send a conversation request!
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      <MessageInput />

      <ConfirmDialog
        open={Boolean(editTarget)}
        title="Edit message"
        confirmLabel="Save"
        onCancel={() => setEditTarget(null)}
        onConfirm={() => {
          if (editText.trim() && editTarget) {
            editMessage(editTarget._id, editText.trim());
          }
          setEditTarget(null);
        }}
      >
        <textarea
          className="textarea textarea-bordered mt-2 w-full"
          value={editText}
          onChange={(event) => setEditText(event.target.value)}
          rows={3}
          autoFocus
        />
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete message?"
        description="This removes the message for everyone in the conversation."
        confirmLabel="Delete"
        confirmClass="btn-error"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          deleteMessage(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
};

export default ChatContainer;
