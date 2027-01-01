import { defineSchema, defineTable, type DataModelFromSchemaDefinition } from 'convex/server';
import { v } from 'convex/values';

export const municipalityValidator = v.union(v.literal('palomares'), v.literal('belmontejo'));
export const positionPoseValidator = v.object({
  mode: v.union(v.literal('walk'), v.literal('bird'), v.literal('drone'), v.literal('car')),
  height: v.number(),
  yaw: v.number(),
});

const schema = defineSchema({
  residentPresence: defineTable({
    municipalityId: municipalityValidator,
    sessionId: v.string(),
    expiresAt: v.number(),
  })
    .index('by_municipality_session', ['municipalityId', 'sessionId'])
    .index('by_municipality_expiration', ['municipalityId', 'expiresAt']),
  residentPositions: defineTable({
    municipalityId: municipalityValidator,
    sessionId: v.string(),
    x: v.number(),
    z: v.number(),
    pose: v.optional(positionPoseValidator),
    expiresAt: v.number(),
  })
    .index('by_municipality_session', ['municipalityId', 'sessionId'])
    .index('by_municipality_expiration', ['municipalityId', 'expiresAt']),
  residentAnalyticsDaily: defineTable({
    municipalityId: municipalityValidator,
    day: v.string(),
    visits: v.number(),
    viewingTimeMs: v.number(),
    distanceM: v.number(),
    mapViews: v.number(),
    droneUses: v.number(),
    carUses: v.number(),
  }).index('by_municipality_day', ['municipalityId', 'day']),
  residentAnalyticsVisits: defineTable({
    municipalityId: municipalityValidator,
    sessionId: v.string(),
    reportedDurationMs: v.number(),
    reportedDistanceM: v.number(),
    viewedMap: v.boolean(),
    usedDrone: v.boolean(),
    usedCar: v.boolean(),
    updatedAt: v.number(),
    expiresAt: v.number(),
  })
    .index('by_municipality_session', ['municipalityId', 'sessionId'])
    .index('by_municipality_expiration', ['municipalityId', 'expiresAt']),
});

export type DataModel = DataModelFromSchemaDefinition<typeof schema>;
export default schema;
