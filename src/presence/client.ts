import { ConvexClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

type MunicipalityArgs = { municipalityId: string };
type SessionArgs = MunicipalityArgs & { sessionId: string };
const count = makeFunctionReference<'query', MunicipalityArgs, number>('presence:count');
const heartbeat = makeFunctionReference<'mutation', SessionArgs, null>('presence:heartbeat');
const leave = makeFunctionReference<'mutation', SessionArgs, null>('presence:leave');

export function openPresence(url: string, municipalityId: string, updateCount: (total: number | null) => void) {
  const client = new ConvexClient(url);
  const unsubscribe = client.onUpdate(count, { municipalityId }, updateCount, () => updateCount(null));
  return {
    heartbeat: (sessionId: string) => void client.mutation(heartbeat, { municipalityId, sessionId }).catch(() => {}),
    leave: (sessionId: string) => void client.mutation(leave, { municipalityId, sessionId }).catch(() => {}),
    close: () => {
      unsubscribe();
      void client.close();
    },
  };
}
