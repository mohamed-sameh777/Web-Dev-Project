# Live Chat Execution Plan (Socket.io + MongoDB + Reddit Chat Drawer)

This plan builds real-time **1-on-1 Direct Messaging** on top of the existing Socket.io foundation already in the repository, with full **MongoDB persistence** so conversations and message history survive page reloads and reconnects.

---

## 0. What Already Exists in the Codebase (Reused Directly)

- **`server/index.js`:** Already wraps Express inside `http.createServer(app)` and runs `const io = initializeSocket(httpServer)`.
- **`server/socket.js`:** Already verifies JWT tokens on every socket connection (`socket.handshake.auth.token`) and sets `socket.user = { id, _id, username }`.
- **`client/src/services/socketService.js`:** Already exports `connectSocket(token)`, `disconnectSocket()`, and `getSocket()`.
- **`client/src/context/AuthContext.jsx`:** Already connects the socket automatically on login and disconnects on logout.
- **`client/src/services/searchService.js`:** Already has `searchReddit({ query, type: "users" })`, which we will reuse to search for users when starting a new chat!

---

## Data Flow Architecture

```text
User A Browser (ChatDrawer)                                  User B Browser (ChatDrawer)
   │                                                            ▲
   │  socket.emit("chat:send", { conversationId, content })     │  socket.on("chat:new_message")
   ▼                                                            │
server/socket.js (JWT verified: socket.user)                    │
   │                                                            │
   ├─► Validates participant & message length (<= 2000 chars)   │
   ├─► Saves Message + updates Conversation.lastMessage ───────►│ (MongoDB Atlas)
   └─► Emits "chat:new_message" to:                             │
         • room `conversation:<id>`                             │
         • room `user:<recipientId>` (updates unread badge!) ───┘
```

---

## Phase 1 — Database Models (`server/models/`)

### 1.1 Create `server/models/Conversation.js`
Stores each 1-on-1 DM room between two users:
- `participants`: `[{ type: ObjectId, ref: "User", required: true }]` (2 users)
- `participantKey`: `{ type: String, required: true, unique: true }` — deterministic sorted key (`[idA, idB].sort().join(":")`), making it **impossible** for concurrent clicks to create duplicate DM rooms between the same two users.
- `lastMessage`: `{ text: String, sender: ObjectId, createdAt: Date }` — lets the chat sidebar show instant previews without extra message queries.
- `lastMessageAt`: `{ type: Date, default: Date.now }`
- `timestamps: true`
- Compound index: `{ participants: 1, lastMessageAt: -1 }` for fast inbox loading.

### 1.2 Create `server/models/Message.js`
Stores individual chat messages:
- `conversation`: `{ type: ObjectId, ref: "Conversation", required: true, index: true }`
- `sender`: `{ type: ObjectId, ref: "User", required: true }`
- `content`: `{ type: String, required: true, trim: true, maxlength: 2000 }`
- `readBy`: `[{ type: ObjectId, ref: "User" }]` (starts with `[senderId]`; updated when recipient opens the room)
- `timestamps: true`
- Compound index: `{ conversation: 1, createdAt: 1 }` for fast chronological history retrieval.

---

## Phase 2 — Backend REST API & Socket.io Events (`server/`)

### 2.1 Create `server/controllers/chatController.js`
Provides both HTTP endpoints (for initial load, reload recovery, and REST fallback) and a shared `createAndBroadcastMessage()` helper reused by Socket.io:

| Endpoint | Auth | What It Does |
| :--- | :--- | :--- |
| `GET /api/chat/conversations` | `requireAuth` | Lists all conversations for the logged-in user (sorted newest activity first), populated with the other user's `{ _id, username, avatar }` and `unreadCount`. |
| `POST /api/chat/conversations` | `requireAuth` | Body `{ recipientId }`. Blocks self-DM (`400`), verifies recipient exists (`404`), atomically finds or creates the room via `participantKey`, and returns the populated conversation. |
| `GET /api/chat/conversations/:conversationId/messages` | `requireAuth` | Verifies requester is a participant (`403` otherwise), fetches chronological history (`?limit=50`), populates `sender` (`username avatar`), and marks unread messages as read (`$addToSet: { readBy: userId }`). |
| `POST /api/chat/conversations/:conversationId/messages` | `requireAuth` | Validates participant (`403`) + non-empty string `<= 2000` chars (`400`), saves `Message`, updates `Conversation.lastMessage`, emits `chat:new_message` via Socket.io, and returns `201`. |

### 2.2 Create `server/routes/chatRoutes.js`
- Wires all 4 endpoints behind `requireAuth`.
- Includes full `@swagger` annotations with `security: [{ bearerAuth: [] }]` and `200`/`201`/`400`/`401`/`403`/`404` responses so `/api-docs` stays 100% in sync.

### 2.3 Upgrade `server/socket.js`
Extend the existing authenticated `io.on("connection", ...)` handler with 5 real-time events:
1. **Personal Room Auto-Join:** On connect, run `socket.join(\`user:\${userId}\`)` so the user receives real-time incoming messages & unread badges even when the chat drawer is closed.
2. **`chat:join` (`{ conversationId }`, `ack`):** Verifies the user is a participant in MongoDB → joins `conversation:<conversationId>` and marks unread messages read.
3. **`chat:leave` (`{ conversationId }`):** Leaves `conversation:<conversationId>`.
4. **`chat:send` (`{ conversationId, content }`, `ack`):** Validates & persists the message to MongoDB via the shared helper, broadcasts `chat:new_message` to both `conversation:<id>` and both participants' `user:<id>` rooms, and calls `ack({ ok: true, message })` (or `{ ok: false, message: "..." }`).
5. **`chat:typing` (`{ conversationId, isTyping }`):** Broadcasts typing status to the other participant in `conversation:<id>` (never persisted to DB).
6. **`chat:mark_read` (`{ conversationId }`):** Marks all messages in that room read by `userId` and notifies the user's session.

