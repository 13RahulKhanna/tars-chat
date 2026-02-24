import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** Req 8: Set typing state. Client calls on keypress; disappears after 2s if no update. */
const TYPING_TTL_MS = 2000;

export const setTyping = mutation({
  args: {
    conversationId: v.id("conversations"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("typing")
      .withIndex("by_conversation_user", (q) =>
        q
          .eq("conversationId", args.conversationId)
          .eq("userId", args.userId)
      )
      .unique();
    const now = Date.now();
    if (existing)
      await ctx.db.patch(existing._id, { updatedAt: now });
    else
      await ctx.db.insert("typing", {
        conversationId: args.conversationId,
        userId: args.userId,
        updatedAt: now,
      });
  },
});

/** Req 8: Who is currently typing in this conversation (updated in last 2s). */
export const getTyping = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const cutoff = Date.now() - TYPING_TTL_MS;
    const all = await ctx.db
      .query("typing")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();
    return all.filter((t) => t.updatedAt > cutoff).map((t) => t.userId);
  },
});
