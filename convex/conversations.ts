import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/**
 * Req 3 & 14: List conversations for the current user.
 */
export const list = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const memberships = await ctx.db
      .query("conversationMembers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const convos = await Promise.all(
      memberships.map((m) => ctx.db.get(m.conversationId))
    );
    return (convos.filter(Boolean) ?? []) as NonNullable<(typeof convos)[0]>[];
  },
});

/** Req 3: List conversations with last message, other members, and unread count for sidebar. */
export const listWithMeta = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const memberships = await ctx.db
      .query("conversationMembers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const result: {
      conversation: Awaited<ReturnType<typeof ctx.db.get>>;
      conversationId: (typeof memberships)[0]["conversationId"];
      lastMessage: Awaited<ReturnType<typeof ctx.db.get>> | null;
      otherMemberIds: (typeof memberships)[0]["userId"][];
      unreadCount: number;
    }[] = [];
    for (const m of memberships) {
      const conv = await ctx.db.get(m.conversationId);
      if (!conv) continue;
      const members = await ctx.db
        .query("conversationMembers")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", m.conversationId)
        )
        .collect();
      const otherMemberIds = members
        .map((x) => x.userId)
        .filter((id) => id !== args.userId);
      const messages = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", m.conversationId)
        )
        .order("desc")
        .take(1);
      const lastMessage = messages[0] ?? null;
      const state = await ctx.db
        .query("readState")
        .withIndex("by_conversation_user", (q) =>
          q
            .eq("conversationId", m.conversationId)
            .eq("userId", args.userId)
        )
        .unique();
      const lastReadAt = state?.lastReadAt ?? 0;
      const allMessages = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", m.conversationId)
        )
        .collect();
      const unreadCount = allMessages.filter(
        (msg) => msg.createdAt > lastReadAt && msg.senderId !== args.userId
      ).length;
      result.push({
        conversation: conv,
        conversationId: m.conversationId,
        lastMessage,
        otherMemberIds,
        unreadCount,
      });
    }
    return result;
  },
});

export const get = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.conversationId);
  },
});

/** Req 2 & 3: Get or create a direct conversation between two users. */
export const getOrCreateDirect = mutation({
  args: {
    userId: v.id("users"),
    otherUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    if (args.userId === args.otherUserId)
      throw new Error("Cannot create conversation with yourself");
    const myMemberships = await ctx.db
      .query("conversationMembers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const m of myMemberships) {
      const conv = await ctx.db.get(m.conversationId);
      if (conv?.type !== "direct") continue;
      const members = await ctx.db
        .query("conversationMembers")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", m.conversationId)
        )
        .collect();
      if (
        members.length === 2 &&
        members.some((x) => x.userId === args.otherUserId)
      )
        return m.conversationId;
    }
    const now = Date.now();
    const conversationId = await ctx.db.insert("conversations", {
      type: "direct",
      createdAt: now,
    });
    await ctx.db.insert("conversationMembers", {
      conversationId,
      userId: args.userId,
    });
    await ctx.db.insert("conversationMembers", {
      conversationId,
      userId: args.otherUserId,
    });
    return conversationId;
  },
});

/** Req 14: Create a group conversation with a name and multiple members. */
export const createGroup = mutation({
  args: {
    name: v.string(),
    memberIds: v.array(v.id("users")),
    createdByUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const unique = [...new Set(args.memberIds)];
    if (unique.length < 2)
      throw new Error("Group must have at least 2 members");
    const now = Date.now();
    const conversationId = await ctx.db.insert("conversations", {
      type: "group",
      name: args.name,
      createdAt: now,
    });
    for (const userId of unique) {
      await ctx.db.insert("conversationMembers", {
        conversationId,
        userId,
      });
    }
    return conversationId;
  },
});

export const getMemberIds = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const members = await ctx.db
      .query("conversationMembers")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();
    return members.map((m) => m.userId);
  },
});

export const getLastMessage = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const list = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("desc")
      .take(1);
    return list[0] ?? null;
  },
});
