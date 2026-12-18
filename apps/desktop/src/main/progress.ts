import {
  aerobicDecoupling,
  efficiencyFactor,
  ftpFromBests,
  localDate,
  sportKind,
} from '@cyclotron/core'
import type {
  FtpEstimate,
  PeriodTotals,
  ProgressOverview,
  ProgressRange,
  ProgressRecord,
} from '../shared/api'
import { getDb } from './db'

// The Progress screen's numbers (D40), from rides here (Garmin rides included) and the Garmin
// activities that aren't rides. Read-only queries over the stored aggregates; samples are read
// only for the heart-rate drift of one ride.

const DAY_MS = 86_400_000
const ESTIMATE_DAYS = 90
const RANGE_DAYS: Record<ProgressRange, number> = { d42: 42, d90: 90, d365: 365, all: 0 }
/** Steady rides for efficiency: IF in this band, at least this long, with heart rate. */
const STEADY_IF: [number, number] = [0.5, 0.82]
const STEADY_MIN_S = 1800
const DRIFT_MIN_S = 2700

interface ExternalRow {
  id: string
  started_at: number
  utc_offset_min: number
  sport: string
  name: string | null
  duration_s: number
  distance_m: number | null
  tss: number | null
  calories: number | null
  elevation_m: number | null
}

/** Activities that aren't rides here; a Garmin ride with its FIT counts as its ride. */
function externals(from: number, to: number): ExternalRow[] {
  return getDb()
    .prepare(
      `select id, started_at, utc_offset_min, sport, name, duration_s, distance_m, tss, calories,
              elevation_m
         from external_activities where ride_id is null and started_at >= ? and started_at < ?`,
    )
    .all(from, to) as unknown as ExternalRow[]
}

function totals(from: number, to: number): PeriodTotals {
  const r = getDb()
    .prepare(
      `select count(*) as n, coalesce(sum(timer_s), 0) as t, coalesce(sum(distance_m), 0) as d,
              coalesce(sum(tss), 0) as tss, coalesce(sum(kj), 0) as kj
         from rides where status = 'finished' and started_at >= ? and started_at < ?`,
    )
    .get(from, to) as { n: number; t: number; d: number; tss: number; kj: number }
  // About 1 kcal per kJ of work on a bike (core caloriesKcal).
  const out: PeriodTotals = {
    timeS: r.t,
    distanceM: r.d,
    tss: r.tss,
    kcal: r.kj,
    rides: r.n,
    other: 0,
  }
  for (const a of externals(from, to)) {
    out.timeS += a.duration_s
    out.distanceM += a.distance_m ?? 0
    out.tss += a.tss ?? 0
    out.kcal += a.calories ?? 0
    if (sportKind(a.sport) === 'cycling') out.rides++
    else out.other++
  }
  return out
}

interface BestRow {
  durationS: number
  watts: number
  rideId: number
  startedAt: number
  rideName: string
}

function bestsBetween(from: number, to: number): BestRow[] {
  return getDb()
    .prepare(
      `select duration_s as durationS, watts, ride_id as rideId, started_at as startedAt,
              workout_name as rideName
         from (select c.duration_s, c.watts, c.ride_id, r.started_at, r.workout_name,
                      row_number() over (partition by c.duration_s order by c.watts desc) as rank
                 from ride_power_curve c join rides r on r.id = c.ride_id
                where r.status = 'finished' and r.started_at >= ? and r.started_at < ?)
        where rank = 1`,
    )
    .all(from, to) as unknown as BestRow[]
}

function estimateAt(end: number): FtpEstimate | undefined {
  const e = ftpFromBests(bestsBetween(end - ESTIMATE_DAYS * DAY_MS, end))
  if (!e) return undefined
  return {
    ftpW: e.ftpW,
    durationS: e.best.durationS,
    watts: Math.round(e.best.watts),
    rideId: e.best.rideId,
    startedAt: e.best.startedAt,
    rideName: e.best.rideName,
  }
}

/** "2026-12" for a local time. */
const monthKey = (ms: number, offsetMin: number): string => localDate(ms, offsetMin).slice(0, 7)

/** First ms of the month `back` months before the current one, local time. */
function monthStart(now: Date, back: number): number {
  return new Date(now.getFullYear(), now.getMonth() - back, 1).getTime()
}

function efficiency(now: number): ProgressOverview['efficiency'] {
  const rows = getDb()
    .prepare(
      `select started_at, utc_offset_min, np, avg_hr from rides
        where status = 'finished' and started_at >= ? and timer_s >= ? and avg_hr > 0 and np > 0
          and intensity between ? and ? order by started_at`,
    )
    .all(now - 182 * DAY_MS, STEADY_MIN_S, STEADY_IF[0], STEADY_IF[1]) as {
    started_at: number
    utc_offset_min: number
    np: number
    avg_hr: number
  }[]
  return rows.flatMap((r) => {
    const ef = efficiencyFactor(r.np, r.avg_hr)
    return ef ? [{ date: localDate(r.started_at, r.utc_offset_min), ef }] : []
  })
}

