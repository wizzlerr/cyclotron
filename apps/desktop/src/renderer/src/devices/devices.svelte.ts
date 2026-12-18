import { TimeWindowAverage } from '@cyclotron/core'
import { errorText } from '../i18n/errors'
import { t } from '../i18n/t'
import { logEvent } from '../lib/diag'
import { loadPref, savePref } from '../lib/prefs'
import { BleHeartRate, HEART_RATE_SERVICES } from './ble-heart-rate'
import type { ZwiftButton } from '@cyclotron/core'
import { CpsTrainer } from './cps-trainer'
import { Emitter } from './emitter'
import { CONTROLLER_SERVICES, controllerLabel, ZwiftController } from './zwift-controller'
import { FtmsTrainer, TRAINER_SERVICES } from './ftms-trainer'
import { SimulatedTrainer } from './simulated'
import type { HeartRateSource, LinkStatus, Trainer, TrainerControl, TrainerData } from './types'

type Role = 'trainer' | 'heartRate' | 'controller'

const REMEMBERED_KEY = 'cyclotron.devices'

/** Device names to auto-pick on the next connect (E1-5). Names, not ids: Electron's scan ids and
 * Web Bluetooth's `device.id` differ, and "KICKR CORE 8E84" is unique enough. */
function loadRemembered(): Partial<Record<Role, string>> {
  return loadPref<Partial<Record<Role, string>>>(REMEMBERED_KEY) ?? {}
}

/** App-wide device state: the connected trainer and HR source, and their latest values. */

const CONTROLLERS_KEY = 'cyclotron.controllers'
/** Pause between background scans for a controller that isn't there, growing to the max. */
const WATCH_PAUSE_MS = 3_000
const WATCH_PAUSE_MAX_MS = 20_000

const keyOf = (r: RememberedController): string => r.address ?? r.name
/** A press of the same button from another controller this soon after is an echo. */
const ECHO_MS = 250

/** A controller to reconnect: by address when known (a Play's two halves share one name). */
export interface RememberedController {
  name: string
  address?: string
}

/** Older versions stored plain names. */
function loadRememberedControllers(): RememberedController[] {
  const raw = loadPref<(string | RememberedController)[]>(CONTROLLERS_KEY) ?? []
  return raw.map((r) => (typeof r === 'string' ? { name: r } : r))
}

/**
 * Same unit: by address when both have one. Two same-named units (a Click v2's halves, a Play's
 * sides) are told apart only by address, so a name match counts only when neither has one.
 */
function sameController(a: RememberedController, b: RememberedController): boolean {
  if (a.address && b.address) return a.address === b.address
  if (a.address || b.address) return false
  return a.name === b.name
}

/** An entry saved before addresses were known is replaced by the same name with an address. */
const supersedes = (entry: RememberedController, r: RememberedController): boolean =>
  sameController(r, entry) || (!!entry.address && !r.address && r.name === entry.name)

export const rememberedLabel = (r: RememberedController): string =>
  controllerLabel(r.name, r.address)

/** FTMS first; a device without it (a power meter, an older trainer) falls back to CPS. */
async function connectTrainerDevice(device: BluetoothDevice): Promise<Trainer> {
  try {
    return await FtmsTrainer.connect(device)
  } catch (e) {
    if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e
    return await CpsTrainer.connect(device)
  }
}

class Devices {
  trainer = $state.raw<Trainer | undefined>()
  heartRate = $state.raw<HeartRateSource | undefined>()
  trainerStatus = $state<LinkStatus>('connected')
  heartRateStatus = $state<LinkStatus>('connected')
  data = $state.raw<TrainerData | undefined>()
  bpm = $state<number | undefined>()
  control = $state.raw<TrainerControl>({ kind: 'free' })
  /** Which device is being connected; the picker is open while `picking`. */
  connecting = $state<Role | undefined>()
  /** Any connect in progress, background ones included (`connecting` is only for clicks). */
  private busy = false
  /** The connect in progress is a background scan, which a click may cancel. */
  private quietScan = false
  /** A click that came while a background connect was running (see `connect`). */
  private deferred: (() => Promise<boolean>) | undefined

