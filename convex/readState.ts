import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** Req 9: Mark conversation as read up to now (clears unread badge when user opens chat). */
export const markRead = mutation({
  args: {
    conversationId: v.id("conversations"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("readState")
      .withIndex("by_conversation_user", (q) =>
        q
          .eq("conversationId", args.conversationId)
          .eq("userId", args.userId)
      )
      .unique();
    if (existing)
      await ctx.db.patch(existing._id, { lastReadAt: now });
    else
      await ctx.db.insert("readState", {
        conversationId: args.conversationId,
        userId: args.userId,
        lastReadAt: now,
      });
  },
});

/** Req 9: Unread count per conversation for a user (messages after lastReadAt, not sent by user). */
export const getUnreadCounts = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const memberships = await ctx.db
      .query("conversationMembers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const counts: Record<string, number> = {};
    for (const m of memberships) {
      const state = await ctx.db
        .query("readState")
        .withIndex("by_conversation_user", (q) =>
          q
            .eq("conversationId", m.conversationId)
            .eq("userId", args.userId)
        )
        .unique();
      const lastReadAt = state?.lastReadAt ?? 0;
      const messages = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", m.conversationId)
        )
        .collect();
      const unread = messages.filter(
        (msg) => msg.createdAt > lastReadAt && msg.senderId !== args.userId
      ).length;
      counts[m.conversationId] = unread;
    }
    return counts;
  },
});
