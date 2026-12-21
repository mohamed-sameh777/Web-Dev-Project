import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import {
  createOrGetConversation,
  getConversationMessages,
  getConversations,
  sendConversationMessage,
} from "../services/chatService";
import { getSocket, onSocketChange } from "../services/socketService";

const ChatContext = createContext(null);

// Helper: append a message into a list without ever creating duplicates (by _id)
const appendUniqueMessage = (existingList = [], incoming) => {
  if (!incoming?._id) return existingList;
  if (existingList.some((m) => m._id === incoming._id)) return existingList;
  return [...existingList, incoming];
};

export function ChatProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?._id || user?.id || null;
  const sessionKey =
    isAuthenticated && currentUserId ? currentUserId.toString() : "guest";

  const [prevSessionKey, setPrevSessionKey] = useState(sessionKey);
  const [isOpen, setIsOpen] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messagesByConversation, setMessagesByConversation] = useState({});
  const [typingByConversation, setTypingByConversation] = useState({});
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [socketConnected, setSocketConnected] = useState(
    () => Boolean(getSocket()?.connected)
  );
  const [socketInstance, setSocketInstance] = useState(() => getSocket());

  // Reset all cached chat state immediately whenever the authenticated account changes or logs out
  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    setIsOpen(false);
    setConversations([]);
    setActiveConversationId(null);
    setMessagesByConversation({});
    setTypingByConversation({});
    setLoadingConversations(false);
    setLoadingMessages(false);
  }

  // Refs let real-time socket callbacks and in-flight requests verify the latest session/room state
  const sessionKeyRef = useRef(sessionKey);
  const isOpenRef = useRef(isOpen);
  const activeConversationIdRef = useRef(activeConversationId);
  const typingTimersRef = useRef(new Map());

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
  }, [sessionKey]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  // Track socket connect/disconnect swaps triggered by AuthContext
  useEffect(() => {
    return onSocketChange((nextSocket) => {
      setSocketInstance(nextSocket);
      setSocketConnected(Boolean(nextSocket?.connected));
    });
  }, []);

  // Load inbox conversations whenever a user logs in; ignore stale responses if account changed
  const refreshConversations = useCallback(async () => {
    if (sessionKey === "guest") return;
    const reqSession = sessionKey;
    try {
      setLoadingConversations(true);
      const list = await getConversations();
      if (sessionKeyRef.current !== reqSession) return;
      setConversations(list);
    } catch (err) {
      if (sessionKeyRef.current === reqSession) {
        console.error("Failed to fetch conversations:", err.message);
      }
    } finally {
      if (sessionKeyRef.current === reqSession) {
        setLoadingConversations(false);
      }
    }
  }, [sessionKey]);

  useEffect(() => {
    // Clear any pending typing expiry timers whenever the account changes or logs out
    const timersMap = typingTimersRef.current;
    for (const timer of timersMap.values()) {
      clearTimeout(timer);
    }
    timersMap.clear();

    if (sessionKey === "guest") {
      return;
    }

    let ignore = false;
    getConversations()
      .then((list) => {
        if (!ignore) setConversations(list);
      })
      .catch((err) => {
        if (!ignore) console.error("Failed to load chat inbox:", err.message);
      });

    return () => {
      ignore = true;
    };
  }, [sessionKey]);

  // Load history for a specific conversation and clear its unread badge locally
  const loadMessagesForConversation = useCallback(async (conversationId) => {
    if (!conversationId || sessionKey === "guest") return;
    const reqSession = sessionKey;
    try {
      setLoadingMessages(true);
      const msgs = await getConversationMessages(conversationId);
      if (sessionKeyRef.current !== reqSession) return;
      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: msgs,
      }));
      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversationId ? { ...c, unreadCount: 0 } : c
        )
      );
    } catch (err) {
      if (sessionKeyRef.current === reqSession) {
        console.error("Failed to load conversation messages:", err.message);
      }
    } finally {
      if (sessionKeyRef.current === reqSession) {
        setLoadingMessages(false);
      }
    }
  }, [sessionKey]);

  // Join the active conversation Socket.io room whenever activeConversationId changes
  useEffect(() => {
    if (!socketInstance || !activeConversationId || !isAuthenticated) return;

    socketInstance.emit("chat:join", { conversationId: activeConversationId });

    return () => {
      socketInstance.emit("chat:leave", { conversationId: activeConversationId });
    };
  }, [socketInstance, activeConversationId, isAuthenticated]);

  // Subscribe to real-time Socket.io events (incoming messages, typing, reconnect sync)
  useEffect(() => {
    if (!socketInstance || !isAuthenticated) return;

    const handleConnect = () => {
      setSocketConnected(true);
      // Re-sync inbox & active thread after a reconnect so no messages were missed offline
      refreshConversations();
      const activeId = activeConversationIdRef.current;
      if (activeId) {
        socketInstance.emit("chat:join", { conversationId: activeId });
        loadMessagesForConversation(activeId);
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleNewMessage = ({ conversationId, message }) => {
      if (!conversationId || !message) return;

      // 1. Append message into the room's message array (deduplicated)
      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: appendUniqueMessage(prev[conversationId], message),
      }));

      // 2. Clear any typing indicator from the sender
      setTypingByConversation((prev) => {
        if (!prev[conversationId]) return prev;
        const next = { ...prev };
        delete next[conversationId];
        return next;
      });

      const senderId = message.sender?._id || message.sender?.id || message.sender;
      const isFromMe =
        currentUserId && senderId && senderId.toString() === currentUserId.toString();
      const isViewingThisRoom =
        isOpenRef.current && activeConversationIdRef.current === conversationId;

      // If the user is actively looking at this room, immediately mark it read on the server
      if (!isFromMe && isViewingThisRoom) {
        socketInstance.emit("chat:mark_read", { conversationId });
      }

      // 3. Update sidebar preview, sort room to top, and increment unread badge if needed
      let foundInList = false;
      setConversations((prev) => {
        const updated = prev.map((conv) => {
          if (conv._id !== conversationId) return conv;
          foundInList = true;
          const nextUnread =
            isFromMe || isViewingThisRoom ? 0 : (conv.unreadCount || 0) + 1;
          return {
            ...conv,
            lastMessage: {
              text: message.content,
              sender: senderId,
              createdAt: message.createdAt,
            },
            lastMessageAt: message.createdAt,
            unreadCount: nextUnread,
          };
        });

        // Sort most recently active conversation to the top
        return updated.sort(
          (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
        );
      });

      // If this was a brand-new DM from someone not in our sidebar yet, fetch the full inbox
      if (!foundInList) {
        refreshConversations();
      }
    };

    const handleTyping = ({ conversationId, userId, username, isTyping }) => {
      if (!conversationId || userId === currentUserId?.toString()) return;

      // Clear any previous auto-expiry timer for this room
      const existingTimer = typingTimersRef.current.get(conversationId);
      if (existingTimer) clearTimeout(existingTimer);

      if (!isTyping) {
        setTypingByConversation((prev) => {
          const next = { ...prev };
          delete next[conversationId];
          return next;
        });
        return;
      }

      setTypingByConversation((prev) => ({
        ...prev,
        [conversationId]: username || "Someone",
      }));

      // Auto-clear typing indicator after 3.5s in case the sender closes their tab mid-typing
      const timer = setTimeout(() => {
        setTypingByConversation((prev) => {
          const next = { ...prev };
          delete next[conversationId];
          return next;
        });
      }, 3500);
      typingTimersRef.current.set(conversationId, timer);
    };

    socketInstance.on("connect", handleConnect);
    socketInstance.on("disconnect", handleDisconnect);
    socketInstance.on("chat:new_message", handleNewMessage);
    socketInstance.on("chat:typing", handleTyping);

    const timersMap = typingTimersRef.current;
    return () => {
      socketInstance.off("connect", handleConnect);
      socketInstance.off("disconnect", handleDisconnect);
      socketInstance.off("chat:new_message", handleNewMessage);
      socketInstance.off("chat:typing", handleTyping);
      for (const t of timersMap.values()) clearTimeout(t);
      timersMap.clear();
    };
  }, [
    socketInstance,
    isAuthenticated,
    currentUserId,
    refreshConversations,
    loadMessagesForConversation,
  ]);

  const selectConversation = useCallback(
    async (conversationId) => {
      setActiveConversationId(conversationId);
      if (conversationId) {
        await loadMessagesForConversation(conversationId);
      }
    },
    [loadMessagesForConversation]
  );

  const openChat = useCallback(() => {
    setIsOpen(true);
    refreshConversations();
    if (activeConversationIdRef.current) {
      loadMessagesForConversation(activeConversationIdRef.current);
    }
  }, [refreshConversations, loadMessagesForConversation]);

  const closeChat = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleChat = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        refreshConversations();
        if (activeConversationIdRef.current) {
          loadMessagesForConversation(activeConversationIdRef.current);
        }
      }
      return next;
    });
  }, [refreshConversations, loadMessagesForConversation]);

  // Start or open a DM directly with any user (used by Search in Drawer & ProfilePage "Chat" button)
  const openChatWithUser = useCallback(
    async (recipientId) => {
      if (!isAuthenticated || !recipientId) return;
      setIsOpen(true);
      const conv = await createOrGetConversation(recipientId);
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === conv._id);
        return exists ? prev : [conv, ...prev];
      });
      await selectConversation(conv._id);
    },
    [isAuthenticated, selectConversation]
  );

  // Send a message: uses Socket.io when connected, falls back cleanly to REST HTTP if offline
  const sendMessage = useCallback(
    async (conversationId, content) => {
      const trimmed = (content || "").trim();
      if (!conversationId || !trimmed) return;

      const activeSocket = getSocket();
      if (activeSocket?.connected) {
        return new Promise((resolve, reject) => {
          activeSocket.emit(
            "chat:send",
            { conversationId, content: trimmed },
            (ack) => {
              if (ack?.ok && ack.message) {
                setMessagesByConversation((prev) => ({
                  ...prev,
                  [conversationId]: appendUniqueMessage(
                    prev[conversationId],
                    ack.message
                  ),
                }));
                resolve(ack.message);
              } else {
                reject(new Error(ack?.message || "Failed to send message"));
              }
            }
          );
        });
      }

      // Fallback to REST API if socket is temporarily disconnected
      const saved = await sendConversationMessage(conversationId, trimmed);
      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: appendUniqueMessage(prev[conversationId], saved),
      }));
      return saved;
    },
    []
  );

  const emitTyping = useCallback((conversationId, isTyping) => {
    const activeSocket = getSocket();
    if (activeSocket?.connected && conversationId) {
      activeSocket.emit("chat:typing", { conversationId, isTyping });
    }
  }, []);

  const visibleConversations = useMemo(
    () => (isAuthenticated ? conversations : []),
    [isAuthenticated, conversations]
  );

  const unreadTotal = useMemo(
    () =>
      visibleConversations.reduce(
        (sum, conv) => sum + (conv.unreadCount || 0),
        0
      ),
    [visibleConversations]
  );

  const value = {
    isOpen: isAuthenticated ? isOpen : false,
    conversations: visibleConversations,
    activeConversationId: isAuthenticated ? activeConversationId : null,
    messagesByConversation: isAuthenticated ? messagesByConversation : {},
    typingByConversation: isAuthenticated ? typingByConversation : {},
    loadingConversations,
    loadingMessages,
    socketConnected: isAuthenticated ? socketConnected : false,
    unreadTotal,
    openChat,
    closeChat,
    toggleChat,
    selectConversation,
    openChatWithUser,
    sendMessage,
    emitTyping,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat must be used inside a ChatProvider");
  }
  return ctx;
}
