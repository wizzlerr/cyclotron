<script lang="ts">
  // "What should I ride today?" (E11-6): one recommendation, an easier and a shorter one, and why.
  import {
    buildTimeline,
    EFFORT_SHIFTS,
    WORKOUT_TYPES,
    type Pick,
    type Reason,
    type Route,
    type Workout,
  } from '@cyclotron/core'
  import { variantLabel, workoutDescription, workoutName } from '../i18n/content'
  import { formatNumber } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { formatDuration } from '../lib/format'
  import { go } from '../nav.svelte'
  import { profile } from '../profile.svelte'
  import { today } from '../reco/today.svelte'
  import { ride } from '../ride/session.svelte'
  import { library } from '../workouts/library.svelte'
  import Icon from './Icon.svelte'
  import RoutePicker from './RoutePicker.svelte'
  import WorkoutProfile from './WorkoutProfile.svelte'

  const TIMES = [30, 45, 60, 75, 90, 120, 150]
  /** The plan's time for today joins the choices when it isn't one of them. */
  const times = $derived([...new Set([...TIMES, today.minutes])].sort((a, b) => a - b))
  /** Any time, e.g. the 23 or 51 min a watch prescribes for an easy run. */
  function setMinutes(e: Event): void {
    const m = Math.round(Number((e.currentTarget as HTMLInputElement).value))
    if (m >= 10 && m <= 360) today.chosenMinutes = m
  }

  /** A workout level typed in; empty goes back to auto. */
  function setEffort(e: Event): void {
    const el = e.currentTarget as HTMLInputElement
    const v = Number(el.value.replace(',', '.'))
    if (el.value.trim() === '') today.chosenEffort = undefined
    else if (v >= 1 && v <= 10) today.chosenEffort = { level: Math.round(v * 10) / 10 }
  }
  const effortShift = $derived(
    today.chosenEffort && 'shift' in today.chosenEffort ? today.chosenEffort.shift : undefined,
  )
  const effortLevel = $derived(
    today.chosenEffort && 'level' in today.chosenEffort ? today.chosenEffort.level : undefined,
  )
  const signedShift = (n: number): string => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n)

  $effect(() => {
    void today.refresh()
  })

  const r = $derived(today.result)
  const tr = $derived(t().reco)
  const typeName = (type: Pick['type']): string => t().common.workoutTypes[type]
  const signed = (n: number): string => {
    const v = Math.round(n) || 0 // no "-0"
    return (v > 0 ? '+' : '') + formatNumber(v)
  }

  function reasonText(reason: Reason): string | undefined {
    const w = tr.reasons
    switch (reason.code) {
      case 'readiness':
        return w.readiness(reason.readiness, signed(reason.tsb))
      case 'hardYesterday':
      case 'twoHardDays':
      case 'recentFail':
      case 'restDay':
      case 'planRest':
      case 'planEasy':
      case 'planLong':
      case 'externalPlan':
        return w[reason.code]
      case 'chosenType':
        return w.chosenType(typeName(reason.type), today.chosenEffort !== undefined)
      case 'chosenEffort':
        return 'level' in reason.effort
          ? w.chosenEffort('', formatNumber(reason.effort.level, 1))
          : w.chosenEffort(tr.efforts[EFFORT_SHIFTS.indexOf(reason.effort.shift as never)] ?? '')
      case 'planHard':
        return w.planHard(typeName(reason.type))
      case 'signal':
        return w.signal(reason.source, reason.shift)
      case 'goal':
        return w.goal(reason.goal, typeName(reason.type))
      case 'tooMuchIntensity':
      case 'roomForIntensity':
        return w[reason.code](reason.highPct)
      case 'notDoneFor':
        return w.notDoneFor(typeName(reason.type), reason.days)
      case 'weeklyDone':
        return w.weeklyDone(formatNumber(reason.hours, 1), formatNumber(reason.target))
      case 'level':
        return w.level(
          typeName(reason.type),
          formatNumber(reason.level, 1),
          formatNumber(reason.difficulty, 1),
        )
      case 'noFit':
        return undefined
    }
  }
  const reasons = $derived(
    (r?.reasons ?? []).map(reasonText).filter((s): s is string => s !== undefined),
  )

  let fillH = $state(80)

  /** Workout waiting for a route choice. */
  let picking = $state<Workout | undefined>()

  function start(w: Workout, route: Route | undefined): void {
    picking = undefined
    if (route ? ride.loadRoute(route, w) : ride.load(w)) go('ride')
  }

  const readinessClass = $derived(
    r ? { fresh: 'ok', normal: 'info', fatigued: 'warn', very_fatigued: 'bad' }[r.readiness] : '',
  )