  /** Runs the deferred click (main calls this, with a user gesture). */
  runDeferred(): Promise<boolean> | false {
    const run = this.deferred
    this.deferred = undefined
    return run ? run() : false
  }
  picking = $state(false)
  error = $state<string | undefined>()
  remembered = $state(loadRemembered())
  /** Zwift Play / Click / Ride controllers (buttons); a Play is two devices. */
  controllers = $state.raw<ZwiftController[]>([])
  /** Bumped when a controller's state changes (status, battery, presses), for the UI. */
  controllerTick = $state(0)
  rememberedControllers = $state<RememberedController[]>(
    loadRememberedControllers().filter((c) => !this.isTrainerOrStrap(c.name)),
  )
  /** Last button pressed, for the tester in Settings. */
  lastPress = $state<{ button: ZwiftButton; from: string; at: number } | undefined>()
  /** Every controller button press (the Ride screen listens). */
  readonly presses = new Emitter<ZwiftButton>()
  /** `performance.now()` of the latest trainer data / heart rate, to spot stale values. */
  dataAt = 0
  bpmAt = 0
  /** Power averaged over the notifications of the last 3 s / 10 s (E4-1). */
  power3s = $state<number | undefined>()
  power10s = $state<number | undefined>()
  private avg3s = new TimeWindowAverage(3000)
  private avg10s = new TimeWindowAverage(10_000)

  private trainerSubs: (() => void)[] = []
  private heartRateSubs: (() => void)[] = []

  async connectSimulated(): Promise<void> {
    await this.disconnectTrainer()
    await this.disconnectHeartRate()
    const sim = new SimulatedTrainer()
    this.attachTrainer(sim)
    this.attachHeartRate(sim.heartRate)
  }

  /**
   * Opens the device picker (auto-picking `name` if given) and connects the trainer: over FTMS,
   * or read-only over the Cycling Power Service when it has no FTMS (E1-3).
   */
  async connectTrainer(name?: string, quiet = false): Promise<boolean> {
    return this.connect('trainer', TRAINER_SERVICES, name, quiet, async (device) => {
      const trainer = await connectTrainerDevice(device)
      await this.disconnectTrainer()
      this.attachTrainer(trainer)
    })
  }

  /** Adds a controller (picker, or straight to a remembered one, by address when known). */
  async connectController(known?: RememberedController, quiet = false): Promise<boolean> {
    const prefer = known ? (known.address ?? known.name) : undefined
    return this.connect(
      'controller',
      CONTROLLER_SERVICES,
      prefer,
      quiet,
      async (device, address) => {
        // The KICKR CORE 2 also has the Zwift service. One BLE device is one GATT link, so a
        // controller on it would share (and on disconnect, drop) the trainer's connection.
        if (device.name && this.isTrainerOrStrap(device.name)) {
          throw new Error(t().controllers.notTrainer(device.name))
        }
        // Reconnecting the same unit replaces it (a Play's other half, same name, is added). Close
        // the old one first: Web Bluetooth may hand back the same device object, and closing it
        // afterwards would drop the new link.
        const name = device.name || known?.name || 'Zwift'
        const same = this.controllers.find((x) => sameController(x, { name, address }))
        // Its link is closed now, but it stays listed until the new connection is up: if this
        // connect fails (it's still asleep), its background scan goes on.
        if (same) await same.disconnect()
        const c = await ZwiftController.connect(device, address, name, quiet)
        c.changed.on(() => this.controllerTick++)
        c.gaveUp.on(() => this.watchFor(keyOf(c)))
        c.presses.on((button) => {
          const now = Date.now()
          // Windows can deliver one unit's notifications to another connected unit too (seen
          // 2026-12-18: a Click v2 right half's A/B/Y/Z also arrived on the left half). The
          // same button from another unit within a moment is that echo, not a second press.
          const last = this.lastPress
          if (last && last.button === button && last.from !== c.label && now - last.at < ECHO_MS)
            return
          this.lastPress = { button, from: c.label, at: now }
          this.presses.emit(button)
        })
        this.controllers = [...this.controllers.filter((x) => x !== same), c]
        this.wanted.add(keyOf(c))
        const entry = { name: c.name, address: c.address }
        this.rememberedControllers = [
          ...this.rememberedControllers.filter((r) => !supersedes(entry, r)),
          entry,
        ]
        savePref(CONTROLLERS_KEY, this.rememberedControllers)
      },
    )
  }

  private isTrainerOrStrap(name: string): boolean {
    return [
      this.trainer?.name,
      this.heartRate?.name,
      this.remembered.trainer,
      this.remembered.heartRate,
    ].includes(name)
  }

  /** Disconnects every controller cleanly (window closing). */
  async disconnectControllers(): Promise<void> {
    await Promise.all(this.controllers.map((c) => this.disconnectController(c)))
  }

  /** Disconnects a controller the rider chose to drop: the app stops looking for it. */
  async dropController(c: ZwiftController): Promise<void> {
    this.wanted.delete(keyOf(c))
    await this.disconnectController(c)
  }

  async disconnectController(c: ZwiftController): Promise<void> {
    this.controllers = this.controllers.filter((x) => x !== c)
    await c.disconnect()
  }

  /** Remembered controllers the app keeps looking for (all but the ones the rider dropped). */
  private wanted = new Set<string>()
  private watching = new Set<string>()

