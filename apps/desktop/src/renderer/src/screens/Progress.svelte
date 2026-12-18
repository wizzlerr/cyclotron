<script lang="ts">
  // E9-2…E9-4, E9-6, D40: totals, FTP estimate and trend, fitness/fatigue/form, training
  // calendar, power curve, records, aerobic efficiency, sports, weekly zones, levels. Everything is
  // computed on this computer from local rides and synced Garmin activities (D19).
  import { ftpVerdict, WORKOUT_TYPES } from '@cyclotron/core'
  import uPlot from 'uplot'
  import type {
    BestPower,
    DailyLoad,
    FtpEntry,
    PeriodTotals,
    ProgressOverview,
    WeekZones,
  } from '../../../shared/api'
  import Chart from '../components/Chart.svelte'
  import Icon from '../components/Icon.svelte'
  import { formatDate, formatNumber } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { axis, dateAxis, durationAxis, durationScale, line, series } from '../lib/chart'
  import { durationLabel, formatHours, formatKm } from '../lib/format'
  import { go } from '../nav.svelte'
  import { profile } from '../profile.svelte'
  import { today as reco } from '../reco/today.svelte'

  let load = $state.raw<DailyLoad[]>([])
  let curves = $state.raw<{ all: BestPower[]; d90: BestPower[]; d42: BestPower[] }>({
    all: [],
    d90: [],
    d42: [],
  })
  let weeks = $state.raw<WeekZones[]>([])
  let overview = $state.raw<ProgressOverview | undefined>()
  let ftpHistory = $state.raw<FtpEntry[]>([])
  let loaded = $state(false)
  let rangeDays = $state(90)

  $effect(() => {
    void reco.refresh()
  })

  $effect(() => {
    const a = window.cyclotron.analytics
    void Promise.all([
      a.load(),
      a.powerCurve(null),
      a.powerCurve(90),
      a.powerCurve(42),
      a.zonesByWeek(12),
      a.progress(),
      window.cyclotron.ftp.history(500),
    ]).then(([l, all, d90, d42, w, o, f]) => {
      load = l
      curves = { all, d90, d42 }
      weeks = w
      overview = o
      ftpHistory = f
      loaded = true
    })
  })

  const RANGES = [
    { days: 42, key: 'd42' },
    { days: 90, key: 'd90' },
    { days: 365, key: 'd365' },
    { days: 0, key: 'all' },
  ] as const

  const p = $derived(t().history.progress)
  const range = $derived(RANGES.find((r) => r.days === rangeDays)!.key)
  const period = $derived(overview?.totals[range])
  const estimate = $derived(overview?.estimate)
  const verdict = $derived(estimate ? ftpVerdict(estimate.ftpW, profile.ftpW) : undefined)

  /** "+12 %" change from the period before, when there was one. */
  function change(pick: (x: PeriodTotals) => number): string | undefined {
    const before = period?.before ? pick(period.before) : 0
    if (!period || before <= 0) return undefined
    const pct = Math.round(((pick(period.now) - before) / before) * 100)
    return p.totals.vsBefore(
      `${pct > 0 ? '+' : pct < 0 ? '−' : '±'}${formatNumber(Math.abs(pct))} %`,
    )
  }
  const up = (pick: (x: PeriodTotals) => number): boolean =>
    !!period?.before && pick(period.now) > pick(period.before)

  // Training calendar: the last 52 full weeks plus this one, Monday first, one cell per day.
  const CAL_STEPS = ['#1a222d', '#1f3b61', '#2560a8', '#3987e5', '#8cc0f5']
  const calStep = (tss: number): number =>
    tss <= 0 ? 0 : tss < 40 ? 1 : tss < 80 ? 2 : tss < 150 ? 3 : 4
  const isoDate = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const calendar = $derived.by(() => {
    const tss = new Map(load.map((d) => [d.date, d.tss]))
    const now = new Date()
    const monday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - ((now.getDay() + 6) % 7),
    )
    const todayIso = isoDate(now)
    return Array.from({ length: 53 }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const day = new Date(
          monday.getFullYear(),
          monday.getMonth(),
          monday.getDate() - (52 - w) * 7 + d,
        )
        const date = isoDate(day)
        const v = Math.round(tss.get(date) ?? 0)
        return { date, tss: v, future: date > todayIso, ms: day.getTime() }
      }),
    )
  })
  /** Weeks in a row (ending now) with 3+ training days, and the best such run. */
  const streak = $derived.by(() => {
    const good = calendar.map((wk) => wk.filter((d) => d.tss > 0).length >= 3)
    // This week still counts as part of the run if it isn't over yet.
    let current = 0
    for (let i = good.length - 1; i >= 0; i--) {
      if (good[i]) current++
      else if (i !== good.length - 1) break
    }
    let best = 0
    let run = 0
    for (const g of good) {
      run = g ? run + 1 : 0
      best = Math.max(best, run)
    }
    return { current, best }
  })
  const monthLabels = $derived(
    calendar.map((wk, i) => {
      const first = wk.find((d) => d.date.endsWith('-01') || (i === 0 && d === wk[0]))
      return first && i > 0 ? formatDate(first.ms, { month: 'short' }) : ''
    }),
  )
  const biggestWeek = $derived.by(() => {
    let best: { tss: number; ms: number } | undefined
    for (let i = 0; i < load.length; i++) {
      const d = load[i]!
      const dow = (new Date(`${d.date}T12:00:00`).getDay() + 6) % 7
      if (dow !== 0) continue
      const wk = load.slice(i, i + 7).reduce((s, x) => s + x.tss, 0)
      if (!best || wk > best.tss) best = { tss: wk, ms: Date.parse(`${d.date}T12:00:00`) }
    }
    return best && best.tss > 0 ? best : undefined
  })

  const watt = (_u: uPlot, v: number | null): string => (v == null ? '–' : `${Math.round(v)} W`)
  const efDay = (_u: uPlot, v: number | null): string =>
    v == null ? '–' : formatDate(v * 1000, { dateStyle: 'medium' })

  // FTP over the year: the estimate per month and the FTP setting then.
  const monthS = (month: string): number => {
    const [y, m] = month.split('-').map(Number)
    return new Date(y!, m! - 1, 15).getTime() / 1000
  }
  const settingAt = (ms: number): number =>
    ftpHistory.find((e) => e.date <= ms)?.ftpW ?? ftpHistory.at(-1)?.ftpW ?? profile.ftpW
  const ftpData = $derived<uPlot.AlignedData>([
    (overview?.ftpMonths ?? []).map((m) => monthS(m.month)),
    (overview?.ftpMonths ?? []).map((m) => m.ftpW ?? null),
    (overview?.ftpMonths ?? []).map((m, i, all) =>
      i === all.length - 1 ? profile.ftpW : settingAt(monthS(m.month) * 1000 + 15 * 86400_000),
    ),
  ])
  const monthValue = (_u: uPlot, v: number | null): string =>
    v == null ? '–' : formatDate(v * 1000, { month: 'long', year: 'numeric' })
  const ftpOptions = $derived<Options>({
    cursor: { drag: { x: false, y: false } },
    axes: [
      axis({
        values: (_u, splits) =>
          splits.map((v) => (v == null ? '' : formatDate(v * 1000, { month: 'short' }))),
      }),
      axis({ label: 'W', size: 50 }),
    ],
    scales: {
      y: {
        range: (_u, min, max) => [
          Math.floor((min - 10) / 10) * 10,
          Math.ceil((max + 10) / 10) * 10,
        ],
      },
    },
    series: [
      { label: t().history.history.cols.date, value: monthValue },
      line(p.estimateSeries, series(1), {
        value: watt,
        points: { show: true, size: 7, fill: series(1) },
        spanGaps: true,
      }),
      line(p.settingSeries, series(2), {
        value: watt,
        dash: [6, 4],
        paths: uPlot.paths.stepped?.({ align: 1 }),
      }),
    ],
  })

  // Aerobic efficiency: one point per steady ride.
  /** Points per ride and a rolling average over 5 rides, so the trend shows through the noise. */
  const efData = $derived.by<uPlot.AlignedData>(() => {
    const e = overview?.efficiency ?? []
    const avg = e.map((_, i) => {
      const win = e.slice(Math.max(0, i - 4), i + 1)
      return win.reduce((s, x) => s + x.ef, 0) / win.length
    })
    return [e.map((x) => dayS(x.date)), e.map((x) => x.ef), avg]
  })
  const efChange = $derived.by(() => {
    const e = overview?.efficiency ?? []
    if (e.length < 4) return undefined
    const n = Math.max(2, Math.floor(e.length / 4))
    const avg = (xs: typeof e): number => xs.reduce((s, x) => s + x.ef, 0) / xs.length
    const first = avg(e.slice(0, n))
    const last = avg(e.slice(-n))
    const weeksSpan = Math.max(1, Math.round((dayS(e.at(-1)!.date) - dayS(e[0]!.date)) / 604800))
    const pct = Math.round(((last - first) / first) * 100)
    return {
      pct,
      weeks: weeksSpan,
      text: `${pct > 0 ? '+' : pct < 0 ? '−' : '±'}${Math.abs(pct)} %`,
    }
  })
  const efOptions = $derived<Options>({
    cursor: { drag: { x: false, y: false } },
    axes: [
      dateAxis(),
      axis({
        label: p.efficiencyAxis,
        size: 56,
        values: (_u, sp) => sp.map((v) => (v == null ? '' : formatNumber(v, 2))),
      }),
    ],
    scales: { y: { range: (_u, min, max) => [min - 0.05, max + 0.05] } },
    series: [
      { label: t().history.history.cols.date, value: efDay },
      {
        label: p.efficiency,
        stroke: series(3),
        width: 0,
        paths: () => null,
        points: { show: true, size: 6, fill: series(3), stroke: series(3) },
        value: (_u, v) => (v == null ? '–' : formatNumber(v, 2)),
      },
      line(p.efficiencyTrend, series(1), {
        value: (_u, v) => (v == null ? '–' : formatNumber(v, 2)),
      }),
    ],
  })

  // Hours by sport per month, stacked.
  type SportKey = 'indoor' | 'outdoor' | 'running' | 'other'
  const SPORTS: { key: SportKey; color: string }[] = [
    { key: 'indoor', color: 'var(--series-1)' },
    { key: 'outdoor', color: 'var(--series-2)' },
    { key: 'running', color: 'var(--series-3)' },
    { key: 'other', color: 'var(--series-4)' },
  ]
  const sportMax = $derived(
    Math.max(
      3600,
      ...(overview?.sports ?? []).map((m) => m.indoor + m.outdoor + m.running + m.other),
    ),
  )

  /** Local midnight of a YYYY-MM-DD date, in seconds (uPlot's time unit). */
  const dayS = (date: string): number => {
    const [y, m, d] = date.split('-').map(Number)
    return new Date(y!, m! - 1, d!).getTime() / 1000
  }
  /**
   * Every day of the chosen range up to the last day, with its load where there is one. The axis
   * then always spans the range (with a few days of data it used to span years) and the daily
   * bars keep a day's width. "All" shows at least six weeks.
   */
  const shown = $derived.by(() => {
    const last = load.at(-1)
    if (!last) return []
    const byDate = new Map(load.map((d) => [d.date, d]))
    const [y, m, d] = last.date.split('-').map(Number)
    const spanDays = Math.round((dayS(last.date) - dayS(load[0]!.date)) / 86400) + 1
    const days = rangeDays > 0 ? rangeDays : Math.max(42, spanDays)
    return Array.from({ length: days }, (_, i) => {
      const day = new Date(y!, m! - 1, d! - (days - 1 - i))
      const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
      return { s: day.getTime() / 1000, load: byDate.get(date) }
    })
  })

  // Chart options are derived from t(), so the charts rebuild when the language changes.
  type Options = Omit<uPlot.Options, 'width' | 'height'>
  const dayValue = (_u: uPlot, v: number | null): string =>
    v == null ? '–' : formatDate(v * 1000, { dateStyle: 'medium' })

  const loadData = $derived<uPlot.AlignedData>([
    shown.map((d) => d.s),
    shown.map((d) => d.load?.ctl ?? null),
    shown.map((d) => d.load?.atl ?? null),
    shown.map((d) => d.load?.tsb ?? null),
  ])
  const fmt1 = (_u: uPlot, v: number | null): string => (v == null ? '–' : String(Math.round(v)))
  const loadOptions = $derived<Options>({
    cursor: { sync: { key: 'load' }, drag: { x: false, y: false } },
    axes: [dateAxis(), axis({ label: t().history.progress.loadAxis, size: 60 })],
    series: [
      { label: t().history.history.cols.date, value: dayValue },
      line(t().history.progress.fitness, series(1), { value: fmt1 }),
      line(t().history.progress.fatigue, series(2), { value: fmt1 }),
      line(t().history.progress.form, series(3), { value: fmt1 }),
    ],
  })
  const tssData = $derived<uPlot.AlignedData>([
    shown.map((d) => d.s),
    shown.map((d) => (d.load && d.load.tss > 0 ? d.load.tss : null)),
  ])
  const tssOptions = $derived<Options>({
    cursor: { sync: { key: 'load' }, drag: { x: false, y: false } },
    legend: { show: false },
    axes: [dateAxis(), axis({ label: 'TSS', size: 60 })],
    scales: { y: { range: (_u, _min, max) => [0, Math.max(50, max * 1.1)] } },
    series: [
      { label: t().history.history.cols.date, value: dayValue },
      {
        label: 'TSS',
        stroke: series(1),
        fill: series(1),
        points: { show: false },
        paths: uPlot.paths.bars?.({ size: [0.6] }),
      },
    ],
  })

  // Power curve: the three periods share the duration axis.
  const durations = $derived(curves.all.map((p) => p.durationS))
  const at = (list: BestPower[], d: number): number | null =>
    list.find((p) => p.durationS === d)?.watts ?? null
  const curveData = $derived<uPlot.AlignedData>([
    durations,
    durations.map((d) => at(curves.all, d)),
    durations.map((d) => at(curves.d90, d)),
    durations.map((d) => at(curves.d42, d)),
  ])
  const w = (_u: uPlot, v: number | null): string => (v == null ? '–' : `${Math.round(v)} W`)
  const curveOptions = $derived<Options>({
    scales: {
      x: durationScale,
      y: { range: (_u, _min, max) => [0, max * 1.1] },
    },
    axes: [
      durationAxis(durationLabel, t().history.charts.duration),
      axis({ label: t().history.charts.bestPowerAxis, size: 60 }),
    ],
    series: [
      {
        label: t().history.charts.duration,
        value: (_u, v) => (v == null ? '–' : durationLabel(v)),
      },
      line(t().history.progress.allTime, series(1), { value: w }),
      line(t().history.progress.last90, series(2), { value: w }),
      line(t().history.progress.last6w, series(3), { value: w }),
    ],
  })
  const KEY_DURATIONS = [5, 60, 300, 1200, 3600]

  // Weekly time in zones as three bands: easy Z1–2, moderate Z3–4, hard Z5–7.
  type Band = 'easy' | 'moderate' | 'hard'
  const BANDS: { key: Band; zones: number[]; color: string }[] = [
    { key: 'easy', zones: [0, 1], color: 'var(--series-1)' },
    { key: 'moderate', zones: [2, 3], color: 'var(--series-3)' },
    { key: 'hard', zones: [4, 5, 6], color: 'var(--series-2)' },
  ]
  const bandLabel = (key: Band): string => t().history.progress.bands[key]
  const weekBands = $derived(
    weeks.map((wk) => ({
      weekStart: wk.weekStart,
      bands: BANDS.map((b) => b.zones.reduce((s, z) => s + (wk.seconds[z] ?? 0), 0)),
    })),
  )
  const maxWeek = $derived(
    Math.max(3600, ...weekBands.map((wk) => wk.bands.reduce((a, b) => a + b, 0))),
  )
  const hours = (s: number): string => {
    const h = Math.floor(s / 3600)
    const m = Math.round((s % 3600) / 60)
    return h > 0 ? `${h} h ${m} min` : `${m} min`
  }
  const shortDate = (date: string): string =>
    formatDate(dayS(date) * 1000, { day: 'numeric', month: 'short' })
  const longDate = (ms: number): string => formatDate(ms, { dateStyle: 'medium' })
