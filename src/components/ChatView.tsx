"use client";

/**
 * Req 3: Message list + input. Req 8: Typing indicator. Req 9: Mark read on open.
 * Req 10: Smart auto-scroll; "↓ New messages" when user has scrolled up.
 * Req 11/12: Delete + reactions in MessageBubble.
 * Req 13: Loading and error state with retry.
 */
import {
  useRef,
  useEffect,
  useState,
  useCallback,
} from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Doc } from "../../convex/_generated/dataModel";
import { MessageBubble } from "./MessageBubble";
import { formatMessageTime } from "../lib/utils";

type User = Doc<"users">;

interface ChatViewProps {
  conversationId: Id<"conversations">;
  currentUserId: Id<"users">;
  usersById: Record<string, User>;
  conversationName: string;
  onBack?: () => void;
}

export function ChatView({
  conversationId,
  currentUserId,
  usersById,
  conversationName,
  onBack,
}: ChatViewProps) {
  const messages = useQuery(api.messages.list, { conversationId });
  const reactionsMap = useQuery(api.messages.getReactions, { conversationId });
  const typingUserIds = useQuery(api.typing.getTyping, { conversationId });
  const sendMessage = useMutation(api.messages.send);
  const deleteMessage = useMutation(api.messages.deleteMessage);
  const addReaction = useMutation(api.messages.addReaction);
  const setTyping = useMutation(api.typing.setTyping);
  const markRead = useMutation(api.readState.markRead);

  const [input, setInput] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [showNewMessages, setShowNewMessages] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Req 9: Mark conversation as read when viewing
  useEffect(() => {
    markRead({ conversationId, userId: currentUserId });
  }, [conversationId, currentUserId, markRead]);

  // Req 10: Scroll to bottom when new messages arrive, only if user was already at bottom
  useEffect(() => {
    if (!messages?.length) return;
    if (isAtBottom) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      setShowNewMessages(false);
    } else {
      setShowNewMessages(true);
    }
  }, [messages?.length, isAtBottom]);

  const checkAtBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setIsAtBottom(atBottom);
    if (atBottom) setShowNewMessages(false);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkAtBottom);
    return () => el.removeEventListener("scroll", checkAtBottom);
  }, [checkAtBottom]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    setSendError(null);
    try {
      await sendMessage({
        conversationId,
        senderId: currentUserId,
        content: text,
      });
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Failed to send");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
      return;
    }
    // Req 8: Update typing indicator on keypress (debounced by backend 2s TTL)
    setTyping({ conversationId, userId: currentUserId });
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    setIsAtBottom(true);
    setShowNewMessages(false);
  };

  const typingNames = (typingUserIds ?? [])
    .filter((id) => id !== currentUserId)
    .map((id) => usersById[id]?.name ?? "Someone")
    .slice(0, 2);
  const typingLabel =
    typingNames.length === 0
      ? null
      : typingNames.length === 1
        ? `${typingNames[0]} is typing...`
        : `${typingNames.join(" and ")} are typing...`;

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Header with back on mobile */}
      <header className="flex shrink-0 items-center gap-2 border-b border-gray-200 bg-gray-50 px-4 py-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="rounded p-1 text-gray-600 hover:bg-gray-200 md:hidden"
            aria-label="Back"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        )}
        <h2 className="font-semibold text-gray-900">{conversationName}</h2>
      </header>

      {/* Req 5: Empty state — no messages yet */}
      {messages === undefined ? (
        <div className="flex flex-1 items-center justify-center p-4 text-gray-500">
          Loading messages…
        </div>
      ) : messages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-gray-500">
          <p>No messages yet. Say hello!</p>
        </div>
      ) : (
        <>
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3"
            onScroll={checkAtBottom}
          >
            {messages.map((msg) => (
              <MessageBubble
                key={msg._id}
                message={msg}
                sender={usersById[msg.senderId] ?? null}
                isOwn={msg.senderId === currentUserId}
                reactionCounts={
                  reactionsMap?.[msg._id] ?? []
                }
                currentUserId={currentUserId}
                onDelete={
                  msg.senderId === currentUserId && !msg.deleted
                    ? () =>
                        deleteMessage({
                          messageId: msg._id,
                          userId: currentUserId,
                        })
                    : undefined
                }
                onReaction={(emoji) =>
                  addReaction({
                    messageId: msg._id,
                    userId: currentUserId,
                    emoji,
                  })
                }
              />
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Req 10: "↓ New messages" when scrolled up */}
          {showNewMessages && (
            <button
              type="button"
              onClick={scrollToBottom}
              className="mx-4 mb-2 rounded-full bg-black py-2 text-sm text-white shadow hover:opacity-90"
            >
              ↓ New messages
            </button>
          )}
        </>
      )}

      {/* Req 8: Typing indicator */}
      {typingLabel && (
        <p className="shrink-0 px-4 py-1 text-sm text-gray-500">
          {typingLabel}
        </p>
      )}

      {/* Req 13: Send error with retry */}
      {sendError && (
        <div className="shrink-0 flex items-center justify-between gap-2 bg-red-50 px-4 py-2 text-sm text-red-700">
          <span>{sendError}</span>
          <button
            type="button"
            onClick={() => setSendError(null)}
            className="rounded px-2 py-1 hover:bg-red-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="shrink-0 border-t border-gray-200 p-4">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className="flex-1 resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim()}
            className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
