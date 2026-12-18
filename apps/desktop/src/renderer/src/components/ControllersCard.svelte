<script lang="ts">
  // Settings → Controllers: Zwift Play / Click / Ride buttons, with a live tester.
  import { devices, rememberedLabel } from '../devices/devices.svelte'
  import type { ControllerState, ZwiftController } from '../devices/zwift-controller'
  import { formatNumber } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { MAPPABLE_BUTTONS, PAD_ACTIONS, padmap, type PadAction } from '../lib/padmap.svelte'

  const c = $derived(t().controllers)
  const connected = $derived(new Set(devices.controllers.map((x) => x.label)))

  // A unit that reports (battery) but has sent no press 20 s after connecting may be locked.
  const LOCKED_AFTER_MS = 20_000
  /** The unit's state; `tick` makes the markup re-read it when the store says it changed. */
  function stateOf(ctl: ZwiftController, tick: number): ControllerState & { locked: boolean } {
    void tick
    const s = ctl.state
    const locked =
      s.status === 'connected' &&
      s.presses === 0 &&
      s.frames >= 2 &&
      Date.now() - s.connectedAt > LOCKED_AFTER_MS
    return { ...s, locked }
  }
  function stateText(s: ControllerState): string {
    if (s.status === 'reconnecting') return c.state.reconnecting
    return [
      c.state.connected,
      s.battery !== undefined ? c.state.battery(formatNumber(s.battery)) : undefined,
      c.state.presses(s.presses),
    ]
      .filter(Boolean)
      .join(' · ')
  }
</script>

<section class="card">
  <h2>{c.title}</h2>
  <p class="muted">{c.intro}</p>
  {#each devices.controllers as ctl (ctl)}
    {@const s = stateOf(ctl, devices.controllerTick)}
    <div class="unit">
      <span class="dot" class:warn={s.status === 'reconnecting' || s.locked} aria-hidden="true"
      ></span>
      <div class="unit-text">
        <p class="unit-name">
          <b>{ctl.label}</b>
          {#if ctl.address}<span class="address">{ctl.address}</span>{/if}
        </p>
        <p class="unit-state">{stateText(s)}</p>
        {#if s.locked}<p class="unit-locked">{c.locked}</p>{/if}
      </div>
      <button class="small" onclick={() => devices.dropController(ctl)}>{c.disconnect}</button>
    </div>
  {/each}
  <div class="row">
    {#each devices.rememberedControllers.filter((r) => !connected.has(rememberedLabel(r))) as r (r)}
      <button
        onclick={() => devices.connectController(r)}
        disabled={devices.connecting !== undefined}>{c.connect(rememberedLabel(r))}</button
      >
      <button class="small" onclick={() => devices.forgetController(r)}>{c.forget}</button>
    {/each}
    <button onclick={() => devices.connectController()} disabled={devices.connecting !== undefined}
      >{c.add}</button
    >
  </div>
  {#if devices.controllers.length > 0}
    <p class="tester" aria-live="polite">
      {devices.lastPress
        ? c.lastPress(c.buttons[devices.lastPress.button], devices.lastPress.from)
        : c.pressAny}
    </p>
  {/if}
  <details open={!padmap.isDefault}>
    <summary>{c.actionsTitle}</summary>
    <p class="muted">{c.actionsIntro}</p>
    <div class="map">
      {#each MAPPABLE_BUTTONS as b (b)}
        <label for="pad-{b}">{c.buttons[b]}</label>
        <select
          id="pad-{b}"
          value={padmap.action(b)}
          onchange={(e) => padmap.set(b, e.currentTarget.value as PadAction)}
        >
          {#each PAD_ACTIONS as a (a)}<option value={a}>{c.actions[a]}</option>{/each}
        </select>
      {/each}
    </div>
    <button onclick={() => padmap.reset()} disabled={padmap.isDefault}>{c.resetActions}</button>
  </details>
  <details>
    <summary>{c.mappingTitle}</summary>
    <ul class="mapping">
      {#each c.mapping as line (line)}<li>{line}</li>{/each}
    </ul>
  </details>
  <p class="muted">{c.help}</p>
</section>

<style>
  .unit {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.7rem 0.85rem;
    margin: 0 0 0.6rem;
    background: var(--inset);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
  }
  .unit-text {
    flex: 1;
    min-width: 0;
  }
  .unit p {
    margin: 0;
  }
  .unit-state {
    font-size: 0.85rem;
    color: var(--muted);
    margin-top: 0.15rem;
  }
  .unit-locked {
    font-size: 0.85rem;
    color: var(--warn);
    margin-top: 0.35rem;
  }
  .dot {
    flex: none;
    width: 0.55rem;
    height: 0.55rem;
    margin-top: 0.45rem;
    border-radius: 50%;
    background: var(--ok);
  }
  .dot.warn {
    background: var(--warn);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
    margin: 0.5rem 0;
  }
  .small {
    font-size: 0.8rem;
    padding: 0.1rem 0.5rem;
    margin-left: 0.5rem;
  }
  .address {
    color: var(--muted);
    font-family: ui-monospace, monospace;
    font-size: 0.85em;
    margin-left: 0.5rem;
  }
  .tester {
    font-weight: 600;
    color: var(--accent-text);
  }
  .map {
    display: grid;
    grid-template-columns: max-content minmax(10rem, 16rem);
    gap: 0.35rem 1rem;
    align-items: center;
    margin: 0.5rem 0 0.75rem;
  }
  .mapping {
    margin: 0.25rem 0;
    padding-left: 1.2rem;
    font-size: 0.9rem;
  }
</style>
