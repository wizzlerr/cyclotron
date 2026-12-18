<script lang="ts">
  // E9-1/E9-5 + D39: rides and Garmin activities in one list, by month, with filters. Analytics are
  // on the Progress screen.
  import { sportKind, type SportKind } from '@cyclotron/core'
  import type {
    ExternalActivity,
    GarminStatus,
    RideDetail as Detail,
    StoredRide,
  } from '../../../shared/api'
  import ActivityDetail from '../components/ActivityDetail.svelte'
  import Icon from '../components/Icon.svelte'
  import RideDetail from '../components/RideDetail.svelte'
  import { formatDate, formatDateTime, formatNumber } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { formatDuration, formatHours, formatKm } from '../lib/format'
  import { isIndoorSport, paceText, SPORT_ICON, sportTint } from '../lib/sport'

  type Filter = 'all' | 'indoor' | 'cycling' | 'running' | 'other'
  const FILTERS: Filter[] = ['all', 'indoor', 'cycling', 'running', 'other']

  interface Row {
    key: string
    at: number
    kind: SportKind
    garmin: boolean
    indoor: boolean
    name: string
    sub: string
    tag?: { text: string; cls: string }
    timeS: number
    distanceM?: number
    avg?: string
    np?: number
    tss?: number
    hr?: number
    open: () => void
  }

  let rides = $state.raw<StoredRide[]>([])
  let activities = $state.raw<ExternalActivity[]>([])
  let garmin = $state<GarminStatus | undefined>()
  let loaded = $state(false)
  let detail = $state.raw<Detail | undefined>()
  let activity = $state.raw<ExternalActivity | undefined>()
  let message = $state<string | undefined>()
  let skipped = $state.raw<string[]>([])
  let importing = $state(false)
  let syncing = $state(false)
  let filter = $state<Filter>('all')
  let query = $state('')

  const h = $derived(t().history.history)

  async function reload(): Promise<void> {
    ;[rides, activities, garmin] = await Promise.all([
      window.cyclotron.rides.list(1000),
      window.cyclotron.garmin.activities(),
      window.cyclotron.garmin.status(),
    ])
    loaded = true
  }

  $effect(() => {
    void reload()
    // A sync started elsewhere (app start, every 3 h, Settings) brings new activities.
    return window.cyclotron.garmin.onSynced(() => void reload())
  })

  async function open(id: number): Promise<void> {
    detail = (await window.cyclotron.rides.detail(id)) ?? undefined
  }

  async function remove(): Promise<void> {
    if (!detail) return
    await window.cyclotron.rides.discard(detail.ride.id)
    detail = undefined
    await reload()
  }

  async function importFit(): Promise<void> {
    importing = true
    message = undefined
    skipped = []
    try {
      const r = await window.cyclotron.rides.importFit()
      if (r.imported > 0 || r.skipped.length > 0) {
        message = h.imported(r.imported)
        skipped = r.skipped
      }
      await reload()
    } catch (e) {
      message = h.importFailed(e instanceof Error ? e.message : String(e))
    } finally {
      importing = false
    }
  }

  async function sync(): Promise<void> {
    syncing = true
    try {
      garmin = await window.cyclotron.garmin.sync()
      await reload()
    } finally {
      syncing = false
    }
  }

  function rideRow(r: StoredRide): Row {
    const fromGarmin = r.source === 'garmin'
    const indoor = fromGarmin ? isIndoorSport(r.sport) : r.source === 'recorded'
    const where = r.routeId
      ? h.where.route
      : indoor
        ? h.where.indoor
        : r.source === 'import'
          ? h.kinds.cycling
          : h.where.outdoor
    const source = fromGarmin
      ? h.source.garmin
      : r.source === 'import'
        ? h.source.import
        : h.source.cyclotron
    const hit = r.totals?.targetHit
    return {
      key: `r${r.id}`,
      at: r.startedAt,
      kind: 'cycling',
      garmin: fromGarmin,
      indoor,
      name: r.workoutName,
      sub: `${source} · ${where}`,
      tag: hit !== undefined && hit >= 0.85 ? { text: h.targetHit, cls: 'ok' } : undefined,
      timeS: r.totals?.timerS ?? 0,
      distanceM: r.totals?.distanceM,
      avg: r.totals?.avgPowerW ? `${Math.round(r.totals.avgPowerW)} W` : undefined,
      np: r.totals?.npW || undefined,
      tss: r.totals?.tss,
      hr: r.totals?.avgHrBpm,
      open: () => void open(r.id),
    }
  }

  function activityRow(a: ExternalActivity): Row {
    const kind = sportKind(a.sport)
    const indoor = kind === 'cycling' && isIndoorSport(a.sport)
    const what =
      kind === 'cycling'
        ? `${indoor ? h.where.indoor : h.where.outdoor}${a.avgPowerW ? '' : ` · ${h.noPower}`}`
        : h.kinds[kind]
    return {
      key: a.id,
      at: a.startedAt,
      kind,
      garmin: true,
      indoor,
      name: a.name ?? h.kinds[kind],
      sub: `${h.source.garmin} · ${what}`,
      timeS: a.durationS,
      distanceM: a.distanceM || undefined,
      avg:
        kind === 'cycling' && a.avgPowerW
          ? `${Math.round(a.avgPowerW)} W`
          : paceText(kind, a.avgSpeed, h),
      np: kind === 'cycling' ? a.npW : undefined,
      tss: a.tss,
      hr: a.avgHr,
      open: () => (activity = a),
    }
  }

  const all = $derived(
    [...rides.map(rideRow), ...activities.map(activityRow)].sort((a, b) => b.at - a.at),
  )

  function matches(r: Row): boolean {
    switch (filter) {
      case 'all':
        return true
      case 'indoor':
        return r.kind === 'cycling' && r.indoor
      case 'cycling':
        return r.kind === 'cycling'
      case 'running':
        return r.kind === 'running'
      case 'other':
        return r.kind !== 'cycling' && r.kind !== 'running'
    }
  }

  const shown = $derived.by(() => {
    const q = query.trim().toLocaleLowerCase()
    return all.filter((r) => matches(r) && (!q || r.name.toLocaleLowerCase().includes(q)))
  })

  /** Months, newest first, with their totals. */
  const months = $derived.by(() => {
    const out: { key: string; label: string; rows: Row[] }[] = []
    for (const r of shown) {
      const d = new Date(r.at)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      let m = out.at(-1)
      if (m?.key !== key) {
        m = { key, label: formatDate(r.at, { month: 'long', year: 'numeric' }), rows: [] }
        out.push(m)
      }
      m.rows.push(r)
    }
    return out.map((m) => ({
      ...m,
      timeS: m.rows.reduce((s, r) => s + r.timeS, 0),
      km: m.rows.reduce((s, r) => s + (r.distanceM ?? 0), 0) / 1000,
      tss: Math.round(m.rows.reduce((s, r) => s + (r.tss ?? 0), 0)),
    }))
  })

  const round = (n: number | undefined): string =>
    n === undefined || n === 0 ? '–' : formatNumber(Math.round(n))
  const day = (ms: number): string =>
    formatDate(ms, { weekday: 'short', day: 'numeric', month: 'short' }) +
    `, ${new Date(ms).toTimeString().slice(0, 5)}`