  /** Starts looking for every remembered controller (app start and reload). */
  watchControllers(): void {
    for (const r of this.rememberedControllers) this.watchFor(keyOf(r))
  }

  /**
   * Scans for a controller in the background until it is connected: at startup, and after it
   * dropped (it fell asleep). Each connect is a fresh one, which a Click v2 half needs (it sends
   * presses only to the first connection after it wakes, or after a clean close). Stops when
   * the rider disconnects or forgets it.
   */
  watchFor(key: string): void {
    this.wanted.add(key)
    if (this.watching.has(key)) return
    this.watching.add(key)
    void (async () => {
      let pause = WATCH_PAUSE_MS
      try {
        while (this.wanted.has(key) && !this.liveController(key)) {
          if (await window.cyclotron.bluetooth.reconnect('controller', key)) break
          await new Promise((r) => setTimeout(r, pause))
          pause = Math.min(pause * 2, WATCH_PAUSE_MAX_MS)
        }
      } finally {
        this.watching.delete(key)
      }
    })()
  }

  private liveController(key: string): ZwiftController | undefined {
    return this.controllers.find((c) => keyOf(c) === key && c.state.status === 'connected')
  }

  /**
   * A background connect (startup, a controller back from sleep), run by main with a user
   * gesture. True when the device is connected (already, or now).
   */
  async connectQuietly(role: Role, key: string): Promise<boolean> {
    if (role === 'trainer') return !!this.trainer || this.connectTrainer(key, true)
    if (role === 'heartRate') return !!this.heartRate || this.connectHeartRate(key, true)
    if (this.liveController(key)) return true
    if (!this.wanted.has(key)) return false
    const known = this.rememberedControllers.find((r) => keyOf(r) === key)
    return this.connectController(known ?? { name: key }, true)
  }

  /** What to connect at startup: the remembered devices that aren't connected. */
  autoConnectList(): { role: Role; key: string }[] {
    const list: { role: Role; key: string }[] = []
    if (this.remembered.trainer && !this.trainer)
      list.push({ role: 'trainer', key: this.remembered.trainer })
    if (this.remembered.heartRate && !this.heartRate)
      list.push({ role: 'heartRate', key: this.remembered.heartRate })
    // Controllers are watched from the page instead (watchControllers), and come back on wake.
    return list
  }

  forgetController(known: RememberedController): void {
    this.wanted.delete(keyOf(known))
    this.rememberedControllers = this.rememberedControllers.filter((r) => !sameController(r, known))
    savePref(CONTROLLERS_KEY, this.rememberedControllers)
  }

  async connectHeartRate(name?: string, quiet = false): Promise<boolean> {
    return this.connect('heartRate', HEART_RATE_SERVICES, name, quiet, async (device) => {
      const source = await BleHeartRate.connect(device)
      await this.disconnectHeartRate()
      this.attachHeartRate(source)
    })
  }

  async setControl(control: TrainerControl): Promise<void> {
    this.control = control
    try {
      await this.trainer?.setControl(control)
      this.error = undefined
    } catch (e) {
      this.error = errorText(e)
      logEvent('error', `devices: ${this.error}`)
    }
  }

  async disconnectTrainer(): Promise<void> {
    const trainer = this.trainer
    if (!trainer) return
    // A heart rate relayed by the trainer goes with it.
    if (this.heartRate === trainer.heartRate) await this.disconnectHeartRate()
    for (const u of this.trainerSubs) u()
    this.trainerSubs = []
    this.trainer = undefined
    this.data = undefined
    this.clearAverages()
    this.control = { kind: 'free' }
    await trainer.disconnect()
  }

  async disconnectHeartRate(): Promise<void> {
    const source = this.heartRate
    if (!source) return
    for (const u of this.heartRateSubs) u()
    this.heartRateSubs = []
    this.heartRate = undefined
    this.bpm = undefined
    await source.disconnect()
  }

  forget(role: Role): void {
    const rest = { ...this.remembered }
    delete rest[role]
    this.remember(rest)
  }

