import {
  internalMutationGeneric,
  makeFunctionReference,
  mutationGeneric,
  queryGeneric,
  type MutationBuilder,
  type QueryBuilder,
} from 'convex/server';
import { type GenericId, type Infer, v } from 'convex/values';
import { municipalityValidator, type DataModel } from './schema';

const query = queryGeneric as QueryBuilder<DataModel, 'public'>;
const mutation = mutationGeneric as MutationBuilder<DataModel, 'public'>;
const internalMutation = internalMutationGeneric as MutationBuilder<DataModel, 'internal'>;

const PRESENCE_TTL_MS = 60_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const expirePresence = makeFunctionReference<
  'mutation',
  {
    municipalityId: Infer<typeof municipalityValidator>;
    presenceId: GenericId<'residentPresence'>;
  },
  null
>('presence:expire');

function validateSessionId(sessionId: string): void {
  if (!UUID_PATTERN.test(sessionId)) {
    throw new Error('sessionId must be a UUID');
  }
}

export const heartbeat = mutation({
  args: { municipalityId: municipalityValidator, sessionId: v.string() },
  returns: v.null(),
  handler: async (ctx, { municipalityId, sessionId }) => {
    validateSessionId(sessionId);

    const existing = await ctx.db
      .query('residentPresence')
      .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
      .unique();
    const expiresAt = Date.now() + PRESENCE_TTL_MS;

    if (existing) {
      await ctx.db.patch(existing._id, { expiresAt });
    } else {
      const presenceId = await ctx.db.insert('residentPresence', { municipalityId, sessionId, expiresAt });
      await ctx.scheduler.runAt(expiresAt, expirePresence, { municipalityId, presenceId });
    }

    return null;
  },
});

export const leave = mutation({
  args: { municipalityId: municipalityValidator, sessionId: v.string() },
  returns: v.null(),
  handler: async (ctx, { municipalityId, sessionId }) => {
    validateSessionId(sessionId);

    const existing = await ctx.db
      .query('residentPresence')
      .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    const position = await ctx.db
      .query('residentPositions')
      .withIndex('by_municipality_session', (q) => q.eq('municipalityId', municipalityId).eq('sessionId', sessionId))
      .unique();
    if (position) await ctx.db.delete(position._id);
    return null;
  },
});

export const count = query({
  args: { municipalityId: municipalityValidator },
  returns: v.number(),
  handler: async (ctx, { municipalityId }) => {
    const active = await ctx.db
      .query('residentPresence')
      .withIndex('by_municipality_expiration', (q) =>
        q.eq('municipalityId', municipalityId).gt('expiresAt', Date.now()),
      )
      .collect();
    return active.length;
  },
});

export const expire = internalMutation({
  args: { municipalityId: municipalityValidator, presenceId: v.id('residentPresence') },
  returns: v.null(),
  handler: async (ctx, { municipalityId, presenceId }) => {
    const existing = await ctx.db.get(presenceId);
    if (!existing || existing.municipalityId !== municipalityId) return null;

    if (existing.expiresAt > Date.now()) {
      await ctx.scheduler.runAt(existing.expiresAt, expirePresence, { municipalityId, presenceId });
    } else {
      await ctx.db.delete(existing._id);
    }
    return null;
  },
});
