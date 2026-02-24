"use client";

/**
 * Main chat page — implements all 14 requirements (see comments below and in components).
 *
 * Req 1: Auth via Clerk; user name/avatar; profiles in Convex.
 * Req 2: User list & search; click opens/creates conversation (UserSearch + getOrCreateDirect).
 * Req 3: 1:1 DMs, real-time, sidebar with last message preview (listWithMeta + ChatView).
 * Req 4: Timestamps in MessageBubble (formatMessageTime in lib/utils).
 * Req 5: Empty states in Sidebar and ChatView.
 * Req 6: Responsive: desktop sidebar+chat; mobile list then fullscreen chat with back.
 * Req 7: Online/offline via presence heartbeat + green indicator in Sidebar.
 * Req 8: Typing indicator in ChatView (2s TTL in convex/typing).
 * Req 9: Unread badge in Sidebar; mark read on open in ChatView.
 * Req 10: Smart auto-scroll + "New messages" button in ChatView.
 * Req 11: Delete own messages (soft) in MessageBubble.
 * Req 12: Message reactions in MessageBubble.
 * Req 13: Loading/error states in ChatView.
 * Req 14: Group chat via CreateGroupModal.
 */
import { useUser, useClerk } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Doc } from "../../convex/_generated/dataModel";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ConvoWithMeta } from "../components/Sidebar";
import { Sidebar } from "../components/Sidebar";
import { ChatView } from "../components/ChatView";
import { UserSearch } from "../components/UserSearch";
import { CreateGroupModal } from "../components/CreateGroupModal";

type User = Doc<"users">;
type Message = Doc<"messages">;

