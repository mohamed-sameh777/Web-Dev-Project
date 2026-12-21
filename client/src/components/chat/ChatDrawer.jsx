import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  MessageCircle,
  Search,
  Send,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/ChatContext";
import { searchReddit } from "../../services/searchService";
import "./ChatDrawer.css";

const formatShortTime = (dateString) => {
  if (!dateString) return "";
  const date = new Date(dateString);
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const formatBubbleTime = (dateString) => {
  if (!dateString) return "";
  return new Date(dateString).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function ChatDrawer() {
  const { user, isAuthenticated } = useAuth();
  const {
    isOpen,
    conversations,
    activeConversationId,
    messagesByConversation,
    typingByConversation,
    loadingConversations,
    loadingMessages,
    socketConnected,
    closeChat,
    selectConversation,
    openChatWithUser,
    sendMessage,
    emitTyping,
  } = useChat();

  const currentUserId = user?._id || user?.id || null;

  // New-chat user search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Separate unsent drafts per conversation so switching threads never leaks text across chats
  const [draftsByConversation, setDraftsByConversation] = useState({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const activeTypingConvRef = useRef(null);

  const draft = activeConversationId
    ? draftsByConversation[activeConversationId] || ""
    : "";

  const activeConversation =
    conversations.find((c) => c._id === activeConversationId) || null;
  const activeMessages = activeConversationId
    ? messagesByConversation[activeConversationId] || []
    : [];
  const typingUsername = activeConversationId
    ? typingByConversation[activeConversationId]
    : null;

  // Clear pending typing timer and notify previous room when switching conversations or unmounting
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      if (activeTypingConvRef.current) {
        emitTyping(activeTypingConvRef.current, false);
        activeTypingConvRef.current = null;
      }
    };
  }, [activeConversationId, emitTyping]);

  // Debounced user search reusing Member 3's /api/search?type=users endpoint
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const data = await searchReddit({
          query: trimmed,
          type: "users",
          limit: 8,
          signal: controller.signal,
        });
        const filtered = (data.users || []).filter(
          (u) => (u._id || u.id)?.toString() !== currentUserId?.toString()
        );
        setSearchResults(filtered);
      } catch (err) {
        if (err.name !== "CanceledError" && err.name !== "AbortError") {
          setSearchResults([]);
        }
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, currentUserId]);

  // Auto-scroll to the latest message whenever new messages arrive or typing indicator appears
  useEffect(() => {
    if (isOpen && activeConversationId) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isOpen, activeConversationId, activeMessages.length, typingUsername]);

  if (!isAuthenticated || !isOpen) {
    return null;
  }

  const handleStartChatWithResult = async (targetUser) => {
    try {
      setSendError("");
      await openChatWithUser(targetUser._id || targetUser.id);
      setSearchQuery("");
      setSearchResults([]);
    } catch (err) {
      setSendError(
        err?.response?.data?.message || err?.message || "Could not start chat."
      );
    }
  };

  const handleDraftChange = (e) => {
    const value = e.target.value;
    if (!activeConversationId) return;

    setDraftsByConversation((prev) => ({
      ...prev,
      [activeConversationId]: value,
    }));
    if (sendError) setSendError("");

    const isNonEmpty = value.trim().length > 0;
    activeTypingConvRef.current = isNonEmpty ? activeConversationId : null;
    emitTyping(activeConversationId, isNonEmpty);

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (isNonEmpty) {
      const targetConvId = activeConversationId;
      typingTimeoutRef.current = setTimeout(() => {
        emitTyping(targetConvId, false);
        if (activeTypingConvRef.current === targetConvId) {
          activeTypingConvRef.current = null;
        }
      }, 1500);
    }
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !activeConversationId || sending) return;

    const targetConvId = activeConversationId;
    try {
      setSending(true);
      setSendError("");
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      activeTypingConvRef.current = null;
      emitTyping(targetConvId, false);
      await sendMessage(targetConvId, trimmed);
      setDraftsByConversation((prev) => {
        const next = { ...prev };
        delete next[targetConvId];
        return next;
      });
    } catch (err) {
      setSendError(
        err?.response?.data?.message || err?.message || "Failed to send message."
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    // Enter sends; Shift+Enter inserts a new line
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const showSearchResults = searchQuery.trim().length > 0;

  return (
    <aside
      className={`chat-drawer ${activeConversationId ? "chat-drawer--has-active" : ""}`}
      aria-label="Live chat drawer"
    >
      {/* Top Drawer Header */}
      <div className="chat-drawer__header">
        <div className="chat-drawer__title-group">
          <MessageCircle size={18} />
          <span className="chat-drawer__title">Chats</span>
          <span
            className={`chat-drawer__status-dot ${
              socketConnected ? "chat-drawer__status-dot--online" : ""
            }`}
            title={socketConnected ? "Live connected" : "Reconnecting..."}
          />
        </div>
        <button
          type="button"
          className="chat-drawer__icon-btn"
          onClick={closeChat}
          aria-label="Close chat"
        >
          <X size={18} />
        </button>
      </div>

      {/* Main Two-Pane Body */}
      <div className="chat-drawer__body">
        {/* Left Pane: User Search + Conversation List */}
        <div className="chat-drawer__sidebar">
          <div className="chat-drawer__search">
            <Search size={14} className="chat-drawer__search-icon" />
            <input
              type="text"
              className="chat-drawer__search-input"
              placeholder="Find a user to chat..."
              value={searchQuery}
              onChange={(e) => {
                const val = e.target.value;
                setSearchQuery(val);
                if (!val.trim()) setSearchResults([]);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="chat-drawer__clear-btn"
                onClick={() => {
                  setSearchQuery("");
                  setSearchResults([]);
                }}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {showSearchResults ? (
            <div className="chat-drawer__list">
              <div className="chat-drawer__section-label">Start a new chat</div>
              {searching ? (
                <div className="chat-drawer__empty">Searching users...</div>
              ) : searchResults.length === 0 ? (
                <div className="chat-drawer__empty">No users found.</div>
              ) : (
                searchResults.map((u) => (
                  <button
                    key={u._id}
                    type="button"
                    className="chat-conv-item"
                    onClick={() => handleStartChatWithResult(u)}
                  >
                    <div className="chat-avatar">
                      {u.avatar ? (
                        <img src={u.avatar} alt={u.username} />
                      ) : (
                        (u.username?.[0] || "?").toUpperCase()
                      )}
                    </div>
                    <div className="chat-conv-item__info">
                      <span className="chat-conv-item__name">u/{u.username}</span>
                      <span className="chat-conv-item__preview">
                        Click to message
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="chat-drawer__list">
              {loadingConversations && conversations.length === 0 ? (
                <div className="chat-drawer__empty">Loading chats...</div>
              ) : conversations.length === 0 ? (
                <div className="chat-drawer__empty">
                  No chats yet. Search a username above to start messaging!
                </div>
              ) : (
                conversations.map((conv) => {
                  const other = conv.otherUser;
                  const isActive = conv._id === activeConversationId;
                  return (
                    <button
                      key={conv._id}
                      type="button"
                      className={`chat-conv-item ${
                        isActive ? "chat-conv-item--active" : ""
                      }`}
                      onClick={() => {
                        setSendError("");
                        selectConversation(conv._id);
                      }}
                    >
                      <div className="chat-avatar">
                        {other?.avatar ? (
                          <img src={other.avatar} alt={other.username} />
                        ) : (
                          (other?.username?.[0] || "?").toUpperCase()
                        )}
                      </div>
                      <div className="chat-conv-item__info">
                        <div className="chat-conv-item__row">
                          <span className="chat-conv-item__name">
                            u/{other?.username || "unknown"}
                          </span>
                          <span className="chat-conv-item__time">
                            {formatShortTime(conv.lastMessageAt)}
                          </span>
                        </div>
                        <div className="chat-conv-item__row">
                          <span className="chat-conv-item__preview">
                            {conv.lastMessage?.text || "No messages yet"}
                          </span>
                          {conv.unreadCount > 0 && (
                            <span className="chat-unread-pill">
                              {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right Pane: Active Message Thread + Composer */}
        <div className="chat-drawer__thread">
          {!activeConversation ? (
            <div className="chat-drawer__placeholder">
              <MessageCircle size={32} />
              <p>Select a conversation or search for a user to start chatting.</p>
            </div>
          ) : (
            <>
              <div className="chat-thread__header">
                <button
                  type="button"
                  className="chat-drawer__icon-btn chat-thread__back"
                  onClick={() => {
                    setSendError("");
                    selectConversation(null);
                  }}
                  aria-label="Back to conversations"
                >
                  <ArrowLeft size={16} />
                </button>
                <div className="chat-avatar chat-avatar--sm">
                  {activeConversation.otherUser?.avatar ? (
                    <img
                      src={activeConversation.otherUser.avatar}
                      alt={activeConversation.otherUser.username}
                    />
                  ) : activeConversation.otherUser?.username ? (
                    activeConversation.otherUser.username[0].toUpperCase()
                  ) : (
                    <UserIcon size={14} />
                  )}
                </div>
                {activeConversation.otherUser?.username ? (
                  <Link
                    to={`/u/${activeConversation.otherUser.username}`}
                    className="chat-thread__username"
                  >
                    u/{activeConversation.otherUser.username}
                  </Link>
                ) : (
                  <span className="chat-thread__username">u/unknown</span>
                )}
              </div>

              <div className="chat-thread__messages">
                {loadingMessages && activeMessages.length === 0 ? (
                  <div className="chat-drawer__empty">Loading messages...</div>
                ) : activeMessages.length === 0 ? (
                  <div className="chat-drawer__empty">
                    Say hello to u/{activeConversation.otherUser?.username}!
                  </div>
                ) : (
                  activeMessages.map((msg) => {
                    const senderId =
                      msg.sender?._id || msg.sender?.id || msg.sender;
                    const isMine =
                      currentUserId &&
                      senderId &&
                      senderId.toString() === currentUserId.toString();

                    return (
                      <div
                        key={msg._id}
                        className={`chat-msg ${isMine ? "chat-msg--mine" : ""}`}
                      >
                        <div className="chat-msg__bubble">{msg.content}</div>
                        <span className="chat-msg__time">
                          {formatBubbleTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}

                {typingUsername && (
                  <div className="chat-typing-indicator">
                    u/{typingUsername} is typing...
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {sendError && <div className="chat-drawer__error">{sendError}</div>}

              <form className="chat-composer" onSubmit={handleSend}>
                <textarea
                  className="chat-composer__input"
                  rows={1}
                  maxLength={2000}
                  placeholder="Write a message..."
                  value={draft}
                  onChange={handleDraftChange}
                  onKeyDown={handleKeyDown}
                  disabled={sending}
                />
                <button
                  type="submit"
                  className="chat-composer__send"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                >
                  <Send size={16} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