</script>

<header class="page-head">
  <div>
    <h1>{p.title}</h1>
    <div class="sub">{p.sub}</div>
  </div>
  <div class="chips" role="group" aria-label={p.timeRange}>
    {#each RANGES as r (r.days)}
      <button
        class="chip"
        class:on={rangeDays === r.days}
        aria-pressed={rangeDays === r.days}
        onclick={() => (rangeDays = r.days)}>{p.ranges[r.key]}</button
      >
    {/each}
  </div>
</header>

{#if loaded && load.length === 0}
  <div class="empty">
    <Icon name="trend" size={32} />
    <p>{p.empty}</p>
  </div>
{:else if loaded}
  {#if period}
    <section class="stats" aria-label={p.ranges[range]}>
      <div class="stat">
        <div class="label">{p.totals.time}</div>
        <div class="value">{formatHours(period.now.timeS)}<small>h</small></div>
        <div class="note" class:up={up((x) => x.timeS)}>{change((x) => x.timeS) ?? ''}</div>
      </div>
      <div class="stat">
        <div class="label">{p.totals.distance}</div>
        <div class="value">
          {formatNumber(Math.round(period.now.distanceM / 1000))}<small>km</small>
        </div>
        <div class="note" class:up={up((x) => x.distanceM)}>
          {change((x) => x.distanceM) ?? ''}
        </div>
      </div>
      <div class="stat">
        <div class="label">{p.totals.load}</div>
        <div class="value">{formatNumber(Math.round(period.now.tss))}<small>TSS</small></div>
        <div class="note" class:up={up((x) => x.tss)}>{change((x) => x.tss) ?? ''}</div>
      </div>
      <div class="stat">
        <div class="label">{p.totals.activities}</div>
        <div class="value">{formatNumber(period.now.rides + period.now.other)}</div>
        <div class="note">{p.totals.split(period.now.rides, period.now.other)}</div>
      </div>
      <div class="stat">
        <div class="label">{p.totals.energy}</div>
        <div class="value">{formatNumber(Math.round(period.now.kcal))}<small>kcal</small></div>
        <div class="note" class:up={up((x) => x.kcal)}>{change((x) => x.kcal) ?? ''}</div>
      </div>
    </section>
  {/if}

  <div class="row ftp-row">
    <section class="card">
      <h2>{p.ftpTrend}</h2>
      <p class="muted text">{p.ftpTrendText}</p>
      <Chart options={ftpOptions} data={ftpData} height={230} />
    </section>
    <section class="card estimate">
      <h2>{p.estimateHead}</h2>
      {#if estimate}
        <div class="big">
          <span>{formatNumber(estimate.ftpW)}</span><small>W</small>
          {#if profile.weightKg}<small class="wkg"
              >· {formatNumber(estimate.ftpW / profile.weightKg, 1)} W/kg</small
            >{/if}
        </div>
        <p class="text">
          {p.estimateFrom(
            formatNumber(estimate.watts),
            durationLabel(estimate.durationS),
            estimate.rideName,
            longDate(estimate.startedAt),
          )}
        </p>
        {#if verdict}<p class="verdict {verdict}">{p.verdict[verdict]}</p>{/if}
        <div class="actions">
          {#if verdict === 'higher'}
            <button class="primary" onclick={() => profile.setFtp(estimate!.ftpW, 'estimate')}>
              {p.useFtp(estimate.ftpW)}
            </button>
          {/if}
          {#if verdict === 'lower'}
            <button class="primary" onclick={() => go('workouts')}>{p.rampTest}</button>
          {/if}
        </div>
      {:else}
        <p class="muted text">{p.noEstimate}</p>
        <div class="actions">
          <button onclick={() => go('workouts')}>{p.rampTest}</button>
        </div>
      {/if}
    </section>
  </div>

  <section class="card wide">
    <h2>{t().history.progress.loadTitle}</h2>
    <p class="muted">{t().history.progress.loadText}</p>
    <Chart options={loadOptions} data={loadData} height={240} />
    <h3>{t().history.progress.dailyStress}</h3>
    <Chart options={tssOptions} data={tssData} height={110} />
  </section>

  <section class="card wide">
    <div class="title">
      <h2>{p.calendar}</h2>
      {#if streak.best > 0}<span class="streak"
          ><Icon name="flame" size={15} />{p.streak(streak.current, streak.best)}</span
        >{/if}
    </div>
    <p class="muted text">{p.calendarText}</p>
    <div class="cal-scroll">
      <div class="cal">
        <div class="cal-months">
          {#each monthLabels as m, i (i)}<span>{m}</span>{/each}
        </div>
        <div class="cal-days">
          {#each calendar as wk, i (i)}
            <div class="cal-week">
              {#each wk as d (d.date)}
                <span
                  class="cell"
                  class:future={d.future}
                  style:background={d.future ? 'transparent' : CAL_STEPS[calStep(d.tss)]}
                  title={d.future
                    ? undefined
                    : p.dayTip(formatDate(d.ms, { dateStyle: 'medium' }), d.tss)}
                ></span>
              {/each}
            </div>
          {/each}
        </div>
      </div>
    </div>
    <div class="cal-legend">
      {p.rest}
      {#each CAL_STEPS as c (c)}<span class="cell" style:background={c}></span>{/each}
      {p.calLegendHigh}
    </div>
  </section>

  <div class="row">
    <section class="card">
      <h2>{t().history.progress.powerCurve}</h2>
      {#if durations.length > 0}
        <Chart options={curveOptions} data={curveData} height={260} />
        <table>
          <thead>
            <tr>
              <th class="left">{t().history.progress.best}</th>
              <th>{t().history.progress.allTime}</th>
              <th class="left">{t().history.progress.ride}</th>
            </tr>
          </thead>
          <tbody>
            {#each KEY_DURATIONS as d (d)}
              {@const best = curves.all.find((p) => p.durationS === d)}
              {@const fresh =
                best && curves.d42.find((x) => x.durationS === d)?.rideId === best.rideId}
              <tr>
                <td class="left">{durationLabel(d)}</td>
                <td>{best ? `${Math.round(best.watts)} W` : '–'}</td>
                <td class="left muted">
                  {best ? `${best.rideName}, ${longDate(best.startedAt)}` : ''}
                  {#if fresh}<span class="badge accent">{p.newBest}</span>{/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      {:else}
        <p class="muted">{t().history.progress.noPower}</p>
      {/if}
    </section>

    {#if overview}
      {@const r = overview.records}
      <section class="card">
        <h2>{p.records}</h2>
        <table class="records">
          <thead>
            <tr>
              <th class="left">{p.record}</th>
              <th>{p.best}</th>
              <th class="left">{p.when}</th>
            </tr>
          </thead>
          <tbody>
            {#each [5, 60, 300, 1200] as d (d)}
              {@const best = curves.all.find((x) => x.durationS === d)}
              {#if best}
                <tr>
                  <td class="left">{durationLabel(d)}</td>
                  <td>{Math.round(best.watts)} W</td>
                  <td class="left muted">{longDate(best.startedAt)}</td>
                </tr>
              {/if}
            {/each}
            {#if r.longest}
              <tr>
                <td class="left">{p.recordNames.longest}</td>
                <td>{formatHours(r.longest.value)} h</td>
                <td class="left muted">{r.longest.name}, {longDate(r.longest.startedAt)}</td>
              </tr>
            {/if}
            {#if r.farthest}
              <tr>
                <td class="left">{p.recordNames.farthest}</td>
                <td>{formatKm(r.farthest.value)}</td>
                <td class="left muted">{r.farthest.name}, {longDate(r.farthest.startedAt)}</td>
              </tr>
            {/if}
            {#if r.biggestTss}
              <tr>
                <td class="left">{p.recordNames.biggestTss}</td>
                <td>{formatNumber(Math.round(r.biggestTss.value))} TSS</td>
                <td class="left muted">{r.biggestTss.name}, {longDate(r.biggestTss.startedAt)}</td>
              </tr>
            {/if}
            {#if r.mostClimbing}
              <tr>
                <td class="left">{p.recordNames.mostClimbing}</td>
                <td>{formatNumber(Math.round(r.mostClimbing.value))} m</td>
                <td class="left muted">
                  {r.mostClimbing.name}, {longDate(r.mostClimbing.startedAt)}
                </td>
              </tr>
            {/if}
            {#if biggestWeek}
              <tr>
                <td class="left">{p.recordNames.biggestWeek}</td>
                <td>{formatNumber(Math.round(biggestWeek.tss))} TSS</td>
                <td class="left muted">{p.weekFrom(longDate(biggestWeek.ms))}</td>
              </tr>
            {/if}
          </tbody>
        </table>
      </section>

      <section class="card">
        <h2>{p.efficiency}</h2>
        <p class="muted text">{p.efficiencyText}</p>
        {#if overview.efficiency.length > 1}
          {#if efChange}
            <div class="big small">
              <span>{formatNumber(overview.efficiency.at(-1)!.ef, 2)}</span>
              <small class:up={efChange.pct > 0}
                >{p.efficiencyChange(efChange.text, efChange.weeks)}</small
              >
            </div>
          {/if}
          <Chart options={efOptions} data={efData} height={170} />
        {:else}
          <p class="muted">{p.noEfficiency}</p>
        {/if}
        {#if overview.decoupling}
          {@const dc = overview.decoupling}
          <p class="drift">
            {p.drift(`${formatNumber(dc.value * 100, 1)} %`, dc.rideName)}
            <span class:ok={dc.value < 0.05} class:warn={dc.value >= 0.05}
              >· {dc.value < 0.05 ? p.driftGood : p.driftHigh}</span
            >
          </p>
        {/if}
      </section>

      <section class="card">
        <h2>{p.sports}</h2>
        <p class="muted text">{p.sportsText}</p>
        <ul class="legend">
          {#each SPORTS as sp (sp.key)}
            <li><span class="swatch" style:background={sp.color}></span>{p.sportNames[sp.key]}</li>
          {/each}
        </ul>
        <div class="weeks sports">
          {#each overview.sports as m (m.month)}
            {@const total = m.indoor + m.outdoor + m.running + m.other}
            <div
              class="week"
              title={`${formatDate(monthS(m.month) * 1000, { month: 'long', year: 'numeric' })}: ${SPORTS.map((sp) => `${p.sportNames[sp.key]} ${formatHours(m[sp.key])} h`).join(', ')}`}
            >
              <span class="bar-total">{total > 0 ? formatHours(total) : ''}</span>
              <div class="stack">
                {#each SPORTS as sp (sp.key)}
                  {#if m[sp.key] > 0}
                    <span style:height="{(m[sp.key] / sportMax) * 100}%" style:background={sp.color}
                    ></span>
                  {/if}
                {/each}
              </div>
              <span class="week-label"
                >{formatDate(monthS(m.month) * 1000, { month: 'short' })}</span
              >
            </div>
          {/each}
        </div>
      </section>
    {/if}

    <section class="card">
      <h2>{t().history.progress.zonesTitle}</h2>
      <ul class="legend">
        {#each BANDS as b (b.key)}
          <li><span class="swatch" style:background={b.color}></span>{bandLabel(b.key)}</li>
        {/each}
      </ul>
      <div class="weeks">
        {#each weekBands as wk, i (wk.weekStart)}
          {@const total = wk.bands.reduce((a, b) => a + b, 0)}
          <div
            class="week"
            title={t().history.progress.weekOf(
              shortDate(wk.weekStart),
              total > 0
                ? BANDS.map((b, i) => `${bandLabel(b.key)} ${hours(wk.bands[i]!)}`).join(', ')
                : t().history.progress.noRides,
            )}
          >
            <div class="stack">
              {#each BANDS as b, i (b.key)}
                {#if wk.bands[i]! > 0}
                  <span style:height="{(wk.bands[i]! / maxWeek) * 100}%" style:background={b.color}
                  ></span>
                {/if}
              {/each}
            </div>
            <!-- Every other week, ending on the current one, so labels don't collide. -->
            <span class="week-label">
              {(weekBands.length - 1 - i) % 2 === 0 ? shortDate(wk.weekStart) : ''}
            </span>
          </div>
        {/each}
      </div>
      <p class="muted">{t().history.progress.zonesText}</p>
    </section>

    {#if reco.result}
      {@const levels = reco.result.levels}
      <section class="card">
        <h2>{t().reco.levels.title}</h2>
        <ul class="levels">
          {#each WORKOUT_TYPES as type (type)}
            <li title="{t().common.workoutTypes[type]}: {formatNumber(levels[type], 1)} / 10">
              <span class="level-name">{t().common.workoutTypes[type]}</span>
              <span class="level-track">
                <span class="level-bar" style:width="{levels[type] * 10}%"></span>
              </span>
              <span class="level-value">{formatNumber(levels[type], 1)}</span>
            </li>
          {/each}
        </ul>
        <p class="muted">{t().reco.levels.hint}</p>
      </section>
    {/if}
  </div>
{/if}

<style>
  .levels {
    list-style: none;
    margin: 0 0 0.5rem;
    padding: 0;
    display: grid;
    gap: 0.4rem;
  }
  .levels li {
    display: grid;
    grid-template-columns: 8rem 1fr 2.5rem;
    align-items: center;
    gap: 0.5rem;
  }
  .level-track {
    height: 0.6rem;
    background: var(--inset);
    border-radius: 4px;
    overflow: hidden;
  }
  .level-bar {
    display: block;
    height: 100%;
    background: var(--series-1);
    border-radius: 0 4px 4px 0;
  }
  .level-value {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .wide {
    max-width: none;
  }
  .text {
    font-size: 0.85rem;
    margin: -0.25rem 0 0.75rem;
  }
  .ftp-row {
    grid-template-columns: minmax(0, 3fr) minmax(18rem, 2fr);
    margin-bottom: 1rem;
  }
  @media (max-width: 1100px) {
    .ftp-row {
      grid-template-columns: 1fr;
    }
  }
  .estimate {
    display: flex;
    flex-direction: column;
  }
  .big {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
    margin: 0.25rem 0 0.75rem;
  }
  .big span {
    font-family: var(--font-display);
    font-size: 3rem;
    font-weight: 600;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .big small {
    color: var(--muted);
    font-size: 0.95rem;
  }
  .big.small span {
    font-size: 2rem;
  }
  .big small.up {
    color: var(--ok);
  }
  .estimate .text {
    margin: 0 0 0.6rem;
    color: var(--fg-2);
    line-height: 1.5;
  }
  .verdict {
    margin: 0 0 1rem;
    font-size: 0.85rem;
    line-height: 1.5;
    padding: 0.6rem 0.8rem;
    border-radius: var(--radius-sm);
    background: var(--inset);
    color: var(--fg-2);
  }
  .verdict.higher {
    background: rgb(111 208 140 / 0.1);
    color: var(--ok);
  }
  .actions {
    margin-top: auto;
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .streak {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
    color: var(--fg-2);
  }
  .streak :global(svg) {
    color: var(--z5);
  }
  .cal-scroll {
    overflow-x: auto;
    padding-bottom: 0.25rem;
  }
  .cal {
    display: inline-flex;
    flex-direction: column;
    gap: 4px;
  }
  .cal-months,
  .cal-days {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 14px;
    gap: 3px;
  }
  .cal-months span {
    font-size: 0.68rem;
    color: var(--muted);
    white-space: nowrap;
    overflow: visible;
    height: 1em;
  }
  .cal-week {
    display: grid;
    grid-template-rows: repeat(7, 14px);
    gap: 3px;
  }
  .cell {
    display: block;
    width: 14px;
    height: 14px;
    border-radius: 3px;
  }
  .cell.future {
    outline: 1px dashed var(--border);
    outline-offset: -1px;
  }
  .cal-legend {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 0.75rem;
    font-size: 0.72rem;
    color: var(--muted);
  }
  .cal-legend .cell {
    width: 12px;
    height: 12px;
  }
  .cal-legend .cell:first-of-type {
    margin-left: 0.3rem;
  }
  .cal-legend .cell:last-of-type {
    margin-right: 0.3rem;
  }
  .records {
    width: 100%;
    margin-top: 0;
  }
  .records td {
    border-bottom: 1px solid var(--border);
    padding: 0.55rem 0.5rem;
  }
  .records tr:last-child td {
    border-bottom: none;
  }
  .badge {
    margin-left: 0.4rem;
  }
  .drift {
    font-size: 0.85rem;
    color: var(--fg-2);
    margin: 0.75rem 0 0;
  }
  .drift .ok {
    color: var(--ok);
  }
  .drift .warn {
    color: var(--warn);
  }
  .bar-total {
    font-size: 0.7rem;
    color: var(--muted);
    text-align: center;
    min-height: 1em;
    font-variant-numeric: tabular-nums;
  }
  .sports {
    height: 12rem;
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 4rem 1rem;
    text-align: center;
    color: var(--muted);
    max-width: 32rem;
    margin: 0 auto;
  }
  h3 {
    font-size: 0.9rem;
    margin: 1rem 0 0.25rem;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(28rem, 1fr));
    gap: 1rem;
  }
  .row .card {
    max-width: none;
    margin: 0;
    min-width: 0;
  }
  table {
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
    margin-top: 0.75rem;
    font-size: 0.85rem;
  }
  th,
  td {
    padding: 0.25rem 0.75rem;
    text-align: right;
  }
  th {
    color: var(--muted);
    font-weight: normal;
  }
  .left {
    text-align: left;
  }
  .legend {
    list-style: none;
    display: flex;
    gap: 1rem;
    padding: 0;
    margin: 0 0 0.75rem;
    font-size: 0.85rem;
  }
  .swatch {
    display: inline-block;
    width: 0.75rem;
    height: 0.75rem;
    border-radius: 3px;
    margin-right: 0.35rem;
    vertical-align: -1px;
  }
  .weeks {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 0.5rem;
    height: 14rem;
  }
  .week {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .stack {
    flex: 1;
    display: flex;
    flex-direction: column-reverse;
    gap: 2px;
  }
  .stack span {
    display: block;
    width: 100%;
  }
  /* Only the top of each bar is rounded (column-reverse: the last child is on top). */
  .stack span:last-child {
    border-radius: 4px 4px 0 0;
  }
  .week-label {
    font-size: 0.7rem;
    color: var(--muted);
    text-align: center;
    margin-top: 0.25rem;
    white-space: nowrap;
    min-height: 1em;
  }
</style>
