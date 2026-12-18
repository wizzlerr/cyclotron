// How History shows a sport (D39): icon, tint, pace or speed.
import type { SportKind } from '@cyclotron/core'
import type { IconName } from '../components/Icon.svelte'
import { formatNumber } from '../i18n/i18n.svelte'

export const SPORT_ICON: Record<SportKind, IconName> = {
  cycling: 'bike',
  running: 'run',
  walking: 'walk',
  swimming: 'swim',
  strength: 'gym',
  other: 'activity',
}

/** Icon colour per source and sport: the app's own rides wear the accent, Garmin rides blue. */
export function sportTint(kind: SportKind, garmin: boolean): string {
  if (kind === 'cycling') return garmin ? 'var(--info)' : 'var(--accent)'
  if (kind === 'running') return 'var(--z5)'
  if (kind === 'swimming') return 'var(--z2)'
  return 'var(--fg-2)'
}

/** Garmin type keys of rides on a trainer or in a virtual world. */
export const isIndoorSport = (sport: string | undefined): boolean =>
  sport !== undefined && /indoor|virtual/.test(sport)

/** Seconds per km as "5:51". */
function minSec(s: number): string {
  const r = Math.round(s)
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`
}

/**
 * Speed the way the sport talks about it: running and walking in min/km, swimming in min/100 m,
 * anything else in km/h. `units` are the localised suffixes.
 */
export function paceText(
  kind: SportKind,
  mps: number | undefined,
  units: { perKm: string; per100m: string },
): string | undefined {
  if (!mps || mps <= 0) return undefined
  if (kind === 'running' || kind === 'walking') return `${minSec(1000 / mps)} ${units.perKm}`
  if (kind === 'swimming') return `${minSec(100 / mps)} ${units.per100m}`
  return `${formatNumber(mps * 3.6, 1)} km/h`
}