</script>

{#snippet option(label: string, pick: Pick, big: boolean)}
  {@const w = pick.generated ?? library.find(pick.id)}
  {#if w}
    <div class="option" class:big>
      <div class="option-head">
        <span class="label"
          >{label}{#if pick.generated}<span class="badge accent made">{tr.generated.badge}</span
            >{/if}</span
        >
        <span class="meta">
          {typeName(pick.type)} · {t().common.level(formatNumber(pick.difficulty, 1))} · {formatDuration(
            pick.durationS,
          )}
        </span>
      </div>
      <div class="option-body">
        <span class="name">{workoutName(w)}</span>
        <button class:primary={big} onclick={() => (picking = w)}
          ><Icon name="play" size={14} filled />{t().common.actions.ride}</button
        >
      </div>
      {#if big && r?.variants}
        <div class="times variants" role="group" aria-label={tr.variants}>
          <span class="muted">{tr.variants}</span>
          {#each r.variants as v (v.id)}
            {@const vw = v.generated ?? library.find(v.id)}
            {#if vw}
              <button
                class="chip"
                class:on={v.id === pick.id}
                aria-pressed={v.id === pick.id}
                title={`${workoutName(vw)} · ${t().common.level(formatNumber(v.difficulty, 1))} · ${formatDuration(v.durationS)}`}
                onclick={() => (today.variantId = v.id)}>{variantLabel(vw)}</button
              >
            {/if}
          {/each}
        </div>
      {/if}
      {#if big && pick.generated}
        <p class="desc">{workoutDescription(w)}</p>
      {/if}
      {#if big}
        <!-- The profile takes the card's spare height (tall windows). -->
        <div class="fill" bind:clientHeight={fillH}>
          <div>
            <WorkoutProfile
              timeline={buildTimeline(w.steps)}
              ftpW={profile.ftpW}
              height={Math.max(56, Math.min(260, fillH - 4))}
            />
          </div>
        </div>
      {/if}
    </div>
  {/if}
{/snippet}

<section class="card today">
  <div class="head">
    <h2>{tr.today}</h2>
    {#if r}
      <span class="badge {readinessClass}">
        {tr.readiness[r.readiness]} · {tr.form(signed(r.tsb))}
      </span>
    {/if}
  </div>

  <div class="cols">
    <div class="choose">
      <div class="times" role="group" aria-label={tr.timeLabel}>
        <span class="muted">{tr.timeLabel}</span>
        {#each times as m (m)}
          <button
            class="chip"
            class:on={today.minutes === m}
            aria-pressed={today.minutes === m}
            onclick={() => (today.chosenMinutes = m)}>{tr.minutes(m)}</button
          >
        {/each}
        <input
          class="other"
          type="number"
          min="10"
          max="360"
          step="1"
          placeholder="min"
          aria-label={tr.otherMinutes}
          title={tr.otherMinutes}
          onchange={setMinutes}
        />
      </div>

      <div class="times" role="group" aria-label={tr.typeLabel}>
        <span class="muted">{tr.typeLabel}</span>
        <button
          class="chip"
          class:on={!today.chosenType}
          aria-pressed={!today.chosenType}
          onclick={() => (today.chosenType = undefined)}>{tr.typeAuto}</button
        >
        {#each WORKOUT_TYPES as type (type)}
          <button
            class="chip"
            class:on={today.chosenType === type}
            aria-pressed={today.chosenType === type}
            onclick={() => (today.chosenType = type)}>{typeName(type)}</button
          >
        {/each}
      </div>
      <p class="hint">{tr.typeHint}</p>

      <div class="times" role="group" aria-label={tr.effortLabel}>
        <span class="muted">{tr.effortLabel}</span>
        <button
          class="chip"
          class:on={today.chosenEffort === undefined}
          aria-pressed={today.chosenEffort === undefined}
          onclick={() => (today.chosenEffort = undefined)}>{tr.typeAuto}</button
        >
        {#each EFFORT_SHIFTS as shift, i (shift)}
          <button
            class="chip"
            class:on={effortShift === shift}
            aria-pressed={effortShift === shift}
            title={tr.effortShift(signedShift(shift))}
            onclick={() => (today.chosenEffort = { shift })}>{tr.efforts[i]}</button
          >
        {/each}
        <input
          class="other"
          class:on={effortLevel !== undefined}
          type="number"
          min="1"
          max="10"
          step="0.5"
          placeholder={tr.effortPlaceholder}
          aria-label={tr.otherEffort}
          title={tr.otherEffort}
          value={effortLevel ?? ''}
          onchange={setEffort}
        />
      </div>
      {#if r && reasons.length > 0}
        <h3>{tr.why}</h3>
        <ul class="why">
          {#each reasons as line (line)}<li>{line}</li>{/each}
        </ul>
      {/if}
    </div>

    <div class="picks">
      {#if today.error}
        <p class="error">{tr.failed(today.error)}</p>
      {:else if !r}
        <p class="muted">{tr.loading}</p>
      {:else}
        {#if r.rest}
          <p class="rest"><strong>{tr.restTitle}.</strong> {tr.restRide}</p>
        {/if}
        {#if r.main && today.main}
          {@render option(
            today.chosenType || today.chosenEffort !== undefined
              ? tr.chosenLabel
              : r.reasons.some((x) => x.code === 'externalPlan')
                ? tr.plannedLabel
                : tr.recommended,
            today.main,
            true,
          )}
          {#if r.easier}{@render option(tr.easier, r.easier, false)}{/if}
          {#if r.shorter}{@render option(tr.shorter, r.shorter, false)}{/if}
        {:else}
          <p class="muted">
            {today.chosenType ? tr.nothingType(typeName(today.chosenType)) : tr.nothing}
          </p>
        {/if}
      {/if}
    </div>
  </div>
</section>

{#if picking}
  {@const w = picking}
  <RoutePicker
    title={workoutName(w)}
    onpick={(route) => start(w, route)}
    oncancel={() => (picking = undefined)}
  />
{/if}

<style>
  .today {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    container-type: inline-size;
  }
  .cols {
    flex: 1;
    min-height: 0;
  }
  .picks .big {
    flex: 1;
  }
  .fill {
    flex: 1;
    min-height: 60px;
    position: relative;
  }
  .fill > div {
    position: absolute;
    inset: 0;
  }
  /* Choices and reasons beside the picks; one column when the card is narrow. */
  .cols {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    gap: 1.25rem 1.75rem;
    align-items: stretch;
  }
  .choose,
  .picks {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    min-width: 0;
  }
  .picks > p {
    margin: 0;
  }
  @container (max-width: 36rem) {
    .cols {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .head h2 {
    margin: 0;
  }
  .badge.bad {
    background: rgb(239 107 107 / 0.14);
    color: var(--error);
  }
  .times {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }
  .times .muted {
    margin-right: 0.35rem;
    font-size: 0.8rem;
  }
  .choose .times .muted {
    min-width: 5.5rem;
  }
  .other.on {
    border-color: var(--accent);
    color: var(--accent);
  }
  .other {
    width: 4.75rem;
    min-height: 2.1rem;
    border-radius: 999px;
    padding: 0 0.75rem;
    font-size: 0.8rem;
  }
  .variants .muted {
    min-width: 0;
    font-size: 0.78rem;
  }
  .hint {
    margin: -0.35rem 0 0;
    font-size: 0.78rem;
    color: var(--muted);
  }
  .option {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 0.65rem 1rem;
    border: 1px solid var(--border-strong);
    border-radius: 12px;
  }
  .option.big {
    background: var(--inset);
    padding: 1.1rem 1.25rem;
    gap: 0.75rem;
  }
  .option-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-weight: 600;
  }
  .big .label {
    color: var(--accent);
  }
  .meta {
    font-variant-numeric: tabular-nums;
  }
  .option-body {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .name {
    font-weight: 600;
  }
  .big .name {
    font-family: var(--font-display);
    font-size: 1.5rem;
    letter-spacing: -0.01em;
  }
  .big .option-body button {
    min-height: 2.9rem;
    padding: 0 1.4rem;
  }
  .rest {
    margin: 0;
    padding: 0.75rem 1rem;
    border-radius: var(--radius-sm);
    background: rgb(111 208 140 / 0.08);
    color: var(--fg-2);
  }
  .made {
    letter-spacing: 0.03em;
  }
  .desc {
    margin: 0;
    font-size: 0.85rem;
    line-height: 1.5;
    color: var(--fg-2);
  }
  h3 {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin: 0.25rem 0 0;
    color: var(--muted);
  }
  .why {
    margin: 0;
    padding-left: 1.1rem;
    font-size: 0.88rem;
    line-height: 1.55;
    color: var(--fg-2);
  }
  .error {
    color: var(--error);
  }
</style>
