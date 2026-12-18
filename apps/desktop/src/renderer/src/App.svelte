<script lang="ts">
  import DevicePicker from './components/DevicePicker.svelte'
  import DeviceStatus from './components/DeviceStatus.svelte'
  import RideControls from './components/RideControls.svelte'
  import { controls } from './ride/controls.svelte'
  import { ride } from './ride/session.svelte'
  import { devices } from './devices/devices.svelte'
  import { nav, go, SCREENS } from './nav.svelte'
  import { t } from './i18n/t'
  import { updates } from './lib/updates.svelte'
  import './lib/padnav.svelte'
  import { recovery } from './ride/recovery.svelte'
  import Builder from './screens/Builder.svelte'
  import History from './screens/History.svelte'
  import Progress from './screens/Progress.svelte'
  import Home from './screens/Home.svelte'
  import Ride from './screens/Ride.svelte'
  import Routes from './screens/Routes.svelte'
  import Settings from './screens/Settings.svelte'
  import Workouts from './screens/Workouts.svelte'
  import BleSpike from './spike/BleSpike.svelte'
  import Icon, { type IconName } from './components/Icon.svelte'

  const ICONS: Record<(typeof SCREENS)[number], IconName> = {
    home: 'home',
    ride: 'play',
    workouts: 'list',
    routes: 'map',
    history: 'clock',
    progress: 'trend',
    settings: 'sliders',
  }

  let version = $state('')
  window.cyclotron.app.getVersion().then((v) => (version = v))
  void recovery.check()
</script>

<DevicePicker open={devices.picking} />

<div class="shell">
  <nav>
    <div class="brand">
      <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
        <circle cx="14" cy="14" r="11.5" fill="none" stroke="var(--accent)" stroke-width="2.5" />
        <circle cx="14" cy="14" r="5" fill="var(--accent)" />
      </svg>
      {t().common.appName}
    </div>
    {#if controls.panel && (nav.screen === 'ride' || ride.active)}<RideControls />{/if}
    {#each SCREENS as s (s)}
      <button
        class:active={nav.screen === s || (s === 'workouts' && nav.screen === 'builder')}
        aria-current={nav.screen === s ? 'page' : undefined}
        onclick={() => go(s)}><Icon name={ICONS[s]} />{t().app.nav[s]}</button
      >
    {/each}
    <div class="spacer"></div>
    <DeviceStatus />
    <span class="version">v{version}</span>
  </nav>

  <main>
    {#if updates.status?.state === 'ready' || updates.status?.state === 'available'}
      <div class="update">
        {updates.status.state === 'ready'
          ? t().app.update.ready(updates.status.version ?? '')
          : t().app.update.available(updates.status.version ?? '')}
        <button class="primary" onclick={() => window.cyclotron.update.install()}
          >{updates.status.state === 'ready'
            ? t().app.update.restart
            : t().app.update.download}</button
        >
      </div>
    {/if}
    {#if nav.screen === 'home'}
      <Home />
    {:else if nav.screen === 'ride'}
      <Ride />
    {:else if nav.screen === 'workouts'}
      <Workouts />
    {:else if nav.screen === 'builder'}
      <Builder />
    {:else if nav.screen === 'routes'}
      <Routes />
    {:else if nav.screen === 'history'}
      <History />
    {:else if nav.screen === 'progress'}
      <Progress />
    {:else if nav.screen === 'settings'}
      <Settings />
    {:else if nav.screen === 'spike'}
      <BleSpike />
    {/if}
  </main>
</div>

<style>
  .update {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.6rem 0.9rem;
    margin-bottom: 1.25rem;
    border: 1px solid rgb(200 240 74 / 0.4);
    background: var(--accent-soft);
    border-radius: var(--radius-sm);
  }
  .shell {
    display: grid;
    grid-template-columns: 14rem 1fr;
    height: 100vh;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    padding: 1.25rem 0.85rem 1rem;
    background: var(--sidebar);
    border-right: 1px solid var(--border);
    overflow-y: auto;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 1.2rem;
    letter-spacing: -0.01em;
    margin: 0 0.6rem 1.5rem;
  }
  nav > button {
    justify-content: flex-start;
    gap: 0.75rem;
    background: none;
    border: none;
    color: var(--fg-2);
    font-size: 0.9rem;
    font-weight: 500;
    padding: 0 0.75rem;
    min-height: 2.6rem;
    border-radius: var(--radius-sm);
  }
  nav > button:hover:not(:disabled) {
    background: #151c26;
    color: var(--fg);
  }
  nav > button.active {
    background: rgb(200 240 74 / 0.08);
    color: var(--accent-text);
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .spacer {
    flex: 1;
  }
  .version {
    color: var(--faint);
    font-size: 0.75rem;
    padding: 0.5rem 0.75rem 0;
  }
  main {
    overflow: auto;
    padding: 2rem 2.5rem 3rem;
  }
  @media (max-height: 960px) {
    main {
      padding: 1.25rem 2rem 1.5rem;
    }
  }
</style>
