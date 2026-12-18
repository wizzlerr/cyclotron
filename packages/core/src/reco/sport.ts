// Garmin activity type keys grouped into the few kinds the app tells apart (D39): cycling is
// brought in as rides (power curve, FTP); everything else is an entry in the history.

export type SportKind = 'cycling' | 'running' | 'walking' | 'swimming' | 'strength' | 'other'

const RUNNING = /running|trail_run|treadmill|track_run|ultra_run|obstacle/
const WALKING = /walking|hiking|mountaineering/
const SWIMMING = /swim/
const STRENGTH =
  /strength|fitness_equipment|hiit|yoga|pilates|cardio|indoor_rowing|elliptical|stair/

/** 'road_biking' → 'cycling', 'treadmill_running' → 'running', 'yoga' → 'strength'. */
export function sportKind(typeKey: string): SportKind {
  const k = typeKey.toLowerCase()
  if (/cycling|biking|bike|virtual_ride|cyclocross|bmx/.test(k)) return 'cycling'
  if (RUNNING.test(k)) return 'running'
  if (WALKING.test(k)) return 'walking'
  if (SWIMMING.test(k)) return 'swimming'
  if (STRENGTH.test(k)) return 'strength'
  return 'other'
}
