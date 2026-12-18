<script lang="ts">
  // Settings → Garmin Connect (E12-5): the rider's Personal API key, test, sample data.
  import type { GarminStatus } from '../../../shared/api'
  import { formatDateTime } from '../i18n/i18n.svelte'
  import { t } from '../i18n/t'
  import { loadPref, savePref } from '../lib/prefs'

  // Read by main when "Send to Garmin" runs (main/rides.ts, D33).
  const AS_DEVICE_KEY = 'cyclotron.garmin.asDevice'
  let asDevice = $state(loadPref<boolean>(AS_DEVICE_KEY) === true)

  let status = $state<GarminStatus | undefined>()
  let key = $state('')
  let busy = $state(false)
  /** Message from the last action: ok text or a worded error. */
  let message = $state<{ ok: boolean; text: string } | undefined>()

  const g = $derived(t().garmin)

  $effect(() => {
    void window.cyclotron.garmin.status().then((s) => (status = s))
    // Progress of a running sync, also one started on its own (app start, every 3 h).
    return window.cyclotron.garmin.onProgress((s) => (status = s))
  })

  async function run(action: () => Promise<GarminStatus>, okText?: (s: GarminStatus) => string) {
    busy = true
    message = undefined
    try {
      const s = await action()
      status = s
      if (s.error) {
        const text = g.errors[s.error]
        message = { ok: false, text: s.status ? `${text} (${s.status}).` : text }
      } else if (okText) {
        message = { ok: true, text: okText(s) }
      }
    } finally {
      busy = false
    }
  }

  async function sync(): Promise<void> {
    // The Today card refreshes itself when main reports the sync.
    await run(() => window.cyclotron.garmin.sync())
  }

  async function connect(): Promise<void> {
    await run(
      () => window.cyclotron.garmin.setKey(key),
      () => g.ok,
    )
    // Don't keep the key in the page once it's saved; pull the history right away.
    if (status?.connected) {
      key = ''
      await sync()
    }
  }
</script>

<section class="card">
  <h2>{g.title}</h2>
  <p class="muted">{g.intro}</p>

  {#if status?.connected}
    <p>
      {g.connected(status.keyHint ?? '')}
      {#if status.lastOkAt}<span class="muted">{g.lastOk(formatDateTime(status.lastOkAt))}</span
        >{/if}
    </p>
    <p class="muted">
      {status.lastSyncAt
        ? g.synced(formatDateTime(status.lastSyncAt), status.activities ?? 0)
        : g.neverSynced}
    </p>
    {#if status.rides}<p class="muted">{g.rides(status.rides)}</p>{/if}
    {#if status.fitFailed}<p class="muted">{g.fitFailed(status.fitFailed)}</p>{/if}
    {#if status.syncing}
      <p class="progress">
        <span class="spin" aria-hidden="true"></span>
        {g.importing(status.syncing.done, status.syncing.total)}
      </p>
    {/if}
    <div class="row">
      <button class="primary" disabled={busy || !!status.syncing} onclick={sync}>{g.sync}</button>
      {#if !status.fullHistory}
        <button
          disabled={busy || !!status.syncing}
          onclick={() =>
            run(
              () => window.cyclotron.garmin.syncAll(),
              () => g.allDone,
            )}>{g.syncAll}</button
        >
      {/if}
      <button
        disabled={busy}
        onclick={() =>
          run(
            () => window.cyclotron.garmin.test(),
            () => g.ok,
          )}>{g.test}</button
      >
      <button
        disabled={busy}
        onclick={() =>
          run(
            () => window.cyclotron.garmin.saveSample(),
            (s) => g.sampleSaved(s.file ?? ''),
          )}>{g.sample}</button
      >
      <button
        class="quiet"
        disabled={busy}
        onclick={() => run(() => window.cyclotron.garmin.clearKey())}>{g.disconnect}</button
      >
    </div>
    <p class="muted">{g.syncHint}</p>
    {#if !status.fullHistory}<p class="muted">{g.syncAllHint}</p>{/if}
    <p class="muted">{g.sampleHint}</p>
    <p class="muted">{g.expiryNote}</p>
  {:else}
    <p class="muted">{g.howTo}</p>
    <form
      class="row"
      onsubmit={(e) => {
        e.preventDefault()
        void connect()
      }}
    >
      <input
        type="password"
        autocomplete="off"
        spellcheck="false"
        placeholder={g.keyPlaceholder}
        aria-label={g.keyLabel}
        bind:value={key}
      />
      <button class="primary" type="submit" disabled={busy || key.trim().length < 8}
        >{g.save}</button
      >
    </form>
    <p class="muted">{g.stored}</p>
  {/if}

  <label class="check">
    <input
      type="checkbox"
      bind:checked={asDevice}
      onchange={() => savePref(AS_DEVICE_KEY, asDevice)}
    />
    {g.asDevice}
  </label>
  <p class="muted">{g.asDeviceHint}</p>

  {#if message}<p class:error={!message.ok} class:ok={message.ok}>{message.text}</p>{/if}
</section>

<style>
  .progress {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--accent-text);
    font-size: 0.85rem;
  }
  .spin {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    border: 2px solid var(--accent-soft);
    border-top-color: var(--accent);
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
    margin: 0.5rem 0;
  }
  .row input {
    flex: 1;
    min-width: 12rem;
  }
  .check {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    margin-top: 1rem;
  }
  .quiet {
    margin-left: auto;
  }
  .error {
    color: var(--error);
  }
  .ok {
    color: var(--ok);
  }
</style>
