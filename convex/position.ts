import {
  internalMutationGeneric,
  makeFunctionReference,
  mutationGeneric,
  queryGeneric,
  type MutationBuilder,
  type QueryBuilder,
} from 'convex/server';
import { type GenericId, v } from 'convex/values';
import { type DataModel, municipalityValidator } from './schema';

const query = queryGeneric as QueryBuilder<DataModel, 'public'>;
const mutation = mutationGeneric as MutationBuilder<DataModel, 'public'>;
const internalMutation = internalMutationGeneric as MutationBuilder<DataModel, 'internal'>;
const POSITION_TTL_MS = 15_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateSessionId(sessionId: string): void {
  if (!UUID_PATTERN.test(sessionId)) throw new Error('sessionId must be a UUID');
}

const expirePosition = makeFunctionReference<'mutation', { positionId: GenericId<'residentPositions'> }, null>(
  'position:expire',
);

export const publish = mutation({
  args: { municipalityId: municipalityValidator, sessionId: v.string(), x: v.number(), z: v.number() },
  returns: v.null(),
  handler: async (ctx, { municipalityId, sessionId, x, z }) => {
    validateSessionId(sessionId);
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 100_000 || Math.abs(z) > 100_000) {
      throw new Error('Position is outside supported bounds');
    }
    const now = Date.now();
    const presence = await ctx.db
      .query('residentPresence')
      .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
      .unique();
    if (!presence || presence.expiresAt <= now) return null;
    const existing = await ctx.db
      .query('residentPositions')
      .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
      .unique();
    const expiresAt = now + POSITION_TTL_MS;
    if (existing) {
      await ctx.db.patch(existing._id, { x, z, expiresAt });
    } else {
      const positionId = await ctx.db.insert('residentPositions', { municipalityId, sessionId, x, z, expiresAt });
      await ctx.scheduler.runAt(expiresAt, expirePosition, { positionId });
    }
    return null;
  },
});

export const hide = mutation({
  args: { municipalityId: municipalityValidator, sessionId: v.string() },
  returns: v.null(),
  handler: async (ctx, { municipalityId, sessionId }) => {
    validateSessionId(sessionId);
    const existing = await ctx.db
      .query('residentPositions')
      .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    return null;
  },
});

export const list = query({
  args: { municipalityId: municipalityValidator, sessionId: v.string() },
  returns: v.array(v.object({ id: v.string(), x: v.number(), z: v.number() })),
  handler: async (ctx, { municipalityId, sessionId }) => {
    validateSessionId(sessionId);
    const now = Date.now();
    const [presence, sharing] = await Promise.all([
      ctx.db
        .query('residentPresence')
        .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
        .unique(),
      ctx.db
        .query('residentPositions')
        .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
        .unique(),
    ]);
    if (!presence || presence.expiresAt <= now || !sharing || sharing.expiresAt <= now) return [];
    const positions = await ctx.db
      .query('residentPositions')
      .withIndex('by_municipality_expiration', (q) => q.eq('municipalityId', municipalityId).gt('expiresAt', now))
      .collect();
    return positions.filter((position) => position._id !== sharing._id).map(({ _id, x, z }) => ({ id: _id, x, z }));
  },
});

export const expire = internalMutation({
  args: { positionId: v.id('residentPositions') },
  returns: v.null(),
  handler: async (ctx, { positionId }) => {
    const position = await ctx.db.get(positionId);
    if (!position) return null;
    if (position.expiresAt > Date.now()) {
      await ctx.scheduler.runAt(position.expiresAt, expirePosition, { positionId });
    } else {
      await ctx.db.delete(positionId);
    }
    return null;
  },
});
