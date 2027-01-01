import { defineSchema, defineTable, type DataModelFromSchemaDefinition } from 'convex/server';
import { v } from 'convex/values';

export const municipalityValidator = v.union(v.literal('palomares'), v.literal('belmontejo'));

const schema = defineSchema({
  residentPresence: defineTable({
    municipalityId: municipalityValidator,
    sessionId: v.string(),
    expiresAt: v.number(),
  })
    .index('by_municipality_session', ['municipalityId', 'sessionId'])
    .index('by_municipality_expiration', ['municipalityId', 'expiresAt']),
});

export type DataModel = DataModelFromSchemaDefinition<typeof schema>;
export default schema;
