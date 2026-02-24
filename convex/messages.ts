import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** Req 3: List messages in a conversation (real-time subscription). Ordered by createdAt. */
export const list = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("asc")
      .collect();
  },
});

/** Send a new message (Req 3). */
export const send = mutation({
  args: {
    conversationId: v.id("conversations"),
    senderId: v.id("users"),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    if (!args.content.trim()) throw new Error("Message cannot be empty");
    const now = Date.now();
    return await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      senderId: args.senderId,
      content: args.content.trim(),
      createdAt: now,
    });
  },
});

/** Req 11: Soft delete — set deleted=true; UI shows "This message was deleted". */
export const deleteMessage = mutation({
  args: {
    messageId: v.id("messages"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const msg = await ctx.db.get(args.messageId);
    if (!msg) throw new Error("Message not found");
    if (msg.senderId !== args.userId)
      throw new Error("Can only delete your own messages");
    await ctx.db.patch(args.messageId, { deleted: true, content: "" });
  },
});

/** Req 12: Add a reaction. Emoji must be one of 👍 ❤ 😂 😮 😢. Clicking again = remove. */
export const addReaction = mutation({
  args: {
    messageId: v.id("messages"),
    userId: v.id("users"),
    emoji: v.string(),
  },
  handler: async (ctx, args) => {
    const allowed = ["👍", "❤", "😂", "😮", "😢"];
    if (!allowed.includes(args.emoji)) throw new Error("Invalid emoji");
    const existing = await ctx.db
      .query("messageReactions")
      .withIndex("by_message_user_emoji", (q) =>
        q
          .eq("messageId", args.messageId)
          .eq("userId", args.userId)
          .eq("emoji", args.emoji)
      )
      .unique();
    if (existing) {
      await ctx.db.delete(existing._id);
      return;
    }
    await ctx.db.insert("messageReactions", {
      messageId: args.messageId,
      userId: args.userId,
      emoji: args.emoji,
    });
  },
});

/** Req 12: Get reactions for all messages in a conversation (for display). */
export const getReactions = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();
    const out: Record<string, { emoji: string; count: number; userIds: string[] }[]> = {};
    for (const m of messages) {
      const reactions = await ctx.db
        .query("messageReactions")
        .withIndex("by_message", (q) => q.eq("messageId", m._id))
        .collect();
      const byEmoji: Record<string, { count: number; userIds: string[] }> = {};
      for (const r of reactions) {
        if (!byEmoji[r.emoji]) byEmoji[r.emoji] = { count: 0, userIds: [] };
        byEmoji[r.emoji].count++;
        byEmoji[r.emoji].userIds.push(r.userId);
      }
      out[m._id] = Object.entries(byEmoji).map(([emoji, v]) => ({
        emoji,
        count: v.count,
        userIds: v.userIds,
      }));
    }
    return out;
  },
});
