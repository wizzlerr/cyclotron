<script lang="ts">
  // A Garmin activity that isn't a ride here (D39): a run, a walk, a gym session, or a ride whose
  // FIT file Garmin didn't give. Its summary, and a link to the full activity on Garmin Connect.
  import { sportKind } from '@cyclotron/core'
  import type { ExternalActivity } from '../../../shared/api'
  import { formatDateTime, formatNumber } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { formatDuration, formatKm } from '../lib/format'
  import { paceText, SPORT_ICON, sportTint } from '../lib/sport'
  import Icon from './Icon.svelte'

  let { activity: a, onclose }: { activity: ExternalActivity; onclose: () => void } = $props()

  const h = $derived(t().history)
  const s = $derived(h.activity.stats)
  const kind = $derived(sportKind(a.sport))
  const pace = $derived(paceText(kind, a.avgSpeed, h.history))
  const garminUrl = $derived(
    `https://connect.garmin.com/modern/activity/${a.id.replace(/^garmin:/, '')}`,
  )
  const round = (n: number): string => formatNumber(Math.round(n))

  // Power zones when Garmin had power, else heart-rate zones 1–5 (main/garmin.ts).
  const zones = $derived(a.zoneS ?? [])
  const powerZones = $derived(zones.slice(5).some((x) => x > 0) || (a.avgPowerW ?? 0) > 0)
  const shownZones = $derived(powerZones ? zones : zones.slice(0, 5))
  const zoneMax = $derived(Math.max(1, ...shownZones))
  const hrColours = ['var(--z1)', 'var(--z2)', 'var(--z3)', 'var(--z4)', 'var(--z6)']
  const zoneColour = (i: number): string => (powerZones ? `var(--z${i + 1})` : hrColours[i]!)

  const tiles = $derived(
    [
      { label: s.time, value: formatDuration(a.durationS) },
      a.distanceM ? { label: s.distance, value: formatKm(a.distanceM) } : undefined,
      pace
        ? {
            label:
              kind === 'running' || kind === 'walking' || kind === 'swimming' ? s.pace : s.speed,
            value: pace,
          }
        : undefined,
      a.avgPowerW ? { label: s.avgPower, value: `${round(a.avgPowerW)} W` } : undefined,
      a.elevationM ? { label: s.elevation, value: `${round(a.elevationM)} m` } : undefined,
      a.avgHr
        ? { label: s.avgMaxHr, value: `${round(a.avgHr)} / ${a.maxHr ? round(a.maxHr) : '–'}` }
        : undefined,
      a.calories ? { label: s.calories, value: `${round(a.calories)} kcal` } : undefined,
      a.tss ? { label: s.load, value: `${round(a.tss)} TSS` } : undefined,
    ].filter((x): x is { label: string; value: string } => x !== undefined),
  )
</script>

<header class="page-head">
  <div class="title">
    <button class="quiet back" onclick={onclose}
      ><Icon name="back" size={16} />{h.history.title}</button
    >
    <div class="name">
      <span class="ico" style:--tint={sportTint(kind, true)}
        ><Icon name={SPORT_ICON[kind]} size={22} /></span
      >
      <div>
        <h1>{a.name ?? h.history.kinds[kind]}</h1>
        <div class="sub">{formatDateTime(a.startedAt)} · {h.activity.from}</div>
      </div>
    </div>
  </div>
  <a class="ext" href={garminUrl} target="_blank" rel="noreferrer"
    ><Icon name="link" size={15} />{h.activity.open}</a
  >
</header>

{#if kind === 'cycling'}<p class="note">{h.activity.noFit}</p>{/if}

<section class="stats">
  {#each tiles as tile (tile.label)}
    <div class="stat">
      <div class="label">{tile.label}</div>
      <div class="value">{tile.value}</div>
    </div>
  {/each}
</section>

{#if shownZones.some((x) => x > 0)}
  <section class="card zones">
    <h2>{powerZones ? h.activity.powerZones : h.activity.hrZones}</h2>
    {#each shownZones as sec, i (i)}
      <div class="zone">
        <span>{h.activity.zone(i + 1)}</span>
        <span class="track"
          ><span style:width="{(sec / zoneMax) * 100}%" style:background={zoneColour(i)}
          ></span></span
        >
        <span class="time">{formatDuration(sec)}</span>
      </div>
    {/each}
  </section>
{/if}

<style>
  .title {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .back {
    align-self: flex-start;
    margin-left: -0.75rem;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  .ico {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border-radius: 12px;
    color: var(--tint);
    background: color-mix(in srgb, var(--tint) 13%, transparent);
  }
  .ext {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }
  .note {
    color: var(--muted);
    font-size: 0.85rem;
    margin: -0.5rem 0 1.25rem;
  }
  .stat .value {
    font-size: 1.6rem;
  }
  .zones {
    max-width: 44rem;
  }
  .zone {
    display: grid;
    grid-template-columns: 6rem 1fr 4rem;
    align-items: center;
    gap: 1rem;
    padding: 0.35rem 0;
    font-size: 0.875rem;
    color: var(--fg-2);
  }
  .track {
    height: 10px;
    border-radius: 5px;
    background: var(--inset);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    border-radius: 5px;
  }
  .time {
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--fg);
  }
</style>
