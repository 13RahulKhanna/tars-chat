"use client";

/**
 * Req 3: Sidebar listing all conversations with last message preview.
 * Req 6: Desktop: sidebar + chat side by side. Mobile: list is default view.
 * Req 9: Unread count badge per conversation; clears when user opens that conversation.
 */
import type { Id } from "../../convex/_generated/dataModel";
import type { Doc } from "../../convex/_generated/dataModel";

type Conversation = Doc<"conversations">;
type User = Doc<"users">;
type Message = Doc<"messages"> | null;

export interface ConvoWithMeta {
  conversation: Conversation;
  conversationId: Id<"conversations">;
  lastMessage: Message;
  otherMembers: User[]; // For direct: the other user; for group: all others (resolved from otherMemberIds + usersById)
  unreadCount: number;
}

interface SidebarProps {
  convos: ConvoWithMeta[];
  usersById: Record<string, User>;
  currentUserId: Id<"users">;
  currentConvoId: Id<"conversations"> | null;
  onlineUserIds: Set<string>;
  onSelectConversation: (id: Id<"conversations">) => void;
  onNewChat: () => void;
  onNewGroup: () => void;
}

function lastMessagePreview(msg: Message): string {
  if (!msg) return "No messages yet";
  if (msg.deleted) return "This message was deleted";
  return msg.content.length > 40 ? msg.content.slice(0, 40) + "…" : msg.content;
}

export function Sidebar({
  convos,
  usersById,
  currentUserId,
  currentConvoId,
  onlineUserIds,
  onSelectConversation,
  onNewChat,
  onNewGroup,
}: SidebarProps) {
  return (
    <aside className="flex h-full flex-col border-r border-gray-200 bg-gray-50/80">
      <div className="shrink-0 border-b border-gray-200 p-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onNewChat}
            className="flex-1 rounded-lg bg-black py-2 text-sm font-medium text-white hover:opacity-90"
          >
            New chat
          </button>
          <button
            type="button"
            onClick={onNewGroup}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Group
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {/* Req 5: Empty state — no conversations yet */}
        {convos.length === 0 ? (
          <div className="p-4 text-center text-sm text-gray-500">
            No conversations yet. Start a new chat or create a group.
          </div>
        ) : (
          <ul className="p-2">
            {convos.map(({ conversation, conversationId, lastMessage, otherMembers, unreadCount }) => {
              const name =
                conversation.type === "group" && conversation.name
                  ? conversation.name
                  : otherMembers.map((u) => u.name).join(", ");
              const isSelected = currentConvoId === conversationId;
              return (
                <li key={conversationId}>
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conversationId)}
                    className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                      isSelected ? "bg-gray-200" : "hover:bg-gray-100"
                    }`}
                  >
                    {/* Avatar: first other member or group icon */}
                    {conversation.type === "group" ? (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-300 text-sm font-medium text-gray-600">
                        {conversation.name?.slice(0, 1).toUpperCase() ?? "G"}
                      </div>
                    ) : otherMembers[0] ? (
                      <div className="relative">
                        {otherMembers[0].imageUrl ? (
                          <img
                            src={otherMembers[0].imageUrl}
                            alt={otherMembers[0].name}
                            className="h-10 w-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-300 text-sm font-medium text-gray-600">
                            {otherMembers[0].name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        {/* Req 7: Green dot when user is online */}
                        {onlineUserIds.has(otherMembers[0]._id) && (
                          <span
                            className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-500"
                            title="Online"
                          />
                        )}
                      </div>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-gray-900">{name}</p>
                      <p className="truncate text-xs text-gray-500">
                        {lastMessagePreview(lastMessage)}
                      </p>
                    </div>
                    {/* Req 9: Unread badge */}
                    {unreadCount > 0 && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-black px-1.5 text-xs font-medium text-white">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