### 2.4 Mount in `server/index.js` & `server/docs/Swagger.js`
- Mount `app.use("/api/chat", chatRoutes)` and store `app.set("io", io)` so HTTP controllers can broadcast live Socket.io events without circular imports.
- Add the `Chat` tag to `server/docs/Swagger.js`.

---

## Phase 3 — Frontend Chat Service, Context & Reddit-Style Drawer UI (`client/src/`)

### 3.1 Create `client/src/services/chatService.js`
Axios client (`VITE_API_URL` + `Authorization: Bearer <token>` from `localStorage.getItem("token")`) exporting:
- `getConversations()`
- `createOrGetConversation(recipientId)`
- `getConversationMessages(conversationId)`
- `sendConversationMessage(conversationId, content)` *(fallback if socket is temporarily disconnected)*

### 3.2 Update `client/src/services/socketService.js`
- Keep existing `connectSocket(token)`, `disconnectSocket()`, `getSocket()` intact.
- Add safe listener subscription support so `ChatContext` attaches/cleans up listeners reliably even if `AuthContext` connects the socket slightly after mount.

### 3.3 Create `client/src/context/ChatContext.jsx`
Global state provider mounted inside `AuthProvider`:
- **State:** `isOpen`, `conversations`, `activeConversationId`, `messagesByConversation`, `typingByConversation`, `unreadTotal`, `loadingConversations`, `loadingMessages`.
- **Actions:** `openChat()`, `closeChat()`, `toggleChat()`, `selectConversation(id)`, `openChatWithUser(recipientId)`, `sendMessage(conversationId, content)`, `emitTyping(conversationId, isTyping)`.
- **Real-time sync:**
  - Listens to `chat:new_message`: deduplicates by `message._id`, appends to the active thread, updates the conversation's `lastMessage` and moves it to the top of the sidebar, and increments `unreadCount` if the drawer is closed or viewing a different room.
  - Listens to `chat:typing`: shows `"u/username is typing..."` with a 3-second auto-clear safety timer.
  - On socket `connect` (including reconnect after network blip): re-joins the active conversation room and re-fetches inbox/active history so zero messages are missed.

### 3.4 Build the Reddit-Style Chat Drawer (`client/src/components/chat/`)
- **`ChatDrawer.jsx` & `ChatDrawer.css`:** Floating bottom-right drawer styled with your Reddit theme (`--reddit-orange`, `--reddit-ink`, `--reddit-surface`, `--reddit-border`):
  - **Header:** `"Chats"` title, connection status dot, minimize/close button.
  - **Left Pane (Conversations + Start New Chat):**
    - Search bar (`Search users to chat...`) powered by `searchReddit({ query, type: "users" })` to start a DM with any user in 1 click.
    - Conversation list showing the other user's avatar/initials, `u/username`, last message preview, relative timestamp, and orange unread count badge.
  - **Right Pane (Active Thread + Composer):**
    - Conversation header with clickable `u/username` link to their profile.
    - Auto-scrolling message feed with distinct sent (Reddit orange) vs. received (light gray) bubbles, timestamps, and live typing indicator.
    - Message composer (`Enter` sends, `Shift + Enter` adds a new line, disabled while empty/sending, inline error display).
  - **Mobile responsive:** Switches cleanly between conversation list and active thread on narrow screens (`<= 640px`).

### 3.5 Wire Into Existing UI (Minimal Edits)
1. **`client/src/App.jsx`:** Wrap routes with `<ChatProvider>` and mount `<ChatDrawer />` once globally so chat stays open as you browse posts and communities.
2. **`client/src/components/Navbar.jsx`:** Add a **Chat** button (`MessageCircle` icon from `lucide-react`) next to **Create Post** (for logged-in users only) with a live red unread badge when `unreadTotal > 0`.
3. **`client/src/pages/ProfilePage.jsx`:** Add a **"Message"** button when viewing another user's profile (`/u/:username`) that calls `openChatWithUser(profile._id)` to jump straight into a DM with them.

---

## Phase 4 — Verification & Testing

1. **Automated Backend + Socket.io Test:**
   - Verify unauthenticated REST (`401`) and Socket.io rejection (missing/invalid JWT).
   - Verify non-participant access to another user's conversation returns `403`.
   - Verify duplicate DM creation returns the **same** `Conversation._id` (`participantKey` uniqueness).
   - Connect **two real authenticated `socket.io-client` instances** (User A & User B):
     - User A sends a message → User B receives `chat:new_message` in real time.
     - User B replies → User A receives it in real time.
     - Both reconnect & call `GET /api/chat/conversations/:id/messages` → full message history recovers from MongoDB!
2. **Frontend Quality Checks:**
   - `npm --prefix server test`
   - `npm --prefix client run lint` (0 errors)
   - `npm --prefix client run build` (clean production bundle)
3. **Manual Two-Browser Demo Check:**
   - Open normal Chrome (User A) + Incognito Chrome (User B) on `http://localhost:5173`.
   - Start a chat via **Navbar Chat button → Search user** (and via **Profile → Message**), send messages back and forth, check typing indicator & unread badge, refresh both tabs, and confirm history persists!
