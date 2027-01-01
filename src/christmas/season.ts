// When the Christmas decorations are up. The calendar is the town's (Europe/Madrid), not the device's.

export const CHRISTMAS_MODES = ['automatica', 'siempre', 'nunca'] as const;
export type ChristmasMode = (typeof CHRISTMAS_MODES)[number];

export const readChristmasMode = (value: unknown): ChristmasMode | undefined =>
  CHRISTMAS_MODES.find((mode) => mode === value);

const CALENDAR = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

function madridDate(ms: number) {
  const parts = CALENDAR.formatToParts(new Date(ms));
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: part('year'), month: part('month'), day: part('day') };
}

/** From December 8th to January 6th, both included. */
export function isChristmas(ms: number) {
  const { month, day } = madridDate(ms);
  return (month === 12 && day >= 8) || (month === 1 && day <= 6);
}

/** The year that starts in the current or next Christmas. */
export function wishedYear(ms: number) {
  const { year, month, day } = madridDate(ms);
  return month === 1 && day <= 6 ? year : year + 1;
}

/**
 * The year to wish if the decorations are up, or null. When measuring, the automatic mode is off: measurements
 * and captures must not depend on the day they are taken.
 */
export const christmasYear = (mode: ChristmasMode, ms: number, measuring: boolean) =>
  mode === 'siempre' || (mode === 'automatica' && !measuring && isChristmas(ms)) ? wishedYear(ms) : null;

/** Looks at the date again when the tab is shown, so that it changes without reloading. */
export function onReturn(changed: () => void) {
  document.addEventListener('visibilitychange', changed);
  return () => document.removeEventListener('visibilitychange', changed);
}
