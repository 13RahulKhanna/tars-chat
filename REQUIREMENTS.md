# Tars Chat — 14 Requirements Reference

This file maps each requirement from the coding challenge to where it is implemented, so you can explain the code later.

---

## Required (1–10)

### 1. Authentication
- **Clerk**: Sign up (email/social), log in, log out — `src/app/sign-in/`, `src/app/sign-up/`, middleware.
- **User name & avatar**: Shown in `src/app/page.tsx` (signed-in state) and in Sidebar/ChatView.
- **Store profiles in Convex**: `convex/users.ts` — `createUser` mutation; called from `page.tsx` when user loads. Other users discover profiles via `api.users.list` (exclude self for “New chat” list).

### 2. User List & Search
- **Show all users (excluding self)**: `convex/users.ts` — `list({ excludeUserId })`. Used in `UserSearch` and `CreateGroupModal`.
- **Search bar filters by name**: `src/components/UserSearch.tsx` — local filter on `users` by `query` (as you type).
- **Clicking a user opens/creates conversation**: `page.tsx` — `handleSelectUser` calls `getOrCreateDirect` then sets `selectedConvoId`. `convex/conversations.ts` — `getOrCreateDirect` mutation.

### 3. One-on-One Direct Messages
- **Private conversations, real-time**: `convex/messages.ts` — `list(conversationId)` query (Convex subscriptions). `ChatView` uses `useQuery(api.messages.list, { conversationId })`.
- **Sidebar with last message preview**: `convex/conversations.ts` — `listWithMeta(userId)` returns each conversation with `lastMessage`. `src/components/Sidebar.tsx` shows `lastMessagePreview(lastMessage)`.

### 4. Message Timestamps
- **Today**: time only (e.g. 2:34 PM). **Older**: date + time (e.g. Feb 15, 2:34 PM). **Other year**: include year.
- **Where**: `src/lib/utils.ts` — `formatMessageTime(ts)`. Used in `src/components/MessageBubble.tsx`.

### 5. Empty States
- **No conversations**: `src/components/Sidebar.tsx` — “No conversations yet. Start a new chat or create a group.”
- **No messages in conversation**: `src/components/ChatView.tsx` — “No messages yet. Say hello!”
- **No search results**: `src/components/UserSearch.tsx` — “No users found.”

### 6. Responsive Layout
- **Desktop**: Sidebar + chat side by side — `page.tsx`: sidebar in a column, main area flex-1; Tailwind `md:w-80`, `md:flex-row`.
- **Mobile**: Conversation list as default; tapping a conversation opens full-screen chat with back button — `page.tsx`: when `selectedConvoId` is set, sidebar is `hidden md:flex`; `ChatView` receives `onBack={() => setSelectedConvoId(null)}` and shows a back button in the header (visible on mobile only).

### 7. Online/Offline Status
- **Green indicator**: `src/components/Sidebar.tsx` — green dot next to avatar when `onlineUserIds.has(otherMembers[0]._id)`.
- **Real-time**: `convex/presence.ts` — `heartbeat(userId)` mutation (called from `page.tsx` on mount and every 30s). `listOnlineUserIds` query returns users with `updatedAt` in last 60s. Frontend subscribes via `useQuery(api.presence.listOnlineUserIds)`.

### 8. Typing Indicator
- **“Alex is typing…”**: `src/components/ChatView.tsx` — builds `typingLabel` from `typingUserIds` and `usersById`, renders below header.
- **Disappear after 2s inactivity**: `convex/typing.ts` — `TYPING_TTL_MS = 2000`; `getTyping` returns only entries where `updatedAt > Date.now() - 2000`. Client calls `setTyping` on keydown in the message input.

### 9. Unread Message Count
- **Badge on each conversation**: `src/components/Sidebar.tsx` — shows `unreadCount` from `listWithMeta` (computed in `convex/conversations.ts` listWithMeta using `readState.lastReadAt` and message count after that time, excluding own messages).
- **Clear when user opens conversation**: `src/components/ChatView.tsx` — `useEffect` calls `markRead({ conversationId, userId })` when the view mounts. `convex/readState.ts` — `markRead` sets `lastReadAt = Date.now()`.

### 10. Smart Auto-Scroll
- **Scroll to latest when new messages arrive**: `ChatView` — `useEffect` on `messages.length` scrolls to bottom when `isAtBottom` is true.
- **If user scrolled up**: `isAtBottom` tracked via scroll listener; when not at bottom and new messages arrive, show **“↓ New messages”** button that scrolls to bottom on click. Logic in `src/components/ChatView.tsx` (scroll ref, `checkAtBottom`, `showNewMessages` state).

---

## Optional (11–14)

### 11. Delete Own Messages
- **Soft delete**: `convex/messages.ts` — `deleteMessage` sets `deleted: true` and clears `content`. UI: `src/components/MessageBubble.tsx` — if `message.deleted`, show *“This message was deleted”* in italics; delete button only for own non-deleted messages.

### 12. Message Reactions
- **Fixed emojis**: 👍 ❤ 😂 😮 😢 — `convex/messages.ts` — `addReaction(messageId, userId, emoji)`; clicking same reaction again removes it (mutation deletes existing row). `messageReactions` table; `getReactions(conversationId)` returns counts per message.
- **Show counts below message**: `src/components/MessageBubble.tsx` — `reactionCounts` and an “Add reaction” bar with the five emojis.

### 13. Loading & Error States
- **Loading**: `ChatView` — “Loading messages…” when `messages === undefined`. Sidebar empty state when no convos.
- **Send failure**: `ChatView` — `sendError` state; on catch after `sendMessage`, set error and show a dismissible message (no separate retry button in current code; you can add “Retry” that re-sends the last message if desired).

### 14. Group Chat
- **Create group**: `src/components/CreateGroupModal.tsx` — name + multi-select members. `page.tsx` — “Group” button opens modal; `handleCreateGroup` calls `api.conversations.createGroup` with name and member ids (including current user).
- **Real-time for all**: Same `messages.list` and Convex subscriptions; group conversations appear in sidebar via `listWithMeta`. Sidebar shows group name and avatar initial; `ChatView` shows conversation name (group name).

---

## File Overview

| Area            | Files |
|-----------------|--------|
| Schema          | `convex/schema.ts` |
| Users           | `convex/users.ts` |
| Conversations   | `convex/conversations.ts` |
| Messages        | `convex/messages.ts` |
| Typing          | `convex/typing.ts` |
| Presence        | `convex/presence.ts` |
| Read state      | `convex/readState.ts` |
| Timestamps      | `src/lib/utils.ts` |
| Main layout     | `src/app/page.tsx` |
| Sidebar         | `src/components/Sidebar.tsx` |
| Chat area       | `src/components/ChatView.tsx` |
| Message bubble  | `src/components/MessageBubble.tsx` |
| User search     | `src/components/UserSearch.tsx` |
| Create group    | `src/components/CreateGroupModal.tsx` |
