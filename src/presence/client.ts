import { ConvexClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const count = makeFunctionReference<'query', Record<string, never>, number>('presence:count');
const heartbeat = makeFunctionReference<'mutation', { sessionId: string }, null>('presence:heartbeat');
const leave = makeFunctionReference<'mutation', { sessionId: string }, null>('presence:leave');

export function openPresence(url: string, updateCount: (total: number | null) => void) {
  const client = new ConvexClient(url);
  const unsubscribe = client.onUpdate(count, {}, updateCount, () => updateCount(null));
  return {
    heartbeat: (sessionId: string) => void client.mutation(heartbeat, { sessionId }).catch(() => {}),
    leave: (sessionId: string) => void client.mutation(leave, { sessionId }).catch(() => {}),
    close: () => {
      unsubscribe();
      void client.close();
    },
  };
}