export default function Home() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const createUser = useMutation(api.users.createUser);
  const getOrCreateDirect = useMutation(api.conversations.getOrCreateDirect);
  const createGroup = useMutation(api.conversations.createGroup);
  const heartbeat = useMutation(api.presence.heartbeat);

  const convexUser = useQuery(
    api.users.getByClerkId,
    user ? { clerkId: user.id } : "skip"
  );
  const users = useQuery(
    api.users.list,
    convexUser ? { excludeUserId: convexUser._id } : "skip"
  );
  const allUsers = useQuery(api.users.list, {});
  const convosWithMetaRaw = useQuery(
    api.conversations.listWithMeta,
    convexUser ? { userId: convexUser._id } : "skip"
  );
  const onlineUserIdsList = useQuery(api.presence.listOnlineUserIds, {});

  const [selectedConvoId, setSelectedConvoId] = useState<Id<"conversations"> | null>(null);
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  // Req 1: Redirect to sign-in if not authenticated
  useEffect(() => {
    if (!isLoaded) return;
    if (!user) {
      router.push("/sign-in");
      return;
    }
  }, [isLoaded, user, router]);

  // Req 1: Sync Clerk user to Convex so others can discover them
  useEffect(() => {
    if (!isLoaded || !user) return;
    createUser({
      clerkId: user.id,
      name: user.fullName || "Anonymous",
      imageUrl: user.imageUrl ?? "",
    });
  }, [isLoaded, user, createUser]);

  // Req 7: Presence heartbeat so we appear "online"
  useEffect(() => {
    if (!convexUser) return;
    const interval = setInterval(() => {
      heartbeat({ userId: convexUser._id });
    }, 30_000);
    heartbeat({ userId: convexUser._id });
    return () => clearInterval(interval);
  }, [convexUser, heartbeat]);

  const usersById = useMemo(() => {
    const map: Record<string, User> = {};
    if (!allUsers) return map;
    for (const u of allUsers) map[u._id] = u;
    return map;
  }, [allUsers]);

  const onlineUserIds = useMemo(
    () => new Set<string>((onlineUserIdsList ?? []).map((id) => String(id))),
    [onlineUserIdsList]
  );

  const convosWithMeta = useMemo((): ConvoWithMeta[] => {
    if (!convosWithMetaRaw || !convexUser) return [];
    return convosWithMetaRaw
      .filter((c): c is typeof c & { conversation: NonNullable<typeof c.conversation> } => c.conversation != null)
      .map((c) => ({
        conversation: c.conversation as Doc<"conversations">,
        conversationId: c.conversationId,
        lastMessage: c.lastMessage as Message | null,
        otherMembers: (c.otherMemberIds ?? []).map((id) => usersById[id]).filter(Boolean) as User[],
        unreadCount: c.unreadCount ?? 0,
      }));
  }, [convosWithMetaRaw, convexUser, usersById]);

  const handleSelectUser = async (otherUserId: Id<"users">) => {
    if (!convexUser) return;
    try {
      const conversationId = await getOrCreateDirect({
        userId: convexUser._id,
        otherUserId,
      });
      setSelectedConvoId(conversationId);
      setShowUserSearch(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateGroup = async (name: string, memberIds: Id<"users">[]) => {
    if (!convexUser) return;
    try {
      const conversationId = await createGroup({
        name,
        memberIds: [...new Set([convexUser._id, ...memberIds])],
        createdByUserId: convexUser._id,
      });
      setSelectedConvoId(conversationId);
      setShowCreateGroup(false);
    } catch (e) {
      console.error(e);
    }
  };

  const selectedConvo = selectedConvoId
    ? convosWithMeta.find((c) => c.conversationId === selectedConvoId)
    : null;
  const conversationName = selectedConvo
    ? selectedConvo.conversation.type === "group" && selectedConvo.conversation.name
      ? selectedConvo.conversation.name
      : selectedConvo.otherMembers.map((u) => u.name).join(", ")
    : "";

  if (!isLoaded || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Loading…</p>
      </div>
    );
  }

  // Wait for Convex user (synced from Clerk) so we have a valid currentUserId for Sidebar/ChatView
  if (!convexUser) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Loading your profile…</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col md:flex-row">
      {/* Req 6: Desktop: sidebar always visible; Mobile: hide when chat is open */}
      <div
        className={`flex h-full w-full flex-col md:w-80 md:flex-none ${
          selectedConvoId ? "hidden md:flex" : "flex"
        }`}
      >
        <Sidebar
          convos={convosWithMeta}
          usersById={usersById}
          currentUserId={convexUser._id}
          currentConvoId={selectedConvoId}
          onlineUserIds={onlineUserIds}
          onSelectConversation={(id) => setSelectedConvoId(id)}
          onNewChat={() => setShowUserSearch(true)}
          onNewGroup={() => setShowCreateGroup(true)}
        />
      </div>

      {/* Req 6: Main area — desktop: chat beside sidebar; mobile: full-screen chat with back */}
      <main className="flex flex-1 flex-col overflow-hidden bg-white">
        {selectedConvoId ? (
          <ChatView
            conversationId={selectedConvoId}
            currentUserId={convexUser._id}
            usersById={usersById}
            conversationName={conversationName}
            onBack={() => setSelectedConvoId(null)}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-gray-500">
            <p>Select a conversation or start a new chat.</p>
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900">{user.fullName ?? "You"}</span>
              {user.imageUrl && (
                <img
                  src={user.imageUrl}
                  alt=""
                  className="h-8 w-8 rounded-full"
                />
              )}
              <button
                type="button"
                onClick={() => signOut({ redirectUrl: "/sign-in" })}
                className="rounded bg-gray-200 px-3 py-1 text-sm hover:bg-gray-300"
              >
                Sign out
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Req 2: User search modal — filter by name, click opens/creates conversation */}
      {showUserSearch && users && convexUser && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-20 md:pt-24">
          <div className="w-full max-w-md px-4">
            <UserSearch
              users={users}
              currentUserId={convexUser._id}
              onSelectUser={handleSelectUser}
              onClose={() => setShowUserSearch(false)}
            />
          </div>
        </div>
      )}

      {/* Req 14: Create group modal */}
      {showCreateGroup && allUsers && convexUser && (
        <CreateGroupModal
          users={allUsers}
          currentUserId={convexUser._id}
          onCreate={handleCreateGroup}
          onClose={() => setShowCreateGroup(false)}
        />
      )}
    </div>
  );
}
