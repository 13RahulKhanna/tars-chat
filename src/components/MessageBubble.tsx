"use client";

/**
 * Single message bubble: content, Req 4 timestamp, Req 11 deleted state, Req 12 reactions.
 */
import { formatMessageTime } from "../lib/utils";
import type { Id } from "../../convex/_generated/dataModel";
import type { Doc } from "../../convex/_generated/dataModel";

type Message = Doc<"messages">;
type User = Doc<"users">;

const REACTION_EMOJIS = ["👍", "❤", "😂", "😮", "😢"] as const;

interface MessageBubbleProps {
  message: Message;
  sender: User | null;
  isOwn: boolean;
  reactionCounts: { emoji: string; count: number; userIds: string[] }[];
  currentUserId: Id<"users">;
  onDelete?: () => void;
  onReaction: (emoji: string) => void;
}

export function MessageBubble({
  message,
  sender,
  isOwn,
  reactionCounts,
  currentUserId,
  onDelete,
  onReaction,
}: MessageBubbleProps) {
  const deleted = message.deleted === true;

  return (
    <div
      className={`flex flex-col gap-0.5 ${
        isOwn ? "items-end" : "items-start"
      }`}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2 ${
          isOwn
            ? "bg-black text-white"
            : "bg-gray-100 text-gray-900"
        }`}
      >
        {!isOwn && sender && (
          <p className="mb-0.5 text-xs font-medium opacity-80">{sender.name}</p>
        )}
        {deleted ? (
          /* Req 11: Soft delete — show "This message was deleted" in italics */
          <p className="italic text-inherit opacity-80">
            This message was deleted
          </p>
        ) : (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        )}
        <p className={`mt-1 text-xs opacity-70 ${isOwn ? "text-right" : ""}`}>
          {formatMessageTime(message.createdAt)}
        </p>
        {isOwn && !deleted && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="mt-1 block text-xs underline opacity-70 hover:opacity-100"
          >
            Delete
          </button>
        )}
      </div>
      {/* Req 12: Reaction counts below message; clicking toggles reaction */}
      {reactionCounts.length > 0 && (
        <div className="mt-0.5 flex flex-wrap gap-1">
          {reactionCounts.map(({ emoji, count }) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReaction(emoji)}
              className="rounded-full border border-gray-200 bg-white px-2 py-0.5 text-sm hover:bg-gray-50"
            >
              {emoji} {count}
            </button>
          ))}
        </div>
      )}
      {/* Add reaction bar */}
      {!deleted && (
        <div className="mt-0.5 flex gap-1">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReaction(emoji)}
              className="rounded-full bg-gray-100 px-2 py-0.5 text-sm hover:bg-gray-200"
              title={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
