<script lang="ts">
  import { devices } from '../devices/devices.svelte'
  import { t } from '../i18n/t'
  import { go } from '../nav.svelte'
  import Icon from './Icon.svelte'
</script>

<button class="status" onclick={() => go('settings', 'devices')} title={t().app.status.devices}>
  <span class="pill">
    <span
      class="dot"
      class:on={devices.trainer}
      class:warn={devices.trainer && devices.trainerStatus === 'reconnecting'}
    ></span>
    <span class="name"
      >{devices.connecting === 'trainer'
        ? t().app.status.connecting
        : (devices.trainer?.name ?? t().app.status.noTrainer)}</span
    >
  </span>
  {#if devices.heartRate}
    <span class="pill">
      <span class="heart" class:warn={devices.heartRateStatus === 'reconnecting'}
        ><Icon name="heart" size={14} filled /></span
      >
      <span class="name">{devices.heartRate.name}</span>
      <span class="bpm">{devices.bpm ?? '–'} bpm</span>
    </span>
  {/if}
</button>

<style>
  .status {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.4rem;
    background: none;
    border: none;
    padding: 0;
    min-height: 0;
    font-weight: 500;
    text-align: left;
  }
  .status:hover:not(:disabled) {
    background: none;
  }
  .status:hover .pill {
    border-color: var(--border-strong);
  }
  .pill {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--panel);
    border: 1px solid var(--border);
    font-size: 0.8rem;
    color: var(--fg);
    min-width: 0;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .bpm {
    margin-left: auto;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .dot {
    flex: none;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--faint);
  }
  .dot.on {
    background: var(--ok);
    box-shadow: 0 0 0 3px rgb(111 208 140 / 0.18);
  }
  .dot.warn {
    background: var(--warn);
    box-shadow: 0 0 0 3px rgb(229 180 84 / 0.18);
  }
  .heart {
    display: flex;
    color: var(--error);
  }
  .heart.warn {
    color: var(--warn);
  }
</style>
