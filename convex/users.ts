import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** Req 1 & 2: List all users (for search/start chat). Exclude given userId so we don't show self. */
export const list = query({
  args: { excludeUserId: v.optional(v.id("users")) },
  handler: async (ctx, args) => {
    const all = await ctx.db.query("users").collect();
    if (args.excludeUserId)
      return all.filter((u) => u._id !== args.excludeUserId);
    return all;
  },
});

/** Resolve Convex user id from Clerk id (used after auth). */
export const getByClerkId = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
  },
});

export const createUser = mutation({
  args: {
    clerkId: v.string(),
    name: v.string(),
    imageUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name,
        imageUrl: args.imageUrl,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId: args.clerkId,
      name: args.name,
      imageUrl: args.imageUrl,
    });
  },
});
