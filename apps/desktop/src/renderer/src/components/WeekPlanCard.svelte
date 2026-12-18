<script lang="ts">
  // This week's plan (E11-9): what each day is for, and what was ridden.
  import type { PlanDay } from '@cyclotron/core'
  import { formatDate } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { go } from '../nav.svelte'
  import { today } from '../reco/today.svelte'

  const tr = $derived(t().reco)
  const plan = $derived(today.plan)
  const todayDate = $derived(today.planToday?.date)

  const doneTss = (d: PlanDay): number => Math.round(d.rides.reduce((s, r) => s + r.tss, 0))

  function status(d: PlanDay): 'done' | 'missed' | 'extra' | undefined {
    if (d.rides.length > 0) return d.kind === 'rest' ? 'extra' : 'done'
    if (d.kind !== 'rest' && todayDate && d.date < todayDate) return 'missed'
    return undefined
  }
</script>

{#if plan}
  <section class="card week">
    <h2>{tr.plan.title}</h2>
    <ol class="days">
      {#each plan.days as d (d.date)}
        {@const st = status(d)}
        <li class="day {d.kind}" class:today={d.date === todayDate}>
          <span class="when">
            <b>{tr.settings.days[d.weekday]}</b>
            {formatDate(Date.parse(`${d.date}T12:00:00`), { day: 'numeric', month: 'short' })}
            {#if d.date === todayDate}<span class="tag">{tr.plan.todayTag}</span>{/if}
          </span>
          <span class="plan">
            <span class="kind">{tr.plan.kinds[d.kind]}</span>
            {#if d.kind !== 'rest'}
              {#if d.kind === 'hard' && d.type}<span class="what"
                  >{t().common.workoutTypes[d.type]}</span
                >{/if}
              <span class="muted">{tr.minutes(d.minutes)}</span>
            {/if}
          </span>
          {#if st}
            <span
              class="status {st}"
              title={st === 'missed' ? undefined : st === 'done' ? tr.plan.done : tr.plan.extra}
            >
              {st === 'missed' ? tr.plan.missed : `${st === 'extra' ? '+' : '✓'} TSS ${doneTss(d)}`}
            </span>
          {/if}
        </li>
      {/each}
    </ol>
    {#if plan.capped}<p class="muted">{tr.plan.capped}</p>{/if}
    {#if plan.defaultDays}
      <p class="muted">
        {tr.plan.defaultDays}
        <button class="link" onclick={() => go('settings', 'profile')}>{tr.plan.settings}</button>
      </p>
    {/if}
  </section>
{/if}

<style>
  .week {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
  }
  .week p {
    margin: 0.6rem 0 0;
    font-size: 0.82rem;
  }
  /* One row a day: when, what's planned, what was ridden. */
  .days {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    flex: 1;
  }
  /* Rows share a tall card's height, up to a point. */
  .day {
    flex: 1 1 auto;
    max-height: 4.25rem;
    position: relative;
    display: grid;
    grid-template-columns: 6.25rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.6rem;
    padding: 0.5rem 0.8rem 0.5rem 1rem;
    background: var(--inset);
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 0.85rem;
    overflow: hidden;
  }
  /* Day kind as a colour strip down the left. */
  .day::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 3px;
    background: var(--z-none);
  }
  .day.hard::before {
    background: var(--series-2);
  }
  .day.easy::before,
  .day.long::before {
    background: var(--series-1);
  }
  .day.rest {
    color: var(--muted);
  }
  .day.today {
    border-color: var(--accent);
    background: rgb(200 240 74 / 0.06);
  }
  .when {
    display: flex;
    gap: 0.35rem;
    align-items: baseline;
    flex-wrap: wrap;
    color: var(--fg-2);
  }
  .when b {
    color: var(--fg);
  }
  .tag {
    font-size: 0.65rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
  }
  .plan {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.5rem;
    align-items: baseline;
    min-width: 0;
  }
  .kind {
    font-weight: 600;
  }
  .what {
    color: var(--fg-2);
  }
  .status {
    font-size: 0.75rem;
    white-space: nowrap;
  }
  /* Narrow card: what was ridden goes under the plan. */
  @container (max-width: 26rem) {
    .day {
      grid-template-columns: 5.5rem minmax(0, 1fr);
      gap: 0.1rem 0.6rem;
    }
    .status {
      grid-column: 2;
    }
  }
  .status.done,
  .status.extra {
    color: var(--ok);
  }
  .status.missed {
    color: var(--faint);
    font-style: italic;
  }
</style>