  /** True when it connected. `quiet`: a background connect (no picker, no error shown). */
  private async connect(
    role: Role,
    optionalServices: BluetoothServiceUUID[],
    name: string | undefined,
    quiet: boolean,
    open: (device: BluetoothDevice, address: string | undefined) => Promise<void>,
  ): Promise<boolean> {
    if (this.busy) {
      if (quiet) return false
      // A background connect holds Bluetooth: end its scan early, and run this click right after
      // it. Main runs it, with the user gesture Web Bluetooth needs (ours will have expired).
      if (this.quietScan) void window.cyclotron.bluetooth.cancelSelection()
      this.connecting = role
      return new Promise<boolean>((resolve) => {
        this.deferred = () => {
          this.connecting = undefined
          return this.connect(role, optionalServices, name, quiet, open).then((ok) => {
            resolve(ok)
            return ok
          })
        }
        void window.cyclotron.bluetooth.runDeferred()
      })
    }
    this.busy = true
    if (quiet) this.quietScan = true
    else {
      this.connecting = role
      this.error = undefined
    }
    try {
      const picked = await this.pick(optionalServices, name, quiet)
      this.quietScan = false
      if (!picked) return false
      const { device, address } = picked
      await open(device, address)
      if (device.name && role !== 'controller') {
        this.remember({ ...this.remembered, [role]: device.name })
      }
      return true
    } catch (e) {
      // Background tries fail quietly: the device is usually just asleep or switched off.
      if (!quiet) {
        this.error = errorText(e)
        logEvent('error', `devices: ${this.error}`)
      }
      return false
    } finally {
      this.busy = false
      this.quietScan = false
      if (!quiet) this.connecting = undefined
    }
  }

  /** Must run from a click handler: Web Bluetooth needs a user gesture. */
  private async pick(
    optionalServices: BluetoothServiceUUID[],
    name: string | undefined,
    quiet = false,
  ): Promise<{ device: BluetoothDevice; address: string | undefined } | undefined> {
    // A quiet pick shows no picker, and main must know that before the first scan result.
    if (quiet) await window.cyclotron.bluetooth.preferDevice(name ?? null, true)
    else {
      this.picking = true
      void window.cyclotron.bluetooth.preferDevice(name ?? null)
    }
    try {
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices,
      })
      // Read the address before `finally` resets the preference: main clears the last pick
      // then, so asking afterwards always gave null and twin units (a Click v2's two halves,
      // same name) replaced each other.
      const address = (await window.cyclotron.bluetooth.lastPicked()) ?? undefined
      return { device, address }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e
      // No adapter (or BlueZ not running on Linux) rejects the same way as a cancelled picker.
      if (!(await navigator.bluetooth.getAvailability().catch(() => true)))
        throw Object.assign(new Error('Bluetooth is not available'), { code: 'noBluetooth' })
      return undefined
    } finally {
      this.picking = false
      void window.cyclotron.bluetooth.preferDevice(null)
    }
  }

  private attachTrainer(trainer: Trainer): void {
    this.trainer = trainer
    this.trainerStatus = 'connected'
    this.trainerSubs.push(
      trainer.onData((d) => {
        const now = performance.now()
        this.data = d
        this.dataAt = now
        this.avg3s.add(now, d.powerW)
        this.avg10s.add(now, d.powerW)
        this.power3s = this.avg3s.average(now)
        this.power10s = this.avg10s.average(now)
      }),
      trainer.onStatus((s) => (this.trainerStatus = s)),
      trainer.onDisconnect(() => {
        this.trainer = undefined
        this.data = undefined
        this.clearAverages()
      }),
    )
    // Use the trainer's relayed heart rate once it sends any, unless a strap is connected.
    const relayed = trainer.heartRate
    if (relayed && !this.heartRate) {
      const stop = relayed.onHeartRate(() => {
        stop()
        if (this.trainer === trainer && !this.heartRate) this.attachHeartRate(relayed)
      })
      this.trainerSubs.push(stop)
    }
  }

  private attachHeartRate(source: HeartRateSource): void {
    this.heartRate = source
    this.heartRateStatus = 'connected'
    this.heartRateSubs.push(
      source.onHeartRate((bpm) => {
        this.bpm = bpm
        this.bpmAt = performance.now()
      }),
      source.onStatus((s) => (this.heartRateStatus = s)),
    )
  }

  private clearAverages(): void {
    this.avg3s.clear()
    this.avg10s.clear()
    this.power3s = undefined
    this.power10s = undefined
  }

  private remember(value: Partial<Record<Role, string>>): void {
    this.remembered = value
    savePref(REMEMBERED_KEY, value)
  }
}

export const devices = new Devices()

// Background connects are run by main with a user gesture (main/bluetooth.ts).
Object.assign(window, {
  __cyclotronConnect: (role: Role, key: string) => devices.connectQuietly(role, key),
  __cyclotronAutoConnect: () => devices.autoConnectList(),
  __cyclotronRunDeferred: () => devices.runDeferred(),
})
devices.watchControllers()

// End controller sessions cleanly when the window closes (main waits for `closed`), and try to
// on a reload too (best effort: the page may go before the unsubscribes are sent).
window.cyclotron.bluetooth.onClosing(() => {
  void devices.disconnectControllers().finally(() => window.cyclotron.bluetooth.closed())
})
window.addEventListener('pagehide', () => void devices.disconnectControllers())
