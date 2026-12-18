<script lang="ts">
  import PlannedCard from '../components/PlannedCard.svelte'
  import TodayCard from '../components/TodayCard.svelte'
  import WeekPlanCard from '../components/WeekPlanCard.svelte'
  import { devices } from '../devices/devices.svelte'
  import { go } from '../nav.svelte'
  import Icon from '../components/Icon.svelte'
  import { formatDate, formatDateTime, formatNumber } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { formatHours } from '../lib/format'
  import { profile } from '../profile.svelte'
  import { today } from '../reco/today.svelte'
  import { recovery } from '../ride/recovery.svelte'

  const h = $derived(t().app.home)
  const tr = $derived(t().reco)

  // The week strip comes from the plan (this app's rides, Monday to Sunday) and today's readiness.
  const plan = $derived(today.plan)
  const weekRides = $derived(plan ? plan.days.flatMap((d) => d.rides) : [])
  const weekS = $derived(weekRides.reduce((s, r) => s + r.durationS, 0))
  const weekTss = $derived(Math.round(weekRides.reduce((s, r) => s + r.tss, 0)))
  const loadShare = $derived(
    plan && plan.plannedTss > 0 ? Math.min(1, weekTss / plan.plannedTss) : 0,
  )
  const reco = $derived(today.result)
  const tsb = $derived(reco ? Math.round(reco.tsb) || 0 : undefined)
  const restToday = $derived(today.planToday?.kind === 'rest')

  // Wide windows show Home as one screen, laid out as on a 1080p window: bigger windows (4K)
  // zoom it up, and a window too short for it (a 13" MacBook) zooms it down until it fits.
  let homeEl: HTMLDivElement | undefined = $state()
  const BASE_W = 1920
  const BASE_H = 1010
  const MIN_ZOOM = 0.75
  const MAX_ZOOM = 2
  function fit(): void {
    const el = homeEl
    if (!el) return
    el.style.setProperty('--z', '1')
    if (window.innerWidth <= 1100) return
    const up = Math.min(
      MAX_ZOOM,
      Math.max(1, Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H)),
    )
    // The largest zoom that fits (a zoomed-out page is wider, so its chips wrap less).
    const fits = (z: number): boolean => {
      el.style.setProperty('--z', String(z))
      for (const p of el.querySelectorAll<HTMLElement>('.side, .board > .today'))
        if (p.scrollHeight - p.clientHeight > 1) return false
      return true
    }
    if (fits(up)) return
    let lo = MIN_ZOOM
    let hi = up
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2
      if (fits(mid)) lo = mid
      else hi = mid
    }
    fits(lo)
  }
  $effect(() => {
    const el = homeEl
    if (!el?.parentElement) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const later = (): void => {
      clearTimeout(timer)
      timer = setTimeout(fit, 30)
    }
    const size = new ResizeObserver(later)
    size.observe(el.parentElement)
    window.addEventListener('resize', later)
    // New picks, a sync or a dismissed card change what has to fit.
    const content = new MutationObserver(later)
    content.observe(el, { childList: true, subtree: true, characterData: true })
    later()
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', later)
      size.disconnect()
      content.disconnect()
    }
  })
</script>

