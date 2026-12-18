import type { Segment } from '@cyclotron/core'
import { formatNumber } from '../i18n/i18n.svelte'
import { t } from '../i18n/t'

/** 75 → "1:15", 3725 → "1:02:05". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

export const formatPct = (fraction: number): string => `${Math.round(fraction * 100)} %`

/** One line for a workout step, e.g. "Ramp 50 % → 75 % · 2/3". */
export function describeSegment(seg: Segment | undefined): string {
  if (!seg) return ''
  const rep = seg.repeat ? ` · ${seg.repeat.index}/${seg.repeat.count}` : ''
  const cad = seg.cadence ? ` · ${seg.cadence} rpm` : ''
  const s = t().common.segments
  switch (seg.kind) {
    case 'steady':
      return `${s.steady} ${formatPct(seg.toPct)}${cad}${rep}`
    case 'ramp':
      return `${s.ramp} ${formatPct(seg.fromPct)} → ${formatPct(seg.toPct)}${cad}${rep}`
    case 'freeride':
      return `${s.freeride}${rep}`
    case 'maxeffort':
      return seg.effort ? s.testEffort : `${s.maxeffort}${rep}`
  }
}

/** A step's target alone: "80 %", "50 % → 80 %", or its kind when it has none ("Free ride"). */
export function segmentTarget(seg: Segment): string {
  const s = t().common.segments
  switch (seg.kind) {
    case 'steady':
      return formatPct(seg.toPct)
    case 'ramp':
      return `${formatPct(seg.fromPct)} → ${formatPct(seg.toPct)}`
    case 'freeride':
      return s.freeride
    case 'maxeffort':
      return seg.effort ? s.testEffort : s.maxeffort
  }
}

/** 12345 → "12.3 km", 850 → "0.85 km". */
export function formatKm(metres: number): string {
  const km = Math.max(0, metres) / 1000
  return `${formatNumber(km, km < 1 ? 2 : 1)} km`
}

/** Power-curve durations: 5 → "5 s", 300 → "5 min", 3600 → "60 min". */
export function durationLabel(seconds: number): string {
  return seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`
}

/** Hours and minutes: 12000 → "3:20". */
export function formatHours(seconds: number): string {
  const m = Math.round(Math.max(0, seconds) / 60)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}