</script>

{#if detail}
  <RideDetail {detail} onclose={() => (detail = undefined)} ondelete={remove} />
{:else if activity}
  <ActivityDetail {activity} onclose={() => (activity = undefined)} />
{:else}
  <header class="page-head">
    <div>
      <h1>{h.title}</h1>
      <div class="sub">
        {h.sub}{garmin?.lastSyncAt ? ` · ${h.garminSynced(formatDateTime(garmin.lastSyncAt))}` : ''}
      </div>
    </div>
    {#if garmin?.connected}
      <button onclick={sync} disabled={syncing}
        ><Icon name="refresh" size={16} />{syncing ? h.syncing : h.syncGarmin}</button
      >
    {/if}
    <button onclick={importFit} disabled={importing}
      ><Icon name="download" size={16} />{importing ? h.importing : h.importFit}</button
    >
  </header>

  {#if message}<p class="muted">{message}</p>{/if}
  {#if skipped.length > 0}
    <details class="muted">
      <summary>{h.skipped(skipped.length)}</summary>
      <ul>
        {#each skipped as s (s)}<li>{s}</li>{/each}
      </ul>
    </details>
  {/if}

  {#if loaded && all.length === 0}
    <div class="empty">
      <Icon name="clock" size={32} />
      <p>{h.empty}</p>
      <button class="primary" onclick={importFit} disabled={importing}>{h.importFit}</button>
    </div>
  {:else if loaded}
    <div class="toolbar">
      <div class="chips" role="group">
        {#each FILTERS as f (f)}
          <button
            class="chip"
            class:on={filter === f}
            aria-pressed={filter === f}
            onclick={() => (filter = f)}>{h.filters[f]}</button
          >
        {/each}
      </div>
      <label class="search">
        <Icon name="search" size={15} />
        <input type="search" placeholder={h.search} aria-label={h.search} bind:value={query} />
      </label>
    </div>

    {#if shown.length === 0}
      <p class="muted">{h.noMatch}</p>
    {/if}

    {#each months as m (m.key)}
      <div class="month">
        <h2>{m.label}</h2>
        <span><b>{m.rows.length}</b> {h.month.activities(m.rows.length)}</span>
        <span><b>{formatHours(m.timeS)}</b> {h.month.hours}</span>
        {#if m.km > 0}<span><b>{formatNumber(Math.round(m.km))}</b> km</span>{/if}
        {#if m.tss > 0}<span><b>{formatNumber(m.tss)}</b> TSS</span>{/if}
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th class="left" style="width: 36%">{h.cols.ride}</th>
              <th class="left" style="width: 14%">{h.cols.date}</th>
              <th>{h.cols.time}</th>
              <th>{h.cols.distance}</th>
              <th>{h.cols.avgW}</th>
              <th>NP</th>
              <th>TSS</th>
              <th>{h.cols.avgHr}</th>
            </tr>
          </thead>
          <tbody>
            {#each m.rows as r (r.key)}
              <!-- The name is the keyboard-accessible button; the row is just a bigger target. -->
              <tr onclick={r.open}>
                <th scope="row" class="left">
                  <div class="what">
                    <span class="ico" style:--tint={sportTint(r.kind, r.garmin)}
                      ><Icon name={SPORT_ICON[r.kind]} size={18} /></span
                    >
                    <span class="names">
                      <button class="link" onclick={(e) => (e.stopPropagation(), r.open())}
                        >{r.name}</button
                      >
                      <span class="subline"
                        >{r.sub}{#if r.tag}<span class="tag {r.tag.cls}">{r.tag.text}</span
                          >{/if}</span
                      >
                    </span>
                  </div>
                </th>
                <td class="left date">{day(r.at)}</td>
                <td>{formatDuration(r.timeS)}</td>
                <td>{r.distanceM ? formatKm(r.distanceM) : '–'}</td>
                <td class:dim={!r.avg}>{r.avg ?? '–'}</td>
                <td class:dim={!r.np}>{round(r.np)}</td>
                <td class:dim={!r.tss}>{round(r.tss)}</td>
                <td class:dim={!r.hr}>{round(r.hr)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/each}
  {/if}
{/if}

<style>
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1.25rem;
  }
  .search {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.75rem;
    min-height: 2.4rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--inset);
    color: var(--muted);
    min-width: 14rem;
  }
  .search:focus-within {
    border-color: var(--accent);
  }
  .search input {
    flex: 1;
    border: none;
    background: transparent;
    padding: 0;
    min-height: 0;
    box-shadow: none;
  }
  .month {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 1.1rem;
    margin: 1.75rem 0 0.75rem;
    font-size: 0.82rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .month:first-of-type {
    margin-top: 0;
  }
  .month h2 {
    margin: 0 0.25rem 0 0;
    color: var(--fg);
    text-transform: capitalize;
  }
  .month b {
    color: var(--fg);
    font-weight: 600;
  }
  .scroll {
    overflow-x: auto;
  }
  table {
    width: 100%;
    /* Scrolls sideways in a narrow window rather than squeezing the names. */
    min-width: 58rem;
    font-size: 0.875rem;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: clip;
  }
  th,
  td {
    padding: 0.7rem 1rem;
    text-align: right;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }
  thead th {
    background: #10161e;
    color: var(--muted);
    font-weight: 500;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  tbody tr:last-child > * {
    border-bottom: none;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover > * {
    background: #18202b;
  }
  tbody th {
    font-weight: 500;
  }
  .left {
    text-align: left;
  }
  .date {
    color: var(--fg-2);
  }
  .dim {
    color: var(--faint);
  }
  .what {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
  }
  .ico {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.1rem;
    height: 2.1rem;
    border-radius: 9px;
    color: var(--tint);
    background: color-mix(in srgb, var(--tint) 13%, transparent);
  }
  .names {
    display: flex;
    flex-direction: column;
    min-width: 0;
    white-space: normal;
  }
  .names .link {
    color: var(--fg);
    font-weight: 500;
    font-size: 0.875rem;
    text-align: left;
    justify-content: flex-start;
  }
  .subline {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .subline .ok {
    color: var(--ok);
  }
  .tag::before {
    content: ' · ';
    white-space: pre;
    color: var(--muted);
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
</style>
