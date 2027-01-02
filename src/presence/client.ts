import { ConvexClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';
import type { SharedPosition, SharedPose } from './positions';

type MunicipalityArgs = { municipalityId: string };
type SessionArgs = MunicipalityArgs & { sessionId: string };
const count = makeFunctionReference<'query', MunicipalityArgs, number>('presence:count');
const heartbeat = makeFunctionReference<'mutation', SessionArgs, null>('presence:heartbeat');
const leave = makeFunctionReference<'mutation', SessionArgs, null>('presence:leave');
const publish = makeFunctionReference<'mutation', SessionArgs & { x: number; z: number; pose: SharedPose }, null>(
  'position:publish',
);
const hide = makeFunctionReference<'mutation', SessionArgs, null>('position:hide');
const positions = makeFunctionReference<'query', SessionArgs, SharedPosition[]>('position:list');

type AnalyticsSample = {
  sessionId: string;
  consent: boolean;
  visitDurationMs: number;
  distanceM: number;
  viewedMap: boolean;
  usedDrone: boolean;
  usedCar: boolean;
};
type AnalyticsTotals = {
  visits: number;
  viewingTimeMs: number;
  distanceM: number;
  mapViews: number;
  droneUses: number;
  carUses: number;
};
export type AnalyticsSummary = { allTime: AnalyticsTotals; daily: Array<AnalyticsTotals & { day: string }> };
const record = makeFunctionReference<'mutation', MunicipalityArgs & AnalyticsSample, null>('analytics:record');
const summary = makeFunctionReference<'query', MunicipalityArgs & { days: number }, AnalyticsSummary>(
  'analytics:summary',
);

export function openPresence(url: string, municipalityId: string, updateCount: (total: number | null) => void) {
  const client = new ConvexClient(url);
  const unsubscribe = client.onUpdate(count, { municipalityId }, updateCount, () => updateCount(null));
  const onConnectionChange = (onChange: (connected: boolean) => void) => {
    let connected = client.connectionState().isWebSocketConnected;
    return client.subscribeToConnectionState((state) => {
      if (state.isWebSocketConnected === connected) return;
      connected = state.isWebSocketConnected;
      onChange(connected);
    });
  };
  return {
    onConnectionChange,
    heartbeat: (sessionId: string) => void client.mutation(heartbeat, { municipalityId, sessionId }).catch(() => {}),
    leave: (sessionId: string) => void client.mutation(leave, { municipalityId, sessionId }).catch(() => {}),
    publishPosition: (sessionId: string, x: number, z: number, pose: SharedPose) => {
      if (client.connectionState().isWebSocketConnected)
        void client.mutation(publish, { municipalityId, sessionId, x, z, pose }).catch(() => {});
    },
    hidePosition: (sessionId: string) => void client.mutation(hide, { municipalityId, sessionId }).catch(() => {}),
    subscribePositions: (sessionId: string, update: (positions: SharedPosition[]) => void) => {
      const stopPositions = client.onUpdate(positions, { municipalityId, sessionId }, update, () => update([]));
      const stopConnection = onConnectionChange((connected) => {
        if (!connected) update([]);
      });
      return () => {
        stopPositions();
        stopConnection();
      };
    },
    recordAnalytics: (sample: AnalyticsSample) => {
      if (client.connectionState().isWebSocketConnected)
        void client.mutation(record, { municipalityId, ...sample }).catch(() => {});
    },
    subscribeSummary: (update: (summary: AnalyticsSummary | null) => void) =>
      client.onUpdate(summary, { municipalityId, days: 7 }, update, () => update(null)),
    close: () => {
      unsubscribe();
      void client.close();
    },
  };
}
