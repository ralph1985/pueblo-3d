import {
  internalMutationGeneric,
  makeFunctionReference,
  mutationGeneric,
  queryGeneric,
  type MutationBuilder,
  type QueryBuilder,
} from 'convex/server';
import { type GenericId, v } from 'convex/values';
import type { DataModel } from './schema';

const query = queryGeneric as QueryBuilder<DataModel, 'public'>;
const mutation = mutationGeneric as MutationBuilder<DataModel, 'public'>;
const internalMutation = internalMutationGeneric as MutationBuilder<DataModel, 'internal'>;

const PRESENCE_TTL_MS = 60_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const expirePresence = makeFunctionReference<'mutation', { presenceId: GenericId<'residentPresence'> }, null>(
  'presence:expire',
);

function validateSessionId(sessionId: string): void {
  if (!UUID_PATTERN.test(sessionId)) {
    throw new Error('sessionId must be a UUID');
  }
}

export const heartbeat = mutation({
  args: { sessionId: v.string() },
  returns: v.null(),
  handler: async (ctx, { sessionId }) => {
    validateSessionId(sessionId);

    const existing = await ctx.db
      .query('residentPresence')
      .withIndex('by_session_id', (q) => q.eq('sessionId', sessionId))
      .unique();
    const expiresAt = Date.now() + PRESENCE_TTL_MS;

    if (existing) {
      await ctx.db.patch(existing._id, { expiresAt });
    } else {
      const presenceId = await ctx.db.insert('residentPresence', { sessionId, expiresAt });
      await ctx.scheduler.runAt(expiresAt, expirePresence, { presenceId });
    }

    return null;
  },
});

export const leave = mutation({
  args: { sessionId: v.string() },
  returns: v.null(),
  handler: async (ctx, { sessionId }) => {
    validateSessionId(sessionId);

    const existing = await ctx.db
      .query('residentPresence')
      .withIndex('by_session_id', (q) => q.eq('sessionId', sessionId))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    return null;
  },
});

export const count = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const active = await ctx.db
      .query('residentPresence')
      .withIndex('by_expires_at', (q) => q.gt('expiresAt', Date.now()))
      .collect();
    return active.length;
  },
});

export const expire = internalMutation({
  args: { presenceId: v.id('residentPresence') },
  returns: v.null(),
  handler: async (ctx, { presenceId }) => {
    const existing = await ctx.db.get(presenceId);
    if (!existing) return null;

    if (existing.expiresAt > Date.now()) {
      await ctx.scheduler.runAt(existing.expiresAt, expirePresence, { presenceId });
    } else {
      await ctx.db.delete(existing._id);
    }
    return null;
  },
});
