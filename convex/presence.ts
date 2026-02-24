import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** Req 7: Consider user "online" if heartbeat was in the last 60 seconds. */
const ONLINE_TTL_MS = 60_000;

/** Req 7: Client calls this periodically (e.g. every 30s) and on mount to stay "online". */
export const heartbeat = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("presence")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
    if (existing)
      await ctx.db.patch(existing._id, { updatedAt: now });
    else
      await ctx.db.insert("presence", { userId: args.userId, updatedAt: now });
  },
});

/** Req 7: List user IDs that are currently online (heartbeat in last 60s). */
export const listOnlineUserIds = query({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - ONLINE_TTL_MS;
    const all = await ctx.db.query("presence").collect();
    return all.filter((p) => p.updatedAt > cutoff).map((p) => p.userId);
  },
});