<div class="home" bind:this={homeEl}>
  <header class="page-head">
    <div>
      <div class="eyebrow">
        {formatDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}
      </div>
      <h1>{restToday ? h.headlineRest : h.headline}</h1>
    </div>
    {#if devices.trainer}
      <button onclick={() => go('workouts')}>{h.ftpTest}</button>
      <button onclick={() => go('workouts')}>{h.workouts}</button>
      <button class="primary" onclick={() => go('ride')}
        ><Icon name="play" size={15} filled />{h.freeRide}</button
      >
    {:else}
      <span class="muted hint">{h.connectFirst}</span>
      <button class="primary" onclick={() => go('settings', 'devices')}
        ><Icon name="bluetooth" size={16} />{h.connectTrainer}</button
      >
    {/if}
  </header>

  <section class="stats" aria-label={h.stats.week}>
    <div class="stat">
      <div class="label">{h.stats.week}</div>
      <div class="value">{formatHours(weekS)}<small>h</small></div>
      <div class="note">{h.stats.rides(weekRides.length)}</div>
    </div>
    <div class="stat">
      <div class="label">{h.stats.load}</div>
      <div class="value">
        {formatNumber(weekTss)}<small
          >{plan && plan.plannedTss > 0
            ? h.stats.ofPlanned(plan.plannedTss)
            : h.stats.noPlan}</small
        >
      </div>
      {#if plan && plan.plannedTss > 0}
        <div class="bar" role="presentation"><span style:width="{loadShare * 100}%"></span></div>
      {/if}
    </div>
    <div class="stat">
      <div class="label">{h.stats.form}</div>
      <div class="value">{tsb === undefined ? '–' : (tsb > 0 ? '+' : '') + formatNumber(tsb)}</div>
      <div class="note">{reco ? tr.readiness[reco.readiness] : ''}</div>
    </div>
    <div class="stat">
      <div class="label">{h.stats.ftp}</div>
      <div class="value">{formatNumber(profile.ftpW)}<small>W</small></div>
      <div class="note">
        {profile.weightKg
          ? h.stats.perKg(formatNumber(profile.ftpW / profile.weightKg, 1))
          : h.stats.setWeight}
      </div>
    </div>
  </section>

  {#if recovery.found}
    <section class="card banner">
      <div>
        <h2>{h.unfinishedTitle}</h2>
        <p>
          {h.unfinished(
            recovery.found.ride.workoutName,
            formatDateTime(recovery.found.ride.startedAt),
            recovery.found.samples.length,
          )}
        </p>
      </div>
      <div class="actions">
        <button
          class="primary"
          onclick={async () => {
            if (await recovery.continue()) go('ride')
          }}
          disabled={recovery.busy}>{h.continueRide}</button
        >
        <button onclick={() => recovery.save()} disabled={recovery.busy}>{h.saveRide}</button>
        <button onclick={() => recovery.discard()} disabled={recovery.busy}>{h.discard}</button>
      </div>
    </section>
  {/if}
  {#if recovery.message}<p class="muted message">{recovery.message}</p>{/if}

  <!-- One screen, no scrolling: today's pick on the left, the plans on the right. -->
  <div class="board">
    <TodayCard />
    <div class="side">
      <PlannedCard />
      <WeekPlanCard />
    </div>
  </div>
</div>

<style>
  /* The page is exactly the window: the board takes what the header and stats leave. */
  .home {
    zoom: var(--z, 1);
    height: 100%; /* resolved inside the zoom: the window's height in zoomed px */
    display: flex;
    flex-direction: column;
  }
  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem 1.5rem;
    margin: 0 0 1.25rem;
    max-width: none;
    padding: 0.9rem 1.5rem;
  }
  .banner h2 {
    margin: 0 0 0.2rem;
    font-size: 1rem;
  }
  .banner p {
    margin: 0;
    font-size: 0.88rem;
    color: var(--fg-2);
  }
  .message {
    margin: 0 0 1rem;
  }
  @media (max-height: 960px) {
    .home :global(.page-head),
    .home :global(.stats) {
      margin-bottom: 1rem;
    }
    .home :global(.stat) {
      padding: 0.75rem 1.1rem;
    }
    .home :global(.stat .value) {
      font-size: 1.55rem;
      margin-top: 0.25rem;
    }
  }
  .board {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(18rem, 0.85fr);
    gap: 1.25rem;
    align-items: stretch;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }
  .board > :global(.today) {
    overflow: auto;
  }
  .board :global(.card) {
    margin: 0;
    max-width: none;
  }
  .side > :global(.card:last-child) {
    flex: 1;
  }
  /* Narrow windows: one column, and the page scrolls. */
  @media (max-width: 1100px) {
    .home {
      height: auto;
      zoom: 1;
    }
    .board {
      grid-template-columns: minmax(0, 1fr);
    }
    .side,
    .board > :global(.today) {
      overflow: visible;
    }
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .hint {
    font-size: 0.85rem;
    align-self: center;
  }
  .bar {
    height: 6px;
    border-radius: 3px;
    background: var(--grid);
    margin-top: 0.7rem;
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--accent);
  }
</style>
