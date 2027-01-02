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
const SESSION_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VISIT_TTL_MS = 24 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const MAX_SPEED_M_PER_SECOND = 30;
const fields = {
  visits: v.number(),
  viewingTimeMs: v.number(),
  distanceM: v.number(),
  mapViews: v.number(),
  droneUses: v.number(),
  carUses: v.number(),
};

const expireVisitRef = makeFunctionReference<'mutation', { visitId: GenericId<'residentAnalyticsVisits'> }, null>(
  'analytics:expireVisit',
);

function dayKey(now: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function recentDayKeys(now: number): string[] {
  const today = dayKey(now).split('-').map(Number);
  const todayUtc = Date.UTC(today[0], today[1] - 1, today[2]);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(todayUtc - (6 - index) * DAY_MS);
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
      date.getUTCDate(),
    ).padStart(2, '0')}`;
  });
}

export const record = mutation({
  args: {
    municipalityId: municipalityValidator,
    sessionId: v.string(),
    consent: v.boolean(),
    visitDurationMs: v.number(),
    distanceM: v.number(),
    viewedMap: v.boolean(),
    usedDrone: v.boolean(),
    usedCar: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!SESSION_PATTERN.test(args.sessionId)) throw new Error('sessionId must be a UUID');
    const now = Date.now();
    const old = await ctx.db
      .query('residentAnalyticsVisits')
      .withIndex('by_municipality_session', (q) =>
        q.eq('municipalityId', args.municipalityId).eq('sessionId', args.sessionId),
      )
      .unique();
    if (!args.consent) {
      if (old) await ctx.db.delete(old._id);
      return null;
    }
    if (
      !Number.isFinite(args.visitDurationMs) ||
      args.visitDurationMs < 0 ||
      !Number.isFinite(args.distanceM) ||
      args.distanceM < 0
    ) {
      throw new Error('Analytics values must be finite and non-negative');
    }

    const day = dayKey(now);
    const activeOld = old && old.expiresAt > now ? old : null;
    const wallElapsed = activeOld ? Math.max(0, now - activeOld.updatedAt) : 0;
    const reportedDurationDelta = Math.max(0, args.visitDurationMs - (activeOld?.reportedDurationMs ?? 0));
    const reportedDistanceDelta = Math.max(0, args.distanceM - (activeOld?.reportedDistanceM ?? 0));
    const acceptedDurationDelta = Math.min(reportedDurationDelta, activeOld ? wallElapsed : 17_000);
    const acceptedDistanceDelta = Math.min(
      reportedDistanceDelta,
      (acceptedDurationDelta * MAX_SPEED_M_PER_SECOND) / 1000,
    );
    const viewedMap = Boolean(activeOld?.viewedMap || args.viewedMap);
    const usedDrone = Boolean(activeOld?.usedDrone || args.usedDrone);
    const usedCar = Boolean(activeOld?.usedCar || args.usedCar);
    const firstVisit = !activeOld;
    const deltas = {
      visits: firstVisit ? 1 : 0,
      viewingTimeMs: acceptedDurationDelta,
      distanceM: acceptedDistanceDelta,
      mapViews: viewedMap && !activeOld?.viewedMap ? 1 : 0,
      droneUses: usedDrone && !activeOld?.usedDrone ? 1 : 0,
      carUses: usedCar && !activeOld?.usedCar ? 1 : 0,
    };

    // Daily time and distance accrue on the date each update arrives; visit and
    // feature counts are attributed once to the date of the first observation.
    for (const key of [day, 'all']) {
      const aggregate = await ctx.db
        .query('residentAnalyticsDaily')
        .withIndex('by_municipality_day', (q) => q.eq('municipalityId', args.municipalityId).eq('day', key))
        .unique();
      const values = {
        visits: (aggregate?.visits ?? 0) + deltas.visits,
        viewingTimeMs: (aggregate?.viewingTimeMs ?? 0) + deltas.viewingTimeMs,
        distanceM: (aggregate?.distanceM ?? 0) + deltas.distanceM,
        mapViews: (aggregate?.mapViews ?? 0) + deltas.mapViews,
        droneUses: (aggregate?.droneUses ?? 0) + deltas.droneUses,
        carUses: (aggregate?.carUses ?? 0) + deltas.carUses,
      };
      if (aggregate) await ctx.db.patch(aggregate._id, values);
      else await ctx.db.insert('residentAnalyticsDaily', { municipalityId: args.municipalityId, day: key, ...values });
    }

    if (activeOld) {
      await ctx.db.patch(activeOld._id, {
        reportedDurationMs: Math.max(activeOld.reportedDurationMs, args.visitDurationMs),
        reportedDistanceM: Math.max(activeOld.reportedDistanceM, args.distanceM),
        viewedMap,
        usedDrone,
        usedCar,
        updatedAt: now,
        expiresAt: now + VISIT_TTL_MS,
      });
    } else {
      if (old) await ctx.db.delete(old._id);
      const visitId = await ctx.db.insert('residentAnalyticsVisits', {
        municipalityId: args.municipalityId,
        sessionId: args.sessionId,
        reportedDurationMs: args.visitDurationMs,
        reportedDistanceM: args.distanceM,
        viewedMap: args.viewedMap,
        usedDrone: args.usedDrone,
        usedCar: args.usedCar,
        updatedAt: now,
        expiresAt: now + VISIT_TTL_MS,
      });
      await ctx.scheduler.runAt(now + VISIT_TTL_MS, expireVisitRef, { visitId });
    }
    return null;
  },
});

export const summary = query({
  args: { municipalityId: municipalityValidator, days: v.literal(7) },
  returns: v.object({
    allTime: v.object(fields),
    daily: v.array(v.object({ day: v.string(), ...fields })),
  }),
  handler: async (ctx, { municipalityId }) => {
    const allTime = await ctx.db
      .query('residentAnalyticsDaily')
      .withIndex('by_municipality_day', (q) => q.eq('municipalityId', municipalityId).eq('day', 'all'))
      .unique();
    const dayKeys = recentDayKeys(Date.now());
    const floor = dayKeys[0];
    const rows = await ctx.db
      .query('residentAnalyticsDaily')
      .withIndex('by_municipality_day', (q) => q.eq('municipalityId', municipalityId).gte('day', floor))
      .collect();
    const zero = { visits: 0, viewingTimeMs: 0, distanceM: 0, mapViews: 0, droneUses: 0, carUses: 0 };
    const project = (row: typeof allTime) =>
      row
        ? {
            visits: row.visits,
            viewingTimeMs: row.viewingTimeMs,
            distanceM: row.distanceM,
            mapViews: row.mapViews,
            droneUses: row.droneUses,
            carUses: row.carUses,
          }
        : zero;
    const keyedRows = new Map(rows.filter((row) => row.day !== 'all').map((row) => [row.day, row]));
    const daily = dayKeys.map((key) => {
      return {
        day: key,
        ...project(keyedRows.get(key) ?? null),
      };
    });
    return { allTime: project(allTime), daily };
  },
});

export const expireVisit = internalMutation({
  args: { visitId: v.id('residentAnalyticsVisits') },
  returns: v.null(),
  handler: async (ctx, { visitId }) => {
    const visit = await ctx.db.get(visitId);
    if (!visit) return null;
    if (visit.expiresAt > Date.now()) {
      await ctx.scheduler.runAt(visit.expiresAt, expireVisitRef, { visitId });
    } else {
      await ctx.db.delete(visitId);
    }
    return null;
  },
});
