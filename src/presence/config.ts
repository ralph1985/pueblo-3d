export type PresenceLabels = { join: string; singular: string; plural: string };
export type PresenceConfig = PresenceLabels & { municipalityId: string; url: string };

export function presenceConfig(
  municipalityId: string,
  labels: unknown,
  url: string | undefined,
): PresenceConfig | null {
  if (labels === false || labels === undefined) return null;
  if (typeof labels !== 'object' || labels === null) throw new Error('presencia: se esperaban textos');
  const { join, singular, plural } = labels as Partial<PresenceLabels>;
  if (
    typeof join !== 'string' ||
    !join.trim() ||
    typeof singular !== 'string' ||
    !singular.trim() ||
    typeof plural !== 'string' ||
    !plural.trim()
  )
    throw new Error('presencia: faltan los textos join, singular o plural');
  if (!url) return null;
  if (url === '/') return { municipalityId, join, singular, plural, url };
  const endpoint = new URL(url);
  if (endpoint.href !== `${endpoint.origin}/`) throw new Error('VITE_PRESENCE_CONVEX_URL debe indicar un origen');
  if (
    endpoint.protocol !== 'https:' &&
    !(endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname))
  ) {
    throw new Error('VITE_PRESENCE_CONVEX_URL debe usar HTTPS fuera de localhost');
  }
  return { municipalityId, join, singular, plural, url: endpoint.href.replace(/\/$/, '') };
}
