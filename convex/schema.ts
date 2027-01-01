import { defineSchema, defineTable, type DataModelFromSchemaDefinition } from 'convex/server';
import { v } from 'convex/values';

const schema = defineSchema({
  residentPresence: defineTable({
    sessionId: v.string(),
    expiresAt: v.number(),
  })
    .index('by_session_id', ['sessionId'])
    .index('by_expires_at', ['expiresAt']),
});

export type DataModel = DataModelFromSchemaDefinition<typeof schema>;
export default schema;
