import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * Schema for Tars Chat — supports all 14 requirements.
 *
 * USERS: Clerk sync; discoverable by others (Req 1).
 * CONVERSATIONS: Direct (1:1) and group (Req 3, 14). Join table for efficient "my conversations" query.
 * MESSAGES: Real-time (Req 3); soft delete (Req 11); reactions via messageReactions (Req 12).
 * PRESENCE: Online/offline (Req 7) — heartbeat; "updated in last 60s" = online.
 * TYPING: Req 8 — cleared after 2s in query.
 * READ_STATE: Req 9 — lastReadAt per (conversation, user) for unread counts.
 */
export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    name: v.string(),
    imageUrl: v.string(),
  }).index("by_clerkId", ["clerkId"]),

  // Req 3 & 14: Direct and group. type=direct => exactly 2 members; type=group => name + N members.
  conversations: defineTable({
    type: v.union(v.literal("direct"), v.literal("group")),
    name: v.optional(v.string()),
    createdAt: v.number(),
  }),

  // Join table: who is in which conversation. Index by userId to list "my conversations".
  conversationMembers: defineTable({
    conversationId: v.id("conversations"),
    userId: v.id("users"),
  })
    .index("by_user", ["userId"])
    .index("by_conversation", ["conversationId"])
    .index("by_conversation_user", ["conversationId", "userId"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    senderId: v.id("users"),
    content: v.string(),
    deleted: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_conversation", ["conversationId", "createdAt"])
    .index("by_conversation_created", ["conversationId"]),

  messageReactions: defineTable({
    messageId: v.id("messages"),
    userId: v.id("users"),
    emoji: v.string(),
  })
    .index("by_message", ["messageId"])
    .index("by_message_user_emoji", ["messageId", "userId", "emoji"]),

  presence: defineTable({
    userId: v.id("users"),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  typing: defineTable({
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    updatedAt: v.number(),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_conversation_user", ["conversationId", "userId"]),

  readState: defineTable({
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    lastReadAt: v.number(),
  }).index("by_conversation_user", ["conversationId", "userId"]),
});
