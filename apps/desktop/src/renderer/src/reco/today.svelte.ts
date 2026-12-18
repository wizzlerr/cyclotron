import {
  planDay,
  recommend,
  weekPlan,
  wellnessSignals,
  workShape,
  type RecoProfile,
  type WeekPlan,
  type Candidate,
  type DailyLoad,
  type DailyWellness,
  type Effort,
  type Recommendation,
  type RideRecord,
  type Workout,
  type WorkoutType,
} from '@cyclotron/core'
import type { RecoRide } from '../../../shared/api'
import { localToday } from '../lib/today'
import { profile } from '../profile.svelte'
import { library } from '../workouts/library.svelte'
import { planned } from '../workouts/planned.svelte'

// Today's recommendation (E11-6): ride history from main, the engine from core. Recomputed when
// the profile, the time chosen or the library changes; history is reloaded by `refresh()`.

/**
 * History the engine looks at: levels need a year (E11-14: a winter of Zwift workouts still says
 * something in autumn, with decay capped), everything else 4 weeks.
 */
const HISTORY_DAYS = 365
/** Resting HR needs a couple of weeks of baseline. */
const WELLNESS_DAYS = 21

class Today {
  /** Time the rider picked on the Today card; until then, the plan's time for today. */
  chosenMinutes = $state<number | undefined>()
  /** Type the rider picked (e.g. what the watch suggests instead of a run); undefined = auto. */
  chosenType = $state<WorkoutType | undefined>()
  /** Effort the rider picked (a step from their level, or a level); undefined = level and form. */
  chosenEffort = $state<Effort | undefined>()
  /** Variant of the main pick the rider switched to (id); ignored once it's no longer offered. */
  variantId = $state<string | undefined>()
  error = $state<string | undefined>()
  private history = $state.raw<{
    rides: RecoRide[]
    load: DailyLoad[]
    wellness: DailyWellness[]
    date: string
    weekday: number
  }>()

  private records = $derived(this.history?.rides.map(toRecord) ?? [])

  /** This week's plan (E11-9). */
  plan = $derived.by((): WeekPlan | undefined => {
    const h = this.history
    if (!h) return undefined
    const load = h.load.find((d) => d.date === h.date) ?? h.load.at(-1)
    return weekPlan({
      today: h.date,
      weekday: h.weekday,
      profile: this.profile,
      ctl: load?.ctl ?? 0,
      rides: this.records,
    })
  })

  /** Today in the plan. */
  planToday = $derived(
    this.plan && this.history ? planDay(this.plan, this.history.date) : undefined,
  )

  /** Time for today's ride. */
  get minutes(): number {
    const planned = this.planToday?.minutes
    return this.chosenMinutes ?? (planned || profile.minutesPerRide)
  }

  /** Today's ride planned on intervals.icu, unless it's ridden already (E18-4). */
  private planned = $derived.by((): Candidate | undefined => {
    const date = this.history?.date
    const p = planned.rides.find((r) => r.date === date && !r.done)
    return p && candidate(p.workout)
  })

  result = $derived.by((): Recommendation | undefined => {
    const h = this.history
    if (!h) return undefined
    const candidates: Candidate[] = library.all.map(candidate)
    return recommend({
      today: h.date,
      weekday: h.weekday,
      profile: this.profile,
      minutes: this.minutes,
      load: h.load,
      rides: this.records,
      candidates,
      planDay: this.planToday,
      planned: this.planned,
      type: this.chosenType,
      effort: this.chosenEffort,
      // Garmin and intervals.icu wellness (E12-6, E18-4): silent unless the data looks complete.
      signals: wellnessSignals(h.wellness, h.date),
    })
  })

  /** The main pick, or the variant of it the rider chose. */
  main = $derived(this.result?.variants?.find((v) => v.id === this.variantId) ?? this.result?.main)

  private get profile(): RecoProfile {
    return { goal: profile.goal, weeklyHours: profile.weeklyHours, rideDays: profile.rideDays }
  }

  async refresh(): Promise<void> {
    try {
      await library.load()
      const [rides, load, wellness] = await Promise.all([
        window.cyclotron.analytics.recoRides(HISTORY_DAYS),
        window.cyclotron.analytics.load(),
        window.cyclotron.analytics.wellness(WELLNESS_DAYS),
      ])
      this.history = { rides, load, wellness, ...localToday() }
      this.error = undefined
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    }
  }
}

function candidate(w: Workout): Candidate {
  const m = library.meta(w)
  return {
    id: w.id,
    type: m.type,
    difficulty: m.difficulty,
    durationS: m.durationS,
    shape: workShape(w),
  }
}

/** Adds what the engine needs from the workout the ride followed (type, difficulty, plan). */
function toRecord(r: RecoRide): RideRecord {
  if (r.external) {
    return {
      date: r.date,
      tss: r.tss,
      intensity: r.intensity,
      durationS: r.timerS,
      zoneS: r.zoneS,
      external: true,
    }
  }
  const workout = r.workoutId ? library.find(r.workoutId) : undefined
  const meta = workout && library.meta(workout)
  return {
    date: r.date,
    workoutId: r.workoutId,
    // A free, route or imported ride counts by what it was (E11-14).
    type: meta?.type ?? r.workType,
    difficulty: meta?.difficulty ?? r.workDifficulty,
    tss: r.tss,
    intensity: r.intensity,
    durationS: r.timerS,
    zoneS: r.zoneS,
    feedback: r.feedback,
    targetHit: r.targetHit,
    completed: meta && meta.durationS > 0 ? r.timerS / meta.durationS : undefined,
  }
}

export const today = new Today()

// Fresh Garmin data (E12-5) changes the load, readiness and plan.
window.cyclotron.garmin.onSynced(() => void today.refresh())
// intervals.icu: new planned rides, wellness and FTP (E18-4).
window.cyclotron.intervals.onSynced(() => {
  void planned.refresh('none')
  void today.refresh()
})
