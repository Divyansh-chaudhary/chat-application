import { useEffect, useState } from "react";
import { Check, MessageCircle, Search, Users, X } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuth } from "../store/useAuth";
import Avatar from "./ui/Avatar";
import SidebarSkeleton from "./skeleton/SidebarSkeleton";

const Sidebar = () => {
  const {
    chatList,
    requests,
    searchResults,
    searchQuery,
    hasSearched,
    activeTab,
    setActiveTab,
    setSelectedUser,
    selectedUser,
    getChats,
    getRequests,
    searchUsers,
    setSearchQuery,
    clearSearch,
    respondToRequest,
    isUserLoading,
    unreadByUser,
  } = useChatStore();
  const { onlineUsers } = useAuth();
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    getChats();
    getRequests();
  }, [getChats, getRequests]);

  // When store clears search after a request, drop local "showing results" mode
  useEffect(() => {
    if (!searchQuery && !hasSearched) setShowResults(false);
  }, [searchQuery, hasSearched]);

  const isSearching = showResults && hasSearched;
  const rows = isSearching
    ? searchResults.map((user) => ({ user }))
    : activeTab === "chats"
      ? chatList.map((chat) => ({ user: chat.user, chat }))
      : requests.map((request) => ({ user: request.user, request }));

  const runSearch = () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      clearSearch();
      setShowResults(false);
      return;
    }
    setShowResults(true);
    searchUsers(trimmed);
  };

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden bg-base-100">
      <div className="shrink-0 border-b border-base-300 px-4 pb-4 pt-4">
        <label htmlFor="user-search" className="mb-2 block text-base font-bold">
          Find people
        </label>
        <form
          className="relative"
          onSubmit={(event) => {
            event.preventDefault();
            runSearch();
          }}
        >
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base-content/60"
          />
          <input
            id="user-search"
            type="search"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              if (!event.target.value.trim()) {
                clearSearch();
                setShowResults(false);
              }
            }}
            placeholder="Exact name, username, or email"
            className="input input-bordered w-full pl-10 pr-16"
            aria-label="Search users by exact name, username, or email. Press Enter to search."
          />
          <button
            type="submit"
            className="btn btn-ghost btn-xs absolute right-1 top-1/2 -translate-y-1/2"
            aria-label="Search"
          >
            ↵
          </button>
        </form>
        <p className="mt-2 text-xs text-base-content/60">
          Press <kbd className="kbd kbd-xs">Enter</kbd> to search. Only full name, username, or
          email matches.
        </p>
      </div>

      <div className="flex shrink-0 gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => {
            clearSearch();
            setShowResults(false);
            setActiveTab("chats");
          }}
          className={`btn btn-sm flex-1 ${!isSearching && activeTab === "chats" ? "btn-primary" : "btn-ghost"}`}
        >
          <MessageCircle size={16} /> Chats
        </button>
        <button
          type="button"
          onClick={() => {
            clearSearch();
            setShowResults(false);
            setActiveTab("requests");
          }}
          className={`btn btn-sm flex-1 ${!isSearching && activeTab === "requests" ? "btn-primary" : "btn-ghost"}`}
        >
          <Users size={16} /> Requests
          {requests.length ? ` (${requests.length})` : ""}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {isUserLoading && !isSearching && activeTab === "chats" ? (
          <SidebarSkeleton />
        ) : (
          <ul className="space-y-1">
            {rows.map(({ user, request }) => {
              const unread = unreadByUser[user._id] || 0;
              const selected = selectedUser?._id === user._id;

              return (
                <li key={request?._id || user._id}>
                  <div
                    className={`rounded-lg ${
                      selected ? "bg-primary/15" : "hover:bg-base-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 p-2">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(user)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <Avatar
                          src={user.profilePic}
                          alt={user.fullName}
                          size="md"
                          online={onlineUsers.some((id) => String(id) === String(user._id))}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <b className="block truncate">{user.fullName}</b>
                            {unread > 0 && (
                              <span className="badge badge-primary badge-sm">{unread}</span>
                            )}
                          </span>
                          <small className="block truncate text-base-content/60">
                            @{user.username}
                          </small>
                        </span>
                      </button>
                      {request && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            aria-label="Accept request"
                            onClick={() => respondToRequest(request._id, "accept")}
                            className="btn btn-success btn-xs btn-square"
                          >
                            <Check size={15} />
                          </button>
                          <button
                            type="button"
                            aria-label="Reject request"
                            onClick={() => respondToRequest(request._id, "reject")}
                            className="btn btn-error btn-xs btn-square"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!isUserLoading && !rows.length && (
          <p className="py-8 text-center text-sm text-base-content/50">
            {isSearching
              ? "No exact match found"
              : activeTab === "requests"
                ? "No pending requests"
                : "No chats yet — search above to find people"}
          </p>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