function decoupling(): ProgressOverview['decoupling'] {
  const db = getDb()
  const candidates = db
    .prepare(
      `select id, workout_name, started_at from rides
        where status = 'finished' and timer_s >= ? and avg_hr > 0 and intensity between ? and ?
        order by started_at desc limit 5`,
    )
    .all(DRIFT_MIN_S, STEADY_IF[0], STEADY_IF[1]) as {
    id: number
    workout_name: string
    started_at: number
  }[]
  const samples = db.prepare(
    'select power, hr from ride_samples where ride_id = ? and paused = 0 order by t',
  )
  for (const c of candidates) {
    const rows = samples.all(c.id) as { power: number | null; hr: number | null }[]
    const value = aerobicDecoupling(
      rows.map((r) => r.power),
      rows.map((r) => r.hr),
    )
    if (value !== undefined) return { value, rideName: c.workout_name, startedAt: c.started_at }
  }
  return undefined
}

function sports(now: Date): ProgressOverview['sports'] {
  const from = monthStart(now, 5)
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    return {
      month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      indoor: 0,
      outdoor: 0,
      running: 0,
      other: 0,
    }
  })
  const byMonth = new Map(months.map((m) => [m.month, m]))
  const rides = getDb()
    .prepare(
      `select r.started_at, r.utc_offset_min, r.timer_s, r.source, r.route_id,
              (select e.sport from external_activities e where e.ride_id = r.id limit 1) as sport,
              exists (select 1 from ride_samples s where s.ride_id = r.id and s.lat is not null)
                as gps
         from rides r where r.status = 'finished' and r.started_at >= ?`,
    )
    .all(from) as {
    started_at: number
    utc_offset_min: number
    timer_s: number | null
    source: string
    route_id: string | null
    sport: string | null
    gps: number
  }[]
  for (const r of rides) {
    const m = byMonth.get(monthKey(r.started_at, r.utc_offset_min))
    if (!m) continue
    // Route rides here have GPS too, but they're on the trainer.
    const indoor =
      r.source === 'recorded' ||
      (r.sport ? /indoor|virtual/.test(r.sport) : r.gps === 0 || r.route_id !== null)
    m[indoor ? 'indoor' : 'outdoor'] += r.timer_s ?? 0
  }
  for (const a of externals(from, Number.MAX_SAFE_INTEGER)) {
    const m = byMonth.get(monthKey(a.started_at, a.utc_offset_min))
    if (!m) continue
    const kind = sportKind(a.sport)
    const key =
      kind === 'cycling'
        ? /indoor|virtual/.test(a.sport)
          ? 'indoor'
          : 'outdoor'
        : kind === 'running'
          ? 'running'
          : 'other'
    m[key] += a.duration_s
  }
  return months
}

function records(): ProgressOverview['records'] {
  const db = getDb()
  const ride = (column: string): ProgressRecord | undefined => {
    const r = db
      .prepare(
        `select id, workout_name, started_at, ${column} as v from rides
          where status = 'finished' and ${column} > 0 order by ${column} desc limit 1`,
      )
      .get() as { id: number; workout_name: string; started_at: number; v: number } | undefined
    return r
      ? { value: r.v, name: r.workout_name, startedAt: r.started_at, rideId: r.id }
      : undefined
  }
  const cycling = externals(0, Number.MAX_SAFE_INTEGER).filter(
    (a) => sportKind(a.sport) === 'cycling',
  )
  const ext = (pick: (a: ExternalRow) => number | null): ProgressRecord | undefined => {
    let best: ExternalRow | undefined
    for (const a of cycling) if ((pick(a) ?? 0) > (best ? (pick(best) ?? 0) : 0)) best = a
    return best
      ? { value: pick(best) ?? 0, name: best.name ?? '', startedAt: best.started_at }
      : undefined
  }
  const max = (a?: ProgressRecord, b?: ProgressRecord): ProgressRecord | undefined =>
    !a ? b : !b ? a : b.value > a.value ? b : a
  return {
    longest: max(
      ride('timer_s'),
      ext((a) => a.duration_s),
    ),
    farthest: max(
      ride('distance_m'),
      ext((a) => a.distance_m),
    ),
    biggestTss: max(
      ride('tss'),
      ext((a) => a.tss),
    ),
    mostClimbing: ext((a) => a.elevation_m),
  }
}

export function progressOverview(nowMs = Date.now()): ProgressOverview {
  const now = new Date(nowMs)
  const end = nowMs + 1
  const out = {} as ProgressOverview['totals']
  for (const [range, days] of Object.entries(RANGE_DAYS) as [ProgressRange, number][]) {
    out[range] =
      days === 0
        ? { now: totals(0, end) }
        : {
            now: totals(end - days * DAY_MS, end),
            before: totals(end - 2 * days * DAY_MS, end - days * DAY_MS),
          }
  }
  const ftpMonths = Array.from({ length: 12 }, (_, i) => {
    const back = 11 - i
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1)
    // The current month is "now"; earlier months are as at their last moment.
    const at = back === 0 ? end : monthStart(now, back - 1)
    return {
      month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      ftpW: estimateAt(at)?.ftpW,
    }
  })
  return {
    totals: out,
    estimate: estimateAt(end),
    ftpMonths,
    efficiency: efficiency(nowMs),
    decoupling: decoupling(),
    sports: sports(now),
    records: records(),
  }
}
