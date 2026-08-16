import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Ban, MoreVertical, Trash2 } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuth } from "../store/useAuth";
import Avatar from "./ui/Avatar";
import IconButton from "./ui/IconButton";
import ConfirmDialog from "./ui/ConfirmDialog";

const ChatHeader = () => {
  const { selectedUser, setSelectedUser, typing, removeChat, blockUser } =
    useChatStore();
  const { onlineUsers } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'remove' | 'block'
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (!selectedUser) return null;

  const online = onlineUsers.some((id) => String(id) === String(selectedUser._id));

  return (
    <>
      <header className="flex w-full shrink-0 items-center justify-between border-b border-base-300 bg-base-100 px-2 py-3 md:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <IconButton
            label="Back to conversations"
            onClick={() => setSelectedUser(null)}
          >
            <ArrowLeft className="w-5 h-5" />
          </IconButton>

          <Avatar
            src={selectedUser.profilePic}
            alt={selectedUser.fullName}
            size="md"
            online={online}
          />

          <div className="min-w-0">
            <p className="truncate font-semibold">{selectedUser.fullName}</p>
            <p className="text-sm text-base-content/60" aria-live="polite">
              {typing ? (
                <span className="inline-flex items-center gap-1 text-primary">
                  typing
                  <span className="inline-flex gap-0.5" aria-hidden>
                    <span className="animate-bounce [animation-delay:0ms]">.</span>
                    <span className="animate-bounce [animation-delay:150ms]">.</span>
                    <span className="animate-bounce [animation-delay:300ms]">.</span>
                  </span>
                </span>
              ) : online ? (
                "Online"
              ) : (
                "Offline"
              )}
            </p>
          </div>
        </div>

        <div className="relative" ref={menuRef}>
          <IconButton
            label="Chat options"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MoreVertical className="w-5 h-5" />
          </IconButton>

          {menuOpen && (
            <ul
              role="menu"
              className="menu absolute right-0 top-full z-30 mt-1 w-56 rounded-box bg-base-100 p-2 shadow-lg ring-1 ring-base-300"
            >
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirm("remove");
                  }}
                >
                  <Trash2 size={16} />
                  Delete
                </button>
              </li>
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="text-error"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirm("block");
                  }}
                >
                  <Ban size={16} />
                  Block
                </button>
              </li>
            </ul>
          )}
        </div>
      </header>

      <ConfirmDialog
        open={confirm === "remove"}
        title="Remove this chat?"
        description="It will leave your chat list. Messages stay saved — you can find this person again by searching their exact name, username, or email."
        confirmLabel="Remove"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          removeChat(selectedUser._id);
          setConfirm(null);
        }}
      />

      <ConfirmDialog
        open={confirm === "block"}
        title={`Block ${selectedUser.fullName}?`}
        description="They won’t be able to message you or appear in your search. Conversation history is kept but stays hidden from your chat list."
        confirmLabel="Block"
        confirmClass="btn-error"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          blockUser(selectedUser._id);
          setConfirm(null);
        }}
      />
    </>
  );
};

export default ChatHeader;
